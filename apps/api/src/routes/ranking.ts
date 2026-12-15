import { rankingParamsSchema, rankingQuerySchema, rankingResponseSchema } from "@hub/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { requireDevice } from "../plugins/device-auth";
import { RATE_LIMITS } from "../plugins/rate-limit";
import { gameRanking } from "../services/ranking";

/** Aba "Geral" do ranking no tablet: consultada ao vivo, só funciona na rede do Procon. */
export const rankingRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/ranking/:gameId",
    {
      config: { rateLimit: RATE_LIMITS.tablet },
      preHandler: requireDevice,
      schema: {
        params: rankingParamsSchema,
        querystring: rankingQuerySchema,
        response: { 200: rankingResponseSchema },
      },
    },
    async (request) => gameRanking(app.db, request.params.gameId, request.query.limit),
  );
};
