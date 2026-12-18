import {
  GAME_AUDIENCES,
  GAME_STATUSES_VISIBLE_ON_TABLET,
  type GameAudience,
  type GameStatus,
  type SyncContentResponse,
} from "@hub/shared";
import { asc, eq, inArray, isNotNull, isNull, notInArray, sql } from "drizzle-orm";

import type { LocalDb, Store } from "./client";
import { assertServerEpoch, setMeta } from "./meta";
import { assets, gameContent, games, scores } from "./schema";

/**
 * Aplica o que veio de `GET /sync/content` numa transação só: ou tudo, ou nada.
 * - `reset`: a API mandou tudo e o local é substituído (não mesclado).
 * - Conteúdo arquivado é apagado daqui (o banco local é só cache; a API guarda tudo).
 * - O manifesto de imagens vem completo: o que saiu dele sai daqui também.
 * - Pontuações deste tablet ocultadas no painel saem do ranking local (`moderation`).
 * - A versão do conteúdo é gravada junto, para nunca pular uma mudança.
 */
export async function applyContent(
  store: Store,
  response: SyncContentResponse,
  epoch?: number,
): Promise<void> {
  await store.write(async (db) => {
    await assertServerEpoch(db, epoch);
    if (response.reset) {
      await db.delete(gameContent);
      await db.delete(games);
    }

    for (const g of response.games) {
      const row = {
        id: g.id,
        slug: g.slug,
        typeId: g.typeId,
        title: g.title,
        description: g.description,
        coverSha256: g.coverSha256,
        status: g.status,
        audience: g.audience ?? "todos",
        sortOrder: g.sortOrder,
        config: g.config,
        version: g.version,
        updatedAt: g.updatedAt,
      };
      const { id: _id, ...set } = row;
      await db.insert(games).values(row).onConflictDoUpdate({ target: games.id, set });
    }

    for (const c of response.content) {
      if (c.archived) {
        await db.delete(gameContent).where(eq(gameContent.id, c.id));
        continue;
      }
      const set = { gameId: c.gameId, data: c.data, sortOrder: c.sortOrder, version: c.version };
      await db
        .insert(gameContent)
        .values({ id: c.id, ...set })
        .onConflictDoUpdate({ target: gameContent.id, set });
    }

    const manifest = response.assets.map((a) => a.sha256);
    await (manifest.length
      ? db.delete(assets).where(notInArray(assets.sha256, manifest))
      : db.delete(assets));
    for (const a of response.assets) {
      // Mantém `downloadedAt` de quem já tem o arquivo.
      await db
        .insert(assets)
        .values({ sha256: a.sha256, mime: a.mime, size: a.size })
        .onConflictDoUpdate({ target: assets.sha256, set: { mime: a.mime, size: a.size } });
    }

    // Moderação do ranking (ADR 0010): só pontuações deste tablet. No reset, a lista vem
    // completa; então limpa as marcações antes, para nada ficar oculto por engano.
    if (response.reset) {
      await db.update(scores).set({ hiddenAt: null }).where(isNotNull(scores.hiddenAt));
    }
    const now = new Date().toISOString();
    for (const m of response.moderation) {
      await db
        .update(scores)
        .set({ hiddenAt: m.hidden ? now : null })
        .where(eq(scores.id, m.scoreId));
    }

    await setMeta(db, "contentVersion", String(response.version));
  });
}

export interface LocalGame {
  id: string;
  slug: string;
  typeId: string;
  title: string;
  description: string;
  coverSha256: string | null;
  status: GameStatus;
  audience: GameAudience;
  config: unknown;
}

const asAudience = (value: string): GameAudience =>
  (GAME_AUDIENCES as readonly string[]).includes(value) ? (value as GameAudience) : "todos";

/** Jogos do hub (ativos e bloqueados), na ordem definida no painel. */
export async function visibleGames(db: LocalDb): Promise<LocalGame[]> {
  const rows = await db
    .select({
      id: games.id,
      slug: games.slug,
      typeId: games.typeId,
      title: games.title,
      description: games.description,
      coverSha256: games.coverSha256,
      status: games.status,
      audience: games.audience,
      config: games.config,
    })
    .from(games)
    .where(inArray(games.status, [...GAME_STATUSES_VISIBLE_ON_TABLET]))
    .orderBy(asc(games.sortOrder), asc(games.title));
  return rows.map((r) => ({
    ...r,
    status: r.status as GameStatus,
    audience: asAudience(r.audience),
  }));
}

/** Conteúdo de um jogo, na ordem do painel. */
export async function contentOf(
  db: LocalDb,
  gameId: string,
): Promise<{ id: string; data: unknown }[]> {
  return db
    .select({ id: gameContent.id, data: gameContent.data })
    .from(gameContent)
    .where(eq(gameContent.gameId, gameId))
    .orderBy(asc(gameContent.sortOrder), asc(gameContent.id));
}

export interface MissingAsset {
  sha256: string;
  mime: string;
  size: number;
  attempts: number;
  lastAttemptAt: string | null;
}

/** Imagens do manifesto que ainda não foram baixadas; as menos tentadas primeiro. */
export async function missingAssets(db: LocalDb): Promise<MissingAsset[]> {
  return db
    .select({
      sha256: assets.sha256,
      mime: assets.mime,
      size: assets.size,
      attempts: assets.attempts,
      lastAttemptAt: assets.lastAttemptAt,
    })
    .from(assets)
    .where(isNull(assets.downloadedAt))
    .orderBy(asc(assets.attempts), asc(assets.sha256));
}

/** Hashes das imagens que já estão no tablet (as capas só aparecem depois de baixadas). */
export async function downloadedAssets(db: LocalDb): Promise<Set<string>> {
  const rows = await db
    .select({ sha256: assets.sha256 })
    .from(assets)
    .where(isNotNull(assets.downloadedAt));
  return new Set(rows.map((r) => r.sha256));
}

/** Download falhou: conta a tentativa (a imagem espera mais antes da próxima). */
export async function markAssetFailed(store: Store, sha256: string, now: Date): Promise<void> {
  await store.write((db) =>
    db
      .update(assets)
      .set({ attempts: sql`${assets.attempts} + 1`, lastAttemptAt: now.toISOString() })
      .where(eq(assets.sha256, sha256)),
  );
}

export async function markAssetDownloaded(store: Store, sha256: string, now: Date): Promise<void> {
  await store.write((db) =>
    db.update(assets).set({ downloadedAt: now.toISOString() }).where(eq(assets.sha256, sha256)),
  );
}

/** Usado para conferir se o banco está vazio (primeira sincronização ainda não aconteceu). */
export async function gameCount(db: LocalDb): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(games);
  return Number(row?.n ?? 0);
}
