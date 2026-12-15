import {
  syncBatchResponseSchema,
  syncContentQuerySchema,
  syncContentResponseSchema,
  syncEventsRequestSchema,
  syncScoresRequestSchema,
  type SyncBatchResponse,
} from "@hub/shared";
import type { FastifyBaseLogger } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { currentDevice, requireDevice } from "../plugins/device-auth";
import { RATE_LIMITS } from "../plugins/rate-limit";
import { contentSince, receiveEvents, receiveScores } from "../services/sync";

/** Rejeições que indicam problema a investigar (não só dado ruim do jogador). */
function logSuspicious(
  log: FastifyBaseLogger,
  kind: string,
  deviceId: string,
  res: SyncBatchResponse,
) {
  const conflicts = res.rejected.filter((r) => r.reason === "id_conflitante").length;
  const failures = res.rejected.filter((r) => r.reason === "erro_gravacao").length;
  if (conflicts > 0) log.warn({ deviceId, kind, conflicts }, "UUID já usado por outro tablet");
  if (failures > 0) log.error({ deviceId, kind, failures }, "itens recusados pelo banco");
  return res;
}

/** Rotas de sincronização do tablet. Todas exigem token de aparelho. */
export const syncRoutes: FastifyPluginAsyncZod = async (app) => {
  const tablet = { config: { rateLimit: RATE_LIMITS.tablet }, preHandler: requireDevice };

  app.post(
    "/sync/scores",
    {
      ...tablet,
      schema: { body: syncScoresRequestSchema, response: { 200: syncBatchResponseSchema } },
    },
    async (request) => {
      const { id } = currentDevice(request);
      return logSuspicious(
        request.log,
        "scores",
        id,
        await receiveScores(app.db, id, request.body.scores),
      );
    },
  );

  app.post(
    "/sync/events",
    {
      ...tablet,
      schema: { body: syncEventsRequestSchema, response: { 200: syncBatchResponseSchema } },
    },
    async (request) => {
      const { id } = currentDevice(request);
      return logSuspicious(
        request.log,
        "events",
        id,
        await receiveEvents(app.db, id, request.body.events),
      );
    },
  );

  app.get(
    "/sync/content",
    {
      ...tablet,
      schema: { querystring: syncContentQuerySchema, response: { 200: syncContentResponseSchema } },
    },
    async (request) => contentSince(app.db, currentDevice(request).id, request.query.since),
  );
};
