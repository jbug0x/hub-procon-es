import { RANKING_SIZE_DEFAULT, type RankingEntry } from "@hub/shared";
import { and, asc, desc, eq, isNull } from "drizzle-orm";

import type { LocalDb } from "./client";
import { scores } from "./schema";

/**
 * Ranking "Este tablet": pontuações feitas neste aparelho, com ou sem rede.
 * Mesma ordem da API: mais pontos primeiro; empate, quem fez antes fica na frente.
 * Recusadas pela API (apelido bloqueado etc.) ficam de fora.
 * `pending`: ainda na fila (a tela mostra "aguardando envio").
 */
export type LocalRankingEntry = RankingEntry & { pending: boolean };

export async function localRanking(
  db: LocalDb,
  gameId: string,
  limit = RANKING_SIZE_DEFAULT,
): Promise<LocalRankingEntry[]> {
  const rows = await db
    .select({
      nickname: scores.nickname,
      points: scores.points,
      playedAt: scores.playedAt,
      syncedAt: scores.syncedAt,
    })
    .from(scores)
    .where(and(eq(scores.gameId, gameId), isNull(scores.rejectedReason)))
    .orderBy(desc(scores.points), asc(scores.playedAt), asc(scores.id))
    .limit(limit);
  return rows.map(({ syncedAt, ...r }, i) => ({
    position: i + 1,
    ...r,
    pending: syncedAt === null,
  }));
}
