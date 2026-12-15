import type { RankingResponse } from "@hub/shared";
import { and, asc, desc, eq, isNull } from "drizzle-orm";

import type { Database } from "../db/client";
import { games, scores } from "../db/schema";
import { HttpError } from "../errors";

/**
 * Ranking geral de um jogo (todos os tablets). Eterno: não zera por período.
 * Entradas ocultadas pela moderação ficam de fora. Empate: quem fez antes fica na frente.
 * Jogo oculto ou arquivado não tem ranking público (o tablet nem mostra o jogo).
 */
export async function gameRanking(
  db: Database,
  gameId: string,
  limit: number,
): Promise<RankingResponse> {
  const [game] = await db.select({ status: games.status }).from(games).where(eq(games.id, gameId));
  if (!game || game.status === "hidden" || game.status === "archived") {
    throw new HttpError(404, "jogo_nao_encontrado", "Jogo não encontrado.");
  }

  const rows = await db
    .select({ nickname: scores.nickname, points: scores.points, playedAt: scores.playedAt })
    .from(scores)
    .where(and(eq(scores.gameId, gameId), isNull(scores.hiddenAt)))
    .orderBy(desc(scores.points), asc(scores.playedAt), asc(scores.id))
    .limit(limit);

  return {
    gameId,
    entries: rows.map((row, i) => ({
      position: i + 1,
      nickname: row.nickname,
      points: row.points,
      playedAt: row.playedAt.toISOString(),
    })),
  };
}
