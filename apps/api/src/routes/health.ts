import { apiErrorSchema, healthResponseSchema } from "@hub/shared";
import { sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

/**
 * `GET /health`: o tablet chama para saber se está na rede do Procon.
 * Só responde 200 se o banco também responder (sem banco não adianta sincronizar).
 * Público e sem dados: não precisa de token.
 */
export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/health",
    { schema: { response: { 200: healthResponseSchema, 503: apiErrorSchema } } },
    async (request, reply) => {
      try {
        await app.db.execute(sql`select 1`);
      } catch (err) {
        request.log.error({ err }, "banco indisponível no /health");
        return reply
          .status(503)
          .send({ error: "banco_indisponivel", message: "Banco de dados indisponível." });
      }
      return { status: "ok" as const, time: new Date().toISOString() };
    },
  );
};
