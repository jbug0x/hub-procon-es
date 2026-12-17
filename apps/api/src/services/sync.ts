import {
  checkNickname,
  playEventInputSchema,
  scoreInputSchema,
  splitBatch,
  type SyncBatchResponse,
  type SyncContentResponse,
} from "@hub/shared";
import { and, eq, gt, inArray } from "drizzle-orm";

import type { Database } from "../db/client";
import { currentContentVersion } from "../db/content-version";
import { assets, devices, gameContent, games, playEvents, scores } from "../db/schema";

type Rejected = SyncBatchResponse["rejected"];

/** Dos jogos citados no lote, quais existem (em qualquer estado: arquivar não apaga dados). */
async function existingGameIds(db: Database, ids: readonly string[]): Promise<Set<string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Set();
  const rows = await db.select({ id: games.id }).from(games).where(inArray(games.id, unique));
  return new Set(rows.map((r) => r.id));
}

/** Separa os itens válidos cujo jogo não existe. */
function dropUnknownGames<T extends { id: string; gameId: string }>(
  items: T[],
  known: Set<string>,
  rejected: Rejected,
): T[] {
  return items.filter((item) => {
    if (known.has(item.gameId)) return true;
    rejected.push({ id: item.id, reason: "jogo_inexistente" });
    return false;
  });
}

/** Erro de DADO do Postgres (classes 22 e 23: valor inválido, restrição violada). */
function isDataError(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && /^2[23]/.test(code)) return true;
  }
  return false;
}

/**
 * Insere com ON CONFLICT DO NOTHING. Se o lote inteiro falhar por erro de dado, tenta
 * item a item: só o item problemático é rejeitado (`erro_gravacao`) e a fila não trava.
 * Erros de outro tipo (banco fora do ar) sobem como 500 e o tablet tenta de novo depois.
 */
async function insertIdempotent<T extends { id: string }>(
  rows: T[],
  insert: (rows: T[]) => Promise<Array<{ id: string }>>,
): Promise<{ inserted: Set<string>; failed: string[] }> {
  if (rows.length === 0) return { inserted: new Set(), failed: [] };
  try {
    return { inserted: new Set((await insert(rows)).map((r) => r.id)), failed: [] };
  } catch (err) {
    if (!isDataError(err)) throw err;
  }
  const inserted = new Set<string>();
  const failed: string[] = [];
  for (const row of rows) {
    try {
      for (const r of await insert([row])) inserted.add(r.id);
    } catch (err) {
      if (!isDataError(err)) throw err;
      failed.push(row.id);
    }
  }
  return { inserted, failed };
}

/**
 * Monta a resposta. Os IDs que não foram inseridos agora já existiam: se a linha
 * existente é DESTE tablet, é reenvio (aceito); se é de outro, é conflito (rejeitado,
 * para o bug aparecer em vez de o dado sumir).
 */
async function buildResponse(
  rows: Array<{ id: string }>,
  result: { inserted: Set<string>; failed: string[] },
  ownerOf: (ids: string[]) => Promise<Array<{ id: string; deviceId: string }>>,
  deviceId: string,
  rejected: Rejected,
): Promise<SyncBatchResponse> {
  const failed = new Set(result.failed);
  for (const id of failed) rejected.push({ id, reason: "erro_gravacao" });

  const accepted = new Set(result.inserted);
  const existing = [...new Set(rows.map((r) => r.id))].filter(
    (id) => !accepted.has(id) && !failed.has(id),
  );
  if (existing.length > 0) {
    for (const row of await ownerOf(existing)) {
      if (row.deviceId === deviceId) accepted.add(row.id);
      else rejected.push({ id: row.id, reason: "id_conflitante" });
    }
  }

  // Um ID aceito não aparece como rejeitado (ex.: duplicado no lote, uma cópia ruim).
  const seen = new Set<string>();
  return {
    accepted: [...accepted],
    rejected: rejected.filter((r) => !accepted.has(r.id) && !seen.has(r.id) && seen.add(r.id)),
  };
}

async function touchDevice(db: Database, deviceId: string): Promise<void> {
  await db.update(devices).set({ lastSyncAt: new Date() }).where(eq(devices.id, deviceId));
}

/**
 * Recebe um lote de pontuações. Idempotente: o `id` é o UUID gerado no tablet e a
 * inserção usa ON CONFLICT DO NOTHING; reenvio volta como aceito sem duplicar.
 * O apelido passa de novo pelo filtro de packages/shared.
 */
