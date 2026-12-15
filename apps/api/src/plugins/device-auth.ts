import type { FastifyRequest } from "fastify";

import { HttpError } from "../errors";
import { type AuthenticatedDevice, findDeviceByToken } from "../services/devices";

declare module "fastify" {
  interface FastifyRequest {
    /** Preenchido por `requireDevice` nas rotas do tablet. */
    device?: AuthenticatedDevice;
  }
}

/** Lê `Authorization: Bearer <token>`. */
export function bearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 && token.length <= 200 ? token : null;
}

/**
 * preHandler das rotas do tablet: exige token de aparelho válido e ativo.
 * Nunca aceita sessão do painel aqui (.claude/rules/api.md).
 */
export async function requireDevice(request: FastifyRequest): Promise<void> {
  const token = bearerToken(request);
  if (!token) throw new HttpError(401, "token_ausente", "Falta o token do tablet.");
  request.device = await findDeviceByToken(request.server.db, token);
}

/** Para usar depois de `requireDevice`: devolve o tablet já autenticado. */
export function currentDevice(request: FastifyRequest): AuthenticatedDevice {
  if (!request.device) throw new Error("requireDevice não foi aplicado nesta rota.");
  return request.device;
}
