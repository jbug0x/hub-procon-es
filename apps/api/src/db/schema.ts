// Schema do banco (Drizzle). Regras: .claude/rules/banco.md
// - Nenhuma coluna de dado pessoal de jogador (ADR 0004).
// - Nada de ON DELETE CASCADE: jogos, conteúdo e pontuações são arquivados/ocultados.
// - Datas em timestamptz (UTC). Toda mudança gera NOVA migration (`pnpm db:generate`).

import { GAME_AUDIENCES, GAME_STATUSES, PLAY_EVENT_KINDS, USER_ROLES } from "@hub/shared";
import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
// `$onUpdate` é só no código (Drizzle preenche em todo update), não muda o banco.
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const userRole = pgEnum("user_role", USER_ROLES);
export const gameStatus = pgEnum("game_status", GAME_STATUSES);
export const gameAudience = pgEnum("game_audience", GAME_AUDIENCES);
export const playEventKind = pgEnum("play_event_kind", PLAY_EVENT_KINDS);

// ───────────────────────────── Painel ─────────────────────────────

/** Servidores do Procon que usam o painel. Sem e-mail, CPF ou nome completo. */
export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    username: text().notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole().notNull(),
    active: boolean().notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("users_username_key").on(t.username),
    check("users_username_format", sql`${t.username} ~ '^[a-z0-9._-]{3,32}$'`),
  ],
);

/** Sessões do painel. O id é o SHA-256 do token do cookie: o token em si não fica no banco. */
export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

/** Toda alteração feita pelo painel, gravada na mesma transação da alteração. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial({ mode: "number" }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    action: text().notNull(),
    entity: text().notNull(),
    entityId: text("entity_id"),
    before: jsonb(),
    after: jsonb(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_log_at_idx").on(t.at.desc()),
    index("audit_log_entity_idx").on(t.entity, t.entityId),
  ],
);

// ───────────────────────────── Tablets ─────────────────────────────

/** Tablets registrados. Só o hash do token; nada de IMEI, serial ou ID de anúncio. */
export const devices = pgTable(
  "devices",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    tokenHash: text("token_hash").notNull(),
    active: boolean().notNull().default(true),
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("devices_token_hash_key").on(t.tokenHash)],
);

/** Código de uso único gerado pelo admin para registrar um tablet. */
export const deviceRegistrationCodes = pgTable(
  "device_registration_codes",
  {
    id: uuid().primaryKey().defaultRandom(),
    codeHash: text("code_hash").notNull(),
    deviceName: text("device_name").notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    deviceId: uuid("device_id").references(() => devices.id),
  },
  (t) => [uniqueIndex("device_registration_codes_code_hash_key").on(t.codeHash)],
);

// ───────────────────────────── Jogos ─────────────────────────────

/**
 * Contador global de versão do conteúdo (uma linha só). Toda alteração de jogo ou
 * conteúdo pega o próximo valor com UPDATE ... RETURNING, o que serializa os escritores:
 * o tablet nunca vê uma versão cujo conteúdo ainda não foi gravado.
 */
export const contentVersion = pgTable(
  "content_version",
  {
    id: smallint().primaryKey().default(1),
    value: bigint({ mode: "number" }).notNull().default(0),
  },
  (t) => [check("content_version_single_row", sql`${t.id} = 1`)],
);

/** Tipos de jogo conhecidos (quiz, memória…). O código de cada tipo fica em packages/games. */
export const gameTypes = pgTable("game_types", {
  id: text().primaryKey(),
  name: text().notNull(),
  schemaVersion: integer("schema_version").notNull(),
});

/** Imagens. O arquivo fica em disco com o nome igual ao SHA-256 (ADR 0008). */
export const assets = pgTable(
  "assets",
  {
    id: uuid().primaryKey().defaultRandom(),
    sha256: text().notNull(),
    filename: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    createdBy: uuid("created_by").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("assets_sha256_key").on(t.sha256),
    check("assets_sha256_format", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check("assets_size_positive", sql`${t.size} > 0`),
  ],
);

/** Um jogo = instância de um tipo, com conteúdo próprio. "Excluir" é status = archived. */
export const games = pgTable(
  "games",
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull(),
    typeId: text("type_id")
      .notNull()
      .references(() => gameTypes.id),
    title: text().notNull(),
    description: text().notNull().default(""),
    coverAssetId: uuid("cover_asset_id").references(() => assets.id),
    status: gameStatus().notNull().default("active"),
    /** Público: etiqueta no cartão do hub. */
    audience: gameAudience().notNull().default("todos"),
    sortOrder: integer("sort_order").notNull().default(0),
    config: jsonb().notNull().default({}),
    version: bigint({ mode: "number" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("games_slug_key").on(t.slug),
    index("games_version_idx").on(t.version),
    check("games_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

/** Itens de conteúdo (ex.: perguntas). `data` é validado pelo schema do tipo antes de gravar. */
export const gameContent = pgTable(
  "game_content",
  {
    id: uuid().primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    data: jsonb().notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    version: bigint({ mode: "number" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("game_content_game_id_idx").on(t.gameId),
    index("game_content_version_idx").on(t.version),
  ],
);

// ───────────────────────────── Dados de uso ─────────────────────────────

/** Pontuações. `id` é o UUID gerado no tablet: reenvios não duplicam. Ocultar = hidden_at (ADR 0010). */
export const scores = pgTable(
  "scores",
  {
    id: uuid().primaryKey(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id),
    nickname: text().notNull(),
    points: integer().notNull(),
    playedAt: timestamp("played_at", { withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    hiddenBy: uuid("hidden_by").references(() => users.id),
    /**
     * Versão do conteúdo em que a pontuação foi ocultada ou reexibida pela última vez
     * (ADR 0010). A sincronização avisa o tablet dono das mudanças depois da versão dele.
     */
    moderationVersion: integer("moderation_version"),
  },
  (t) => [
    // Ranking: maior pontuação primeiro; empate fica com quem fez antes.
    index("scores_ranking_idx")
      .on(t.gameId, t.points.desc(), t.playedAt.asc())
      .where(sql`${t.hiddenAt} is null`),
    index("scores_device_id_idx").on(t.deviceId),
    index("scores_moderation_idx")
      .on(t.deviceId, t.moderationVersion)
      .where(sql`${t.moderationVersion} is not null`),
    check("scores_nickname_format", sql`${t.nickname} ~ '^[A-Z]{1,5}$'`),
    check("scores_points_range", sql`${t.points} >= 0`),
  ],
);

/** Eventos de uso (partida iniciada/terminada), para as estatísticas. Sem dado de pessoa. */
export const playEvents = pgTable(
  "play_events",
  {
    id: uuid().primaryKey(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id),
    kind: playEventKind().notNull(),
    at: timestamp({ withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("play_events_game_at_idx").on(t.gameId, t.at),
    index("play_events_device_id_idx").on(t.deviceId),
  ],
);
