import type { RateLimitPluginOptions } from "@fastify/rate-limit";

import { sha256 } from "../auth/tokens";
import { HttpError } from "../errors";
import { bearerToken } from "./device-auth";

/**
 * Limite de requisições (em memória: a API roda numa instância só).
 * Desligado por padrão; cada rota de tablet liga com `config.rateLimit`.
 * A chave é o token (cada tablet tem seu limite) ou, sem token, o IP.
 * Registrar na RAIZ do app, senão o plugin fica preso no próprio escopo.
 */
export const rateLimitOptions: RateLimitPluginOptions = {
  global: false,
  keyGenerator: (request) => {
    const token = bearerToken(request);
    return token ? `tablet:${sha256(token)}` : `ip:${request.ip}`;
  },
  // O objeto devolvido aqui é lançado como erro e cai no setErrorHandler do app.
  errorResponseBuilder: (_request, context) =>
    new HttpError(
      429,
      "muitas_requisicoes",
      `Muitas requisições. Tente de novo em ${Math.ceil(context.ttl / 1000)} s.`,
    ),
};

/** Limites usados nas rotas. */
export const RATE_LIMITS = {
  /** Troca de código: poucas tentativas, para não dar para chutar códigos. */
  register: { max: 10, timeWindow: "1 minute" },
  /** Rotas normais do tablet (sync, ranking). */
  tablet: { max: 120, timeWindow: "1 minute" },
} as const;
