import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Banco local do tablet (SQLite). Guarda o conteúdo baixado da API e a fila do que
 * ainda não subiu. Nenhum dado pessoal: o apelido é livre e não liga a ninguém (ADR 0004).
 * O token do aparelho NUNCA fica aqui (vai no expo-secure-store).
 *
 * Nomes das colunas explícitos (snake_case), sem depender do `casing` de cada driver.
 *
 * Mudou algo? `pnpm --filter @hub/tablet db:generate` gera a migration e o arquivo
 * embutido `migrations.generated.ts`. Nunca edite uma migration já instalada num tablet.
 */

/** Pares chave/valor: versão do conteúdo, endereço da API etc. (ver `meta.ts`). */
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** Jogos como vieram de `/sync/content`. */
export const games = sqliteTable("games", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  typeId: text("type_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  coverSha256: text("cover_sha256"),
  status: text("status").notNull(),
  /** Público (etiqueta no cartão). `todos` quando a API não manda. */
  audience: text("audience").notNull().default("todos"),
  sortOrder: integer("sort_order").notNull(),
  /** JSON; validado pelo schema do tipo do jogo na hora de abrir. */
  config: text("config", { mode: "json" }).$type<unknown>(),
  version: integer("version").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** Itens de conteúdo (ex.: perguntas). Arquivados na API são apagados daqui (é só cache). */
export const gameContent = sqliteTable(
  "game_content",
  {
    id: text("id").primaryKey(),
    gameId: text("game_id").notNull(),
    data: text("data", { mode: "json" }).$type<unknown>(),
    sortOrder: integer("sort_order").notNull(),
    version: integer("version").notNull(),
  },
  (t) => [index("game_content_game_idx").on(t.gameId, t.sortOrder)],
);

/** Manifesto de imagens. `downloadedAt` nulo = ainda falta baixar o arquivo. */
export const assets = sqliteTable("assets", {
  sha256: text("sha256").primaryKey(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  downloadedAt: text("downloaded_at"),
  /** Downloads que falharam (404, hash errado…): a imagem espera mais a cada falha. */
  attempts: integer("attempts").notNull().default(0),
  lastAttemptAt: text("last_attempt_at"),
});

/**
 * Pontuações feitas neste tablet. Servem de fila (sem `syncedAt`) e de ranking local.
 * Ficam guardadas depois de sincronizar, para a aba "Este tablet".
 */
export const scores = sqliteTable(
  "scores",
  {
    /** UUID v4 gerado no tablet na hora da partida (idempotência na API). */
    id: text("id").primaryKey(),
    gameId: text("game_id").notNull(),
    nickname: text("nickname").notNull(),
    points: integer("points").notNull(),
    playedAt: text("played_at").notNull(),
    /** Quando a API confirmou (aceitou ou recusou). Nulo = ainda na fila. */
    syncedAt: text("synced_at"),
    /** Motivo da recusa da API; recusadas não entram no ranking local. */
    rejectedReason: text("rejected_reason"),
    /**
     * Quando a sincronização avisou que o painel ocultou esta pontuação (ADR 0010).
     * Ocultadas não entram no ranking local; reexibir no painel volta a nulo.
     */
    hiddenAt: text("hidden_at"),
  },
  (t) => [
    index("scores_queue_idx").on(t.syncedAt, t.playedAt),
    index("scores_ranking_idx").on(t.gameId, t.points),
  ],
);

/** Eventos de uso (partida iniciada/terminada). Saem da tabela quando a API confirma. */
export const playEvents = sqliteTable(
  "play_events",
  {
    id: text("id").primaryKey(),
    gameId: text("game_id").notNull(),
    kind: text("kind").notNull(),
    at: text("at").notNull(),
  },
  (t) => [index("play_events_at_idx").on(t.at)],
);

/** Log local (a sincronização falha em silêncio; aqui fica o porquê). Só os últimos 500. */
export const syncLog = sqliteTable("sync_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: text("at").notNull(),
  level: text("level").notNull(),
  message: text("message").notNull(),
});
