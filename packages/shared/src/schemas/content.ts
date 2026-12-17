import { z } from "zod";

import {
  dateTimeSchema,
  gameAudienceSchema,
  gameStatusSchema,
  idSchema,
  sha256Schema,
} from "./common";

/** `GET /sync/content?since=<versão>`: 0 pede tudo. */
export const syncContentQuerySchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
});
export type SyncContentQuery = z.infer<typeof syncContentQuerySchema>;

/** Um jogo como o tablet recebe. `config` é validado pelo schema do tipo do jogo. */
export const syncGameSchema = z.object({
  id: idSchema,
  slug: z.string(),
  typeId: z.string(),
  title: z.string(),
  description: z.string(),
  coverSha256: sha256Schema.nullable(),
  /**
   * Estado que este APK não conhece (criado numa versão futura) vira `hidden`: some do hub
   * em vez de travar a sincronização inteira do tablet.
   */
  status: gameStatusSchema.catch("hidden"),
  /**
   * Opcional para aceitar API antiga; público desconhecido (versão futura) vira `todos`,
   * pelo mesmo motivo do `status`.
   */
  audience: gameAudienceSchema.optional().catch("todos"),
  sortOrder: z.int(),
  config: z.unknown(),
  version: z.int().min(0),
  updatedAt: dateTimeSchema,
});
export type SyncGame = z.infer<typeof syncGameSchema>;

/** Um item de conteúdo (ex.: uma pergunta). `archived` diz ao tablet para removê-lo. */
export const syncContentItemSchema = z.object({
  id: idSchema,
  gameId: idSchema,
  data: z.unknown(),
  sortOrder: z.int(),
  archived: z.boolean(),
  version: z.int().min(0),
});
export type SyncContentItem = z.infer<typeof syncContentItemSchema>;

export const syncAssetSchema = z.object({
  sha256: sha256Schema,
  mime: z.string(),
  size: z.int().min(0),
});
export type SyncAsset = z.infer<typeof syncAssetSchema>;

/** Estado de moderação de uma pontuação feita pelo tablet que recebe a resposta. */
export const syncModerationSchema = z.object({ scoreId: idSchema, hidden: z.boolean() });
export type SyncModeration = z.infer<typeof syncModerationSchema>;

/**
 * Tudo o que mudou depois de `since`. O tablet guarda `version` e manda de volta na
 * próxima sincronização. Jogos ocultos ou arquivados vêm com o estado, para sumirem do hub.
 */
export const syncContentResponseSchema = z.object({
  version: z.int().min(0),
  /**
   * `true` quando o tablet pediu uma versão MAIOR que a do servidor (banco restaurado de
   * backup, ou tablet vindo de outro ambiente). A resposta traz tudo: o tablet deve
   * substituir o conteúdo local inteiro, não mesclar.
   */
  reset: z.boolean(),
  games: z.array(syncGameSchema),
  content: z.array(syncContentItemSchema),
  assets: z.array(syncAssetSchema),
  /**
   * Pontuações DESTE tablet ocultadas ou reexibidas no painel depois de `since` (ADR 0010).
   * Opcional: API antiga não manda e o tablet entende como lista vazia.
   */
  moderation: z.array(syncModerationSchema).default([]),
});
export type SyncContentResponse = z.infer<typeof syncContentResponseSchema>;
