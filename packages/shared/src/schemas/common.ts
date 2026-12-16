import { z } from "zod";

import { GAME_AUDIENCES, GAME_STATUSES, PLAY_EVENT_KINDS, USER_ROLES } from "../constants";

/** UUID gerado no tablet ou no servidor. */
export const idSchema = z.uuid();

/** Data e hora em ISO 8601 com fuso (o servidor grava em UTC). */
export const dateTimeSchema = z.iso.datetime({ offset: true });

/** SHA-256 em hexadecimal minúsculo: identifica uma imagem. */
export const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/, "SHA-256 inválido");

export const userRoleSchema = z.enum(USER_ROLES);
export const gameStatusSchema = z.enum(GAME_STATUSES);
export const gameAudienceSchema = z.enum(GAME_AUDIENCES);
export const playEventKindSchema = z.enum(PLAY_EVENT_KINDS);

/** Resposta de erro padrão da API. */
export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** `GET /health`: o tablet usa para saber se está na rede do Procon. */
export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  time: dateTimeSchema,
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