export async function receiveScores(
  db: Database,
  deviceId: string,
  items: readonly unknown[],
): Promise<SyncBatchResponse> {
  const { valid, invalidIds } = splitBatch(items, scoreInputSchema);
  const rejected: Rejected = invalidIds.map((id) => ({ id, reason: "dados_invalidos" }));

  const filtered = valid.flatMap((score) => {
    const check = checkNickname(score.nickname);
    if (check.ok) return [{ ...score, nickname: check.nickname }];
    rejected.push({ id: score.id, reason: check.reason });
    return [];
  });

  const known = await existingGameIds(
    db,
    filtered.map((s) => s.gameId),
  );
  const rows = dropUnknownGames(filtered, known, rejected).map((s) => ({
    id: s.id,
    gameId: s.gameId,
    deviceId,
    nickname: s.nickname,
    points: s.points,
    playedAt: new Date(s.playedAt),
  }));

  const result = await insertIdempotent(rows, (batch) =>
    db
      .insert(scores)
      .values(batch)
      .onConflictDoNothing({ target: scores.id })
      .returning({ id: scores.id }),
  );
  await touchDevice(db, deviceId);
  return buildResponse(
    rows,
    result,
    (ids) =>
      db
        .select({ id: scores.id, deviceId: scores.deviceId })
        .from(scores)
        .where(inArray(scores.id, ids)),
    deviceId,
    rejected,
  );
}

/** Recebe um lote de eventos de uso. Mesma lógica idempotente das pontuações. */
export async function receiveEvents(
  db: Database,
  deviceId: string,
  items: readonly unknown[],
): Promise<SyncBatchResponse> {
  const { valid, invalidIds } = splitBatch(items, playEventInputSchema);
  const rejected: Rejected = invalidIds.map((id) => ({ id, reason: "dados_invalidos" }));

  const known = await existingGameIds(
    db,
    valid.map((e) => e.gameId),
  );
  const rows = dropUnknownGames(valid, known, rejected).map((e) => ({
    id: e.id,
    gameId: e.gameId,
    deviceId,
    kind: e.kind,
    at: new Date(e.at),
  }));

  const result = await insertIdempotent(rows, (batch) =>
    db
      .insert(playEvents)
      .values(batch)
      .onConflictDoNothing({ target: playEvents.id })
      .returning({ id: playEvents.id }),
  );
  await touchDevice(db, deviceId);
  return buildResponse(
    rows,
    result,
    (ids) =>
      db
        .select({ id: playEvents.id, deviceId: playEvents.deviceId })
        .from(playEvents)
        .where(inArray(playEvents.id, ids)),
    deviceId,
    rejected,
  );
}

/**
 * Tudo o que mudou depois de `since`. Lê numa transação REPEATABLE READ: a versão e os
 * dados vêm do mesmo instante, então o tablet não pula nenhuma alteração.
 * Jogos ocultos/arquivados também vêm (com o estado), para o tablet tirá-los do hub.
 * Pontuações deste tablet ocultadas ou reexibidas no painel vêm em `moderation`.
 * Se o tablet está à frente do servidor (backup restaurado, outro ambiente), manda tudo
 * com `reset: true`.
 */
export async function contentSince(
  db: Database,
  deviceId: string,
  requestedSince: number,
): Promise<SyncContentResponse> {
  const result = await db.transaction(
    async (tx) => {
      const version = await currentContentVersion(tx);
      const reset = requestedSince > version;
      const since = reset ? 0 : requestedSince;
      const gameRows = await tx
        .select({
          id: games.id,
          slug: games.slug,
          typeId: games.typeId,
          title: games.title,
          description: games.description,
          coverSha256: assets.sha256,
          status: games.status,
          audience: games.audience,
          sortOrder: games.sortOrder,
          config: games.config,
          version: games.version,
          updatedAt: games.updatedAt,
        })
        .from(games)
        .leftJoin(assets, eq(assets.id, games.coverAssetId))
        .where(gt(games.version, since));
      const contentRows = await tx
        .select({
          id: gameContent.id,
          gameId: gameContent.gameId,
          data: gameContent.data,
          sortOrder: gameContent.sortOrder,
          archivedAt: gameContent.archivedAt,
          version: gameContent.version,
        })
        .from(gameContent)
        .where(gt(gameContent.version, since));
      // Manifesto completo de imagens: o tablet baixa só as que ainda não tem.
      const assetRows = await tx
        .select({ sha256: assets.sha256, mime: assets.mime, size: assets.size })
        .from(assets);
      // Moderação (ADR 0010): só as pontuações DESTE tablet, mudadas depois de `since`.
      const moderationRows = await tx
        .select({ scoreId: scores.id, hiddenAt: scores.hiddenAt })
        .from(scores)
        .where(and(eq(scores.deviceId, deviceId), gt(scores.moderationVersion, since)));
      return { version, reset, gameRows, contentRows, assetRows, moderationRows };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  await touchDevice(db, deviceId);

  return {
    version: result.version,
    reset: result.reset,
    games: result.gameRows.map((g) => ({ ...g, updatedAt: g.updatedAt.toISOString() })),
    content: result.contentRows.map(({ archivedAt, ...c }) => ({
      ...c,
      archived: archivedAt !== null,
    })),
    assets: result.assetRows,
    moderation: result.moderationRows.map((m) => ({
      scoreId: m.scoreId,
      hidden: m.hiddenAt !== null,
    })),
  };
}
