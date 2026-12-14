import { z } from "zod";

import { RANKING_SIZE_DEFAULT, RANKING_SIZE_MAX } from "../constants";
import { dateTimeSchema, idSchema } from "./common";

export const rankingParamsSchema = z.object({ gameId: idSchema });

export const rankingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(RANKING_SIZE_MAX).default(RANKING_SIZE_DEFAULT),
});

export const rankingEntrySchema = z.object({
  position: z.int().min(1),
  nickname: z.string(),
  points: z.int().min(0),
  playedAt: dateTimeSchema,
});
export type RankingEntry = z.infer<typeof rankingEntrySchema>;

export const rankingResponseSchema = z.object({
  gameId: idSchema,
  entries: z.array(rankingEntrySchema),
});
export type RankingResponse = z.infer<typeof rankingResponseSchema>;
