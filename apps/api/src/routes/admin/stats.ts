import { adminStatsQuerySchema, adminStatsSchema } from "@hub/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { ANY_ROLE, requireUser } from "../../plugins/user-auth";
import { statsFor } from "../../services/stats";

/** Estatísticas de uso (fase 4, etapa 5): todos os perfis veem. */
export const adminStatsRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/admin/stats",
    {
      preHandler: requireUser(...ANY_ROLE),
      schema: { querystring: adminStatsQuerySchema, response: { 200: adminStatsSchema } },
    },
    async (request) => statsFor(app.db, request.query),
  );
};
