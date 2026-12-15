import type { ApiError } from "@hub/shared";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyError } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";

import type { Config } from "./config";
import type { Database } from "./db/client";
import { HttpError } from "./errors";
import { rateLimitOptions } from "./plugins/rate-limit";
import { assetRoutes } from "./routes/assets";
import { deviceRoutes } from "./routes/devices";
import { healthRoutes } from "./routes/health";
import { rankingRoutes } from "./routes/ranking";
import { syncRoutes } from "./routes/sync";

export interface AppDeps {
  config: Pick<Config, "LOG_LEVEL" | "NODE_ENV" | "ASSETS_DIR">;
  db: Database;
}

/**
 * Logs nunca registram tokens, senhas, cookies nem corpo de requisição
 * (.claude/rules/api.md). O pino padrão do Fastify não loga corpo; os cabeçalhos
 * sensíveis são mascarados aqui.
 */
const REDACT = ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'];

export function buildApp({ config, db }: AppDeps) {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL, redact: { paths: REDACT, censor: "[oculto]" } },
    // Lotes de sincronização são pequenos; imagens terão limite próprio na rota de upload.
    bodyLimit: 1024 * 1024,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorate("db", db);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply.status(400).send({
        error: "dados_invalidos",
        message: "Dados inválidos na requisição.",
      } satisfies ApiError);
    }
    if (error instanceof HttpError) {
      return reply
        .status(error.statusCode)
        .send({ error: error.code, message: error.message } satisfies ApiError);
    }
    const status = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
    if (status >= 500) request.log.error({ err: error }, "erro interno");
    // Erro interno não vaza detalhes para quem chamou.
    const message = status >= 500 ? "Erro interno no servidor." : error.message;
    return reply.status(status).send({
      error: status >= 500 ? "erro_interno" : "requisicao_invalida",
      message,
    } satisfies ApiError);
  });

  app.setNotFoundHandler((_request, reply) =>
    reply
      .status(404)
      .send({ error: "nao_encontrado", message: "Rota não encontrada." } satisfies ApiError),
  );

  app.register(rateLimit, rateLimitOptions);
  app.register(healthRoutes);
  app.register(deviceRoutes);
  app.register(syncRoutes);
  app.register(rankingRoutes);
  app.register(assetRoutes(config.ASSETS_DIR));
  return app;
}

export type App = ReturnType<typeof buildApp>;

declare module "fastify" {
  interface FastifyInstance {
    db: Database;
  }
}
