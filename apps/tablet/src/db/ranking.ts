import { RANKING_SIZE_DEFAULT, type RankingEntry } from "@hub/shared";
import { and, asc, count, desc, eq, gte, isNull } from "drizzle-orm";

import type { LocalDb } from "./client";
import { scores } from "./schema";

/**
 * Ranking "Este tablet": pontuações feitas neste aparelho, com ou sem rede.
 * Mesma ordem da API: mais pontos primeiro; empate, quem fez antes fica na frente.
 * Recusadas pela API (apelido bloqueado etc.) e ocultadas no painel ficam de fora.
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
    .where(and(eq(scores.gameId, gameId), isNull(scores.rejectedReason), isNull(scores.hiddenAt)))
    .orderBy(desc(scores.points), asc(scores.playedAt), asc(scores.id))
    .limit(limit);
  return rows.map(({ syncedAt, ...r }, i) => ({
    position: i + 1,
    ...r,
    pending: syncedAt === null,
  }));
}

/**
 * Em que posição do ranking "Este tablet" ficaria uma pontuação nova (fim de jogo).
 * Empate fica atrás de quem fez antes, como no ranking.
 */
export async function localPositionFor(db: LocalDb, gameId: string, points: number) {
  const [row] = await db
    .select({ ahead: count() })
    .from(scores)
    .where(
      and(
        eq(scores.gameId, gameId),
        isNull(scores.rejectedReason),
        isNull(scores.hiddenAt),
        gte(scores.points, points),
      ),
    );
  return (row?.ahead ?? 0) + 1;
}
