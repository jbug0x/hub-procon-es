import { z } from "zod";

import {
  dateTimeSchema,
  gameAudienceSchema,
  gameStatusSchema,
  idSchema,
  sha256Schema,
} from "./common";

// ───────────── Jogos e conteúdo no painel ─────────────
// O formato de cada item de conteúdo (ex.: uma pergunta) é do módulo do jogo
// (`@hub/game-<tipo>/schema`); aqui ele passa como `unknown` e a API valida pelo tipo.

export const GAME_TITLE_MAX = 60;
export const GAME_DESCRIPTION_MAX = 140;

export const gameTitleSchema = z.string().trim().min(3).max(GAME_TITLE_MAX);
export const gameDescriptionSchema = z.string().trim().max(GAME_DESCRIPTION_MAX);

/** Tipo de jogo que a API sabe validar (o tablet precisa conhecer o mesmo tipo). */
export const adminGameTypeSchema = z.object({ id: z.string(), name: z.string() });
export type AdminGameType = z.infer<typeof adminGameTypeSchema>;

export const adminGameSchema = z.object({
  id: idSchema,
  slug: z.string(),
  typeId: z.string(),
  title: z.string(),
  description: z.string(),
  audience: gameAudienceSchema,
  status: gameStatusSchema,
  coverAssetId: idSchema.nullable(),
  coverSha256: sha256Schema.nullable(),
  sortOrder: z.int(),
  /** Itens de conteúdo ativos (ex.: perguntas não arquivadas). */
  activeItems: z.int().min(0),
  updatedAt: dateTimeSchema,
});
export type AdminGame = z.infer<typeof adminGameSchema>;

export const adminContentItemSchema = z.object({
  id: idSchema,
  data: z.unknown(),
  sortOrder: z.int(),
  updatedAt: dateTimeSchema,
});
export type AdminContentItem = z.infer<typeof adminContentItemSchema>;

export const adminGameDetailSchema = adminGameSchema.extend({
  items: z.array(adminContentItemSchema),
});
export type AdminGameDetail = z.infer<typeof adminGameDetailSchema>;

/** Criar jogo (só admin). Nasce oculto: aparece nos tablets quando alguém ativar. */
export const createGameRequestSchema = z.object({
  typeId: z.string().min(1),
  title: gameTitleSchema,
  description: gameDescriptionSchema.default(""),
  audience: gameAudienceSchema.default("todos"),
});
export type CreateGameRequest = z.input<typeof createGameRequestSchema>;

/** Só os campos enviados mudam. `status` e `sortOrder` só o admin muda. */
export const updateGameRequestSchema = z
  .object({
    title: gameTitleSchema.optional(),
    description: gameDescriptionSchema.optional(),
    audience: gameAudienceSchema.optional(),
    coverAssetId: idSchema.nullable().optional(),
    status: gameStatusSchema.optional(),
    sortOrder: z.int().min(0).max(10_000).optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), "Nada para alterar.");
export type UpdateGameRequest = z.infer<typeof updateGameRequestSchema>;

/** Criar ou trocar um item de conteúdo. `data` é validado pelo schema do tipo do jogo. */
export const contentItemRequestSchema = z.object({ data: z.unknown() });

// ───────────── Moderação do ranking (ADR 0010) ─────────────

export const adminScoreSchema = z.object({
  id: idSchema,
  nickname: z.string(),
  points: z.int(),
  playedAt: dateTimeSchema,
  /** Nome do tablet que gravou (nome do aparelho no painel, não de pessoa). */
  deviceName: z.string(),
  hiddenAt: dateTimeSchema.nullable(),
  /** Usuário do painel que ocultou. */
  hiddenBy: z.string().nullable(),
});
export type AdminScore = z.infer<typeof adminScoreSchema>;

export const adminScoresQuerySchema = z.object({
  /** `false`: ranking como os tablets veem; `true`: só as ocultadas. */
  hidden: z.enum(["true", "false"]).default("false"),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
