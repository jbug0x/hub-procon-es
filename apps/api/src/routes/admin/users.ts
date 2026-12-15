import {
  type AdminUser,
  adminUserSchema,
  createUserRequestSchema,
  idSchema,
  updateUserRequestSchema,
} from "@hub/shared";
import { asc, eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { hashPassword } from "../../auth/passwords";
import { users } from "../../db/schema";
import { HttpError } from "../../errors";
import { currentUser, requireUser } from "../../plugins/user-auth";
import { withAudit } from "../../services/audit";
import { deleteUserSessions } from "../../services/sessions";

/** Visão segura do usuário: nunca inclui o hash da senha (nem na auditoria). */
function toAdminUser(u: typeof users.$inferSelect): AdminUser {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    active: u.active,
    createdAt: u.createdAt.toISOString(),
  };
}

/** Gerenciar usuários do painel: só admin. */
export const adminUserRoutes: FastifyPluginAsyncZod = async (app) => {
  const admin = requireUser("admin");

  app.get(
    "/admin/users",
    { preHandler: admin, schema: { response: { 200: z.array(adminUserSchema) } } },
    async () => (await app.db.select().from(users).orderBy(asc(users.username))).map(toAdminUser),
  );

  app.post(
    "/admin/users",
    {
      preHandler: admin,
      schema: { body: createUserRequestSchema, response: { 201: adminUserSchema } },
    },
    async (request, reply) => {
      const me = currentUser(request);
      const { username, password, role } = request.body;
      const [exists] = await app.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username));
      if (exists)
        throw new HttpError(409, "usuario_existente", "Já existe um usuário com esse nome.");
      const passwordHash = await hashPassword(password);
      const created = await withAudit(app.db, me.id, async (tx, audit) => {
        const [row] = await tx.insert(users).values({ username, passwordHash, role }).returning();
        if (!row) throw new Error("Falha ao criar usuário.");
        const view = toAdminUser(row);
        await audit({ action: "criar_usuario", entity: "user", entityId: row.id, after: view });
        return view;
      });
      return reply.status(201).send(created);
    },
  );

  app.patch(
    "/admin/users/:id",
    {
      preHandler: admin,
      schema: {
        params: z.object({ id: idSchema }),
        body: updateUserRequestSchema,
        response: { 200: adminUserSchema },
      },
    },
    async (request) => {
      const me = currentUser(request);
      const { id } = request.params;
      const { role, active, password } = request.body;
      // Ninguém tira o próprio acesso de admin: evita ficar sem nenhum admin por engano.
      if (id === me.id && (active === false || (role !== undefined && role !== "admin"))) {
        throw new HttpError(
          400,
          "proprio_usuario",
          "Você não pode desativar nem rebaixar o próprio usuário.",
        );
      }
      const passwordHash = password ? await hashPassword(password) : undefined;

      return withAudit(app.db, me.id, async (tx, audit) => {
        const [current] = await tx.select().from(users).where(eq(users.id, id)).for("update");
        if (!current) throw new HttpError(404, "usuario_nao_encontrado", "Usuário não encontrado.");
        const [row] = await tx
          .update(users)
          .set({
            ...(role !== undefined ? { role } : {}),
            ...(active !== undefined ? { active } : {}),
            ...(passwordHash ? { passwordHash } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.id, id))
          .returning();
        if (!row) throw new Error("Falha ao alterar usuário.");
        // Desativado, perfil trocado ou senha redefinida: derruba as sessões abertas.
        if (active === false || role !== undefined || passwordHash)
          await deleteUserSessions(tx, id);
        const after = toAdminUser(row);
        await audit({
          action: passwordHash ? "alterar_usuario_e_senha" : "alterar_usuario",
          entity: "user",
          entityId: id,
          before: toAdminUser(current),
          after,
        });
        return after;
      });
    },
  );
};
