import type { ApiError } from "@hub/shared";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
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
import { serializeError } from "./log";
import { panelRoutes } from "./plugins/panel";
import { rateLimitOptions } from "./plugins/rate-limit";
import { adminAssetRoutes } from "./routes/admin/assets";
import { adminAuditRoutes } from "./routes/admin/audit";
import { adminDeviceRoutes } from "./routes/admin/devices";
import { adminGameRoutes } from "./routes/admin/games";
import { adminScoreRoutes } from "./routes/admin/scores";
import { adminServerRoutes } from "./routes/admin/server";
import { adminStatsRoutes } from "./routes/admin/stats";
import { adminUserRoutes } from "./routes/admin/users";
import { assetRoutes } from "./routes/assets";
import { authRoutes } from "./routes/auth";
import { deviceRoutes } from "./routes/devices";
import { healthRoutes } from "./routes/health";
import { rankingRoutes } from "./routes/ranking";
import { syncRoutes } from "./routes/sync";

export interface AppDeps {
  /** Só para testes: para onde vão os logs (padrão: saída do processo). */
  logStream?: { write(line: string): void };
  config: Pick<Config, "LOG_LEVEL" | "NODE_ENV" | "ASSETS_DIR" | "COOKIE_SECURE"> &
    Partial<Pick<Config, "ADMIN_DIR" | "SERVER_STATUS_FILE">>;
  db: Database;
}

/**
 * Logs nunca registram tokens, senhas, cookies nem corpo de requisição
 * (.claude/rules/api.md). O pino padrão do Fastify não loga corpo; os cabeçalhos
 * sensíveis são mascarados aqui.
 */
const REDACT = ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'];

export function buildApp({ config, db, logStream }: AppDeps) {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      redact: { paths: REDACT, censor: "[oculto]" },
      serializers: { err: serializeError },
      ...(logStream ? { stream: logStream } : {}),
    },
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

  // Respostas do painel e da sessão (usuários, auditoria, ranking…) não ficam no cache do
  // navegador de um computador compartilhado. Quem já define cache (imagens) mantém o seu.
  app.addHook("onSend", async (request, reply) => {
    const path = request.url.split("?")[0] ?? "";
    if (
      (path.startsWith("/admin/") || path.startsWith("/auth/")) &&
      !reply.hasHeader("cache-control")
    )
      reply.header("cache-control", "no-store");
  });

  app.register(rateLimit, rateLimitOptions);
  app.register(cookie);
  app.register(multipart);
  app.register(healthRoutes);
  app.register(deviceRoutes);
  app.register(syncRoutes);
  app.register(rankingRoutes);
  app.register(assetRoutes(config.ASSETS_DIR));

  // Painel (sessão por cookie; nunca token de tablet).
  app.register(authRoutes(config.COOKIE_SECURE));
  app.register(adminUserRoutes);
  app.register(adminDeviceRoutes);
  app.register(adminAuditRoutes);
  app.register(adminGameRoutes);
  app.register(adminScoreRoutes);
  app.register(adminStatsRoutes);
  app.register(adminServerRoutes(config.SERVER_STATUS_FILE));
  app.register(adminAssetRoutes(config.ASSETS_DIR));
  app.register(panelRoutes(config.ADMIN_DIR));
  return app;
}

export type App = ReturnType<typeof buildApp>;

declare module "fastify" {
  interface FastifyInstance {
    db: Database;
  }
}
