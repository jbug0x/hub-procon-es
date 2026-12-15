import type { SessionUser, UserRole } from "@hub/shared";
import type { FastifyReply, FastifyRequest } from "fastify";

import { HttpError } from "../errors";
import { findSessionUser } from "../services/sessions";

export const SESSION_COOKIE = "hub_sessao";

declare module "fastify" {
  interface FastifyRequest {
    /** Preenchido por `requireUser` nas rotas do painel. */
    user?: SessionUser;
  }
}

export function sessionToken(request: FastifyRequest): string | null {
  const token = request.cookies[SESSION_COOKIE];
  return token && token.length <= 200 ? token : null;
}

/**
 * preHandler das rotas do painel: exige sessão válida e um dos perfis dados.
 * Só aceita o cookie de sessão; token de tablet não vale aqui (.claude/rules/api.md).
 * Permissões são decididas AQUI, no servidor, conforme a tabela de docs/arquitetura.md.
 */
export function requireUser(...roles: UserRole[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const token = sessionToken(request);
    const user = token ? await findSessionUser(request.server.db, token) : null;
    if (!user) {
      if (token) reply.clearCookie(SESSION_COOKIE, { path: "/" });
      throw new HttpError(401, "nao_autenticado", "Entre com seu usuário e senha.");
    }
    if (roles.length > 0 && !roles.includes(user.role)) {
      throw new HttpError(403, "sem_permissao", "Seu perfil não pode fazer isso.");
    }
    request.user = user;
  };
}

/** Todos os perfis (ver estatísticas, ranking e jogos). */
export const ANY_ROLE: UserRole[] = ["admin", "editor", "viewer"];

export function currentUser(request: FastifyRequest): SessionUser {
  if (!request.user) throw new Error("requireUser não foi aplicado nesta rota.");
  return request.user;
}
