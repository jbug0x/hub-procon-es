import type { UserRole } from "@hub/shared";

export interface MenuItem {
  to: string;
  label: string;
  /** Perfis que veem o item (tabela "Perfis do painel" em docs/arquitetura.md). */
  roles: readonly UserRole[];
}

const ALL: readonly UserRole[] = ["admin", "editor", "viewer"];

export const MENU: readonly MenuItem[] = [
  { to: "/", label: "Início", roles: ALL },
  { to: "/jogos", label: "Jogos", roles: ALL },
  { to: "/ranking", label: "Ranking", roles: ALL },
  { to: "/estatisticas", label: "Estatísticas", roles: ALL },
  { to: "/tablets", label: "Tablets", roles: ["admin"] },
  { to: "/usuarios", label: "Usuários", roles: ["admin"] },
  { to: "/auditoria", label: "Auditoria", roles: ["admin"] },
  { to: "/servidor", label: "Servidor", roles: ["admin"] },
];

/** O menu só esconde; quem garante a permissão é a API (.claude/rules/api.md). */
export function menuFor(role: UserRole) {
  return MENU.filter((m) => m.roles.includes(role));
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  editor: "Editor",
  viewer: "Observador",
};
