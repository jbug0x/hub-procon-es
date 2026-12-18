import {
  checkNickname,
  type NicknameCheck,
  type PlayEventInput,
  type PlayEventKind,
  playEventInputSchema,
  type ScoreInput,
  scoreInputSchema,
  SYNC_BATCH_MAX,
  type SyncBatchResponse,
} from "@hub/shared";
import { asc, count, inArray, isNull } from "drizzle-orm";

import type { LocalDb, Store } from "./client";
import { assertServerEpoch } from "./meta";
import { playEvents, scores } from "./schema";

/** O que vem de fora: gerador de UUID v4 (expo-crypto no app) e relógio. */
export interface QueueDeps {
  newId: () => string;
  now: () => Date;
}

export type RecordScoreResult =
  | { ok: true; score: ScoreInput }
  | { ok: false; reason: Exclude<NicknameCheck, { ok: true }>["reason"] };

/**
 * Grava a pontuação de uma partida: passa o apelido pelo filtro (o mesmo da API), gera o
 * UUID na hora e põe na fila. Funciona sem rede; a sincronização sobe depois.
 */
export async function recordScore(
  store: Store,
  input: { gameId: string; nickname: string; points: number },
  deps: QueueDeps,
): Promise<RecordScoreResult> {
  const check = checkNickname(input.nickname);
  if (!check.ok) return { ok: false, reason: check.reason };
  const score = scoreInputSchema.parse({
    id: deps.newId(),
    gameId: input.gameId,
    nickname: check.nickname,
    points: input.points,
    playedAt: deps.now().toISOString(),
  });
  await store.write((db) => db.insert(scores).values(score));
  return { ok: true, score };
}

export async function recordEvent(
  store: Store,
  input: { gameId: string; kind: PlayEventKind },
  deps: QueueDeps,
): Promise<PlayEventInput> {
  const event = playEventInputSchema.parse({
    id: deps.newId(),
    gameId: input.gameId,
    kind: input.kind,
    at: deps.now().toISOString(),
  });
  await store.write((db) => db.insert(playEvents).values(event));
  return event;
}

/** Próximo lote de pontuações a enviar (as mais antigas primeiro). */
export async function pendingScores(db: LocalDb, limit = SYNC_BATCH_MAX): Promise<ScoreInput[]> {
  return db
    .select({
      id: scores.id,
      gameId: scores.gameId,
      nickname: scores.nickname,
      points: scores.points,
      playedAt: scores.playedAt,
    })
    .from(scores)
    .where(isNull(scores.syncedAt))
    .orderBy(asc(scores.playedAt), asc(scores.id))
    .limit(Math.min(limit, SYNC_BATCH_MAX));
}

export async function pendingEvents(
  db: LocalDb,
  limit = SYNC_BATCH_MAX,
): Promise<PlayEventInput[]> {
  const rows = await db
    .select()
    .from(playEvents)
    .orderBy(asc(playEvents.at), asc(playEvents.id))
    .limit(Math.min(limit, SYNC_BATCH_MAX));
  return rows.map((r) => ({ ...r, kind: r.kind as PlayEventKind }));
}

/** IDs da resposta que de fato estavam no lote enviado (resposta estranha não mexe no resto). */
function confirmed(sent: readonly string[], response: SyncBatchResponse) {
  const inBatch = new Set(sent);
  return {
    accepted: response.accepted.filter((id) => inBatch.has(id)),
    rejected: response.rejected.filter((r) => inBatch.has(r.id)),
  };
}

/**
 * Aplica a resposta de `POST /sync/scores`. Aceitas e recusadas saem da fila; as que não
 * vieram em nenhuma lista ficam para a próxima vez. As pontuações continuam guardadas para
 * o ranking "Este tablet"; as recusadas ficam de fora dele.
 */
export async function applyScoreResult(
  store: Store,
  sentIds: readonly string[],
  response: SyncBatchResponse,
  now: Date,
  epoch?: number,
): Promise<{ accepted: number; rejected: number }> {
  const { accepted, rejected } = confirmed(sentIds, response);
  const at = now.toISOString();
  await store.write(async (db) => {
    await assertServerEpoch(db, epoch);
    if (accepted.length) {
      await db.update(scores).set({ syncedAt: at }).where(inArray(scores.id, accepted));
    }
    for (const r of rejected) {
      await db
        .update(scores)
        .set({ syncedAt: at, rejectedReason: r.reason })
        .where(inArray(scores.id, [r.id]));
    }
  });
  return { accepted: accepted.length, rejected: rejected.length };
}

/** Aplica a resposta de `POST /sync/events`: confirmados (aceitos ou recusados) são apagados. */
export async function applyEventResult(
  store: Store,
  sentIds: readonly string[],
  response: SyncBatchResponse,
  epoch?: number,
): Promise<{ accepted: number; rejected: number }> {
  const { accepted, rejected } = confirmed(sentIds, response);
  const done = [...accepted, ...rejected.map((r) => r.id)];
  if (done.length)
    await store.write(async (db) => {
      await assertServerEpoch(db, epoch);
      await db.delete(playEvents).where(inArray(playEvents.id, done));
    });
  return { accepted: accepted.length, rejected: rejected.length };
}

/** Quanto ainda não subiu: pontuações na fila e eventos de uso (aviso da troca de servidor). */
export async function pendingCounts(db: LocalDb): Promise<{ scores: number; events: number }> {
  const [s] = await db.select({ n: count() }).from(scores).where(isNull(scores.syncedAt));
  const [e] = await db.select({ n: count() }).from(playEvents);
  return { scores: s?.n ?? 0, events: e?.n ?? 0 };
}
