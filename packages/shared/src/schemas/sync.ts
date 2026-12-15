import { z } from "zod";

import { SCORE_POINTS_MAX, SYNC_BATCH_MAX } from "../constants";
import { dateTimeSchema, idSchema, playEventKindSchema } from "./common";

/**
 * Uma pontuação vinda do tablet. O aparelho é identificado pelo token, nunca pelo corpo.
 * O apelido chega como texto livre e passa pelo filtro na API (`checkNickname`).
 */
export const scoreInputSchema = z.object({
  id: idSchema,
  gameId: idSchema,
  nickname: z.string().max(32),
  points: z.int().min(0).max(SCORE_POINTS_MAX),
  playedAt: dateTimeSchema,
});
export type ScoreInput = z.infer<typeof scoreInputSchema>;

/** Um evento de uso (partida iniciada ou terminada). Nenhum dado de pessoa. */
export const playEventInputSchema = z.object({
  id: idSchema,
  gameId: idSchema,
  kind: playEventKindSchema,
  at: dateTimeSchema,
});
export type PlayEventInput = z.infer<typeof playEventInputSchema>;

/**
 * Corpo dos lotes. Os itens são validados um a um (ver `splitBatch`):
 * um item ruim é rejeitado sozinho e não trava a fila do tablet.
 */
export const syncScoresRequestSchema = z.object({
  scores: z.array(z.unknown()).max(SYNC_BATCH_MAX),
});
export const syncEventsRequestSchema = z.object({
  events: z.array(z.unknown()).max(SYNC_BATCH_MAX),
});

export const SYNC_REJECT_REASONS = [
  "dados_invalidos",
  "apelido_invalido",
  "apelido_bloqueado",
  "jogo_inexistente",
  /** O UUID já existe, gravado por OUTRO tablet: indica bug no gerador de UUID do tablet. */
  "id_conflitante",
  /** O banco recusou este item (restrição nova, por exemplo). Os outros do lote seguem. */
  "erro_gravacao",
] as const;
export const syncRejectReasonSchema = z.enum(SYNC_REJECT_REASONS);
export type SyncRejectReason = z.infer<typeof syncRejectReasonSchema>;

/**
 * Resposta dos lotes. O tablet tira da fila os `accepted` (já gravados, inclusive
 * reenvios) e os `rejected` (nunca serão aceitos). O resto fica para a próxima vez.
 */
export const syncBatchResponseSchema = z.object({
  accepted: z.array(idSchema),
  rejected: z.array(z.object({ id: idSchema, reason: syncRejectReasonSchema })),
});
export type SyncBatchResponse = z.infer<typeof syncBatchResponseSchema>;
