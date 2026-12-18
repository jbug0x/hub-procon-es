import { adminScoreSchema, adminScoresQuerySchema, idSchema, type AdminScore } from "@hub/shared";
import { and, asc, desc, eq, isNotNull, isNull } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import type { Database } from "../../db/client";
import type { Transaction } from "../../db/content-version";
import { devices, games, scores, users } from "../../db/schema";
import { HttpError } from "../../errors";
import { ANY_ROLE, currentUser, requireUser } from "../../plugins/user-auth";
import { localDate } from "../../services/stats";
import { withAuditedContent } from "../../services/audit";

async function loadScores(
  db: Database | Transaction,
  where: ReturnType<typeof and>,
  order: "ranking" | "hidden",
  limit: number,
): Promise<AdminScore[]> {
  const rows = await db
    .select({
      id: scores.id,
      nickname: scores.nickname,
      points: scores.points,
      playedAt: scores.playedAt,
      deviceName: devices.name,
      hiddenAt: scores.hiddenAt,
      hiddenBy: users.username,
    })
    .from(scores)
    .innerJoin(devices, eq(devices.id, scores.deviceId))
    .leftJoin(users, eq(users.id, scores.hiddenBy))
    .where(where)
    .orderBy(
      ...(order === "ranking"
        ? [desc(scores.points), asc(scores.playedAt), asc(scores.id)]
        : [desc(scores.hiddenAt), asc(scores.id)]),
    )
    .limit(limit);
  return rows.map((r) => ({
    ...r,
    playedOn: localDate(r.playedAt),
    playedAt: r.playedAt.toISOString(),
    hiddenAt: r.hiddenAt?.toISOString() ?? null,
    hiddenBy: r.hiddenBy ?? null,
  }));
}

/**
 * Moderação do ranking (ADR 0010). Ver: todos os perfis. Ocultar e reexibir: admin e
 * editor. Cada mudança grava auditoria e a versão de conteúdo na mesma transação, e a
 * sincronização avisa o tablet que gravou a pontuação.
 */
export const adminScoreRoutes: FastifyPluginAsyncZod = async (app) => {
  const editors = requireUser("admin", "editor");

  app.get(
    "/admin/games/:id/scores",
    {
      preHandler: requireUser(...ANY_ROLE),
      schema: {
        params: z.object({ id: idSchema }),
        querystring: adminScoresQuerySchema,
        response: { 200: z.array(adminScoreSchema) },
      },
    },
    async (request) => {
      const { id } = request.params;
      const [game] = await app.db.select({ id: games.id }).from(games).where(eq(games.id, id));
      if (!game) throw new HttpError(404, "jogo_nao_encontrado", "Jogo não encontrado.");
      const hidden = request.query.hidden === "true";
      const rows = await loadScores(
        app.db,
        and(eq(scores.gameId, id), hidden ? isNotNull(scores.hiddenAt) : isNull(scores.hiddenAt)),
        hidden ? "hidden" : "ranking",
        request.query.limit,
      );
      // Observador vê o dia, sem a hora, e não vê quem ocultou (revisão LGPD da fase 4):
      // tablet + hora exata poderiam ser cruzados com o atendimento, e o login do servidor
      // é coisa da moderação (a auditoria completa é só do admin).
      if (currentUser(request).role === "viewer")
        return rows.map((r) => ({ ...r, playedAt: null, hiddenBy: null }));
      return rows;
    },
  );

  for (const hide of [true, false]) {
    app.post(
      `/admin/scores/:id/${hide ? "hide" : "unhide"}`,
      {
        preHandler: editors,
        schema: { params: z.object({ id: idSchema }), response: { 200: adminScoreSchema } },
      },
      async (request) => {
        const me = currentUser(request);
        const { id } = request.params;
        return withAuditedContent(app.db, me.id, async (tx, audit, version) => {
          const [current] = await tx.select().from(scores).where(eq(scores.id, id)).for("update");
          if (!current)
            throw new HttpError(404, "pontuacao_nao_encontrada", "Pontuação não encontrada.");
          if ((current.hiddenAt !== null) === hide)
            throw new HttpError(
              409,
              hide ? "ja_ocultada" : "nao_ocultada",
              hide ? "Esta pontuação já está ocultada." : "Esta pontuação não está ocultada.",
            );
          await tx
            .update(scores)
            .set(
              hide
                ? { hiddenAt: new Date(), hiddenBy: me.id, moderationVersion: version }
                : { hiddenAt: null, hiddenBy: null, moderationVersion: version },
            )
            .where(eq(scores.id, id));
          const [after] = await loadScores(tx, and(eq(scores.id, id)), "ranking", 1);
          if (!after) throw new Error("Falha ao reler a pontuação.");
          await audit({
            action: hide ? "ocultar_pontuacao" : "reexibir_pontuacao",
            entity: "score",
            entityId: id,
            before: { gameId: current.gameId, nickname: current.nickname, points: current.points },
            after: { hidden: hide },
          });
          return after;
        });
      },
    );
  }
};
