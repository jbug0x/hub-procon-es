import { changeOwnPasswordRequestSchema, loginRequestSchema, sessionUserSchema } from "@hub/shared";
import { eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { hashPassword, verifyPassword } from "../auth/passwords";
import { users } from "../db/schema";
import { HttpError } from "../errors";
import {
  ANY_ROLE,
  currentUser,
  requireUser,
  SESSION_COOKIE,
  sessionToken,
} from "../plugins/user-auth";
import { withAudit } from "../services/audit";
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  SESSION_MAX_MS,
} from "../services/sessions";

/** Login do painel. O corpo do login nunca vai para o log (o Fastify não loga corpo). */
export function authRoutes(cookieSecure: boolean): FastifyPluginAsyncZod {
  const cookieOptions = {
    path: "/",
    httpOnly: true,
    // Strict: o navegador não manda o cookie em requisição vinda de outro site (protege de CSRF).
    sameSite: "strict" as const,
    secure: cookieSecure,
    maxAge: SESSION_MAX_MS / 1000,
  };

  return async (app) => {
    app.post(
      "/auth/login",
      {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        schema: { body: loginRequestSchema, response: { 200: sessionUserSchema } },
      },
      async (request, reply) => {
        const { username, password } = request.body;
        const [user] = await app.db.select().from(users).where(eq(users.username, username));
        const ok = await verifyPassword(user?.passwordHash ?? null, password);
        if (!user || !ok || !user.active) {
          // Mesma mensagem para usuário inexistente, senha errada ou desativado.
          throw new HttpError(401, "login_invalido", "Usuário ou senha incorretos.");
        }
        const token = await createSession(app.db, user.id);
        request.log.info({ userId: user.id }, "login no painel");
        return reply.setCookie(SESSION_COOKIE, token, cookieOptions).send({
          id: user.id,
          username: user.username,
          role: user.role,
        });
      },
    );

    app.post(
      "/auth/logout",
      { schema: { response: { 204: z.null() } } },
      async (request, reply) => {
        const token = sessionToken(request);
        if (token) await deleteSession(app.db, token);
        return reply.clearCookie(SESSION_COOKIE, { path: "/" }).status(204).send(null);
      },
    );

    app.get(
      "/auth/me",
      { preHandler: requireUser(...ANY_ROLE), schema: { response: { 200: sessionUserSchema } } },
      async (request) => currentUser(request),
    );

    /** Troca da própria senha. Derruba as outras sessões do usuário, mantém a atual. */
    app.post(
      "/auth/password",
      {
        config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
        preHandler: requireUser(...ANY_ROLE),
        schema: { body: changeOwnPasswordRequestSchema, response: { 204: z.null() } },
      },
      async (request, reply) => {
        const me = currentUser(request);
        const [row] = await app.db
          .select({ hash: users.passwordHash })
          .from(users)
          .where(eq(users.id, me.id));
        if (!(await verifyPassword(row?.hash ?? null, request.body.currentPassword))) {
          throw new HttpError(400, "senha_atual_incorreta", "A senha atual está incorreta.");
        }
        const newHash = await hashPassword(request.body.newPassword);
        await withAudit(app.db, me.id, async (tx, audit) => {
          await tx
            .update(users)
            .set({ passwordHash: newHash, updatedAt: new Date() })
            .where(eq(users.id, me.id));
          await deleteUserSessions(tx, me.id, sessionToken(request) ?? undefined);
          await audit({ action: "trocar_propria_senha", entity: "user", entityId: me.id });
        });
        return reply.status(204).send(null);
      },
    );
  };
}
