import type { GameAudience, GameStatus } from "@hub/shared";

export const STATUS_LABELS: Record<GameStatus, string> = {
  active: "Ativo",
  blocked: "Bloqueado",
  hidden: "Oculto",
  archived: "Arquivado",
};

/** O que cada estado faz no tablet (tabela "Estados de um jogo" em docs/arquitetura.md). */
export const STATUS_HELP: Record<GameStatus, string> = {
  active: "Aparece no hub e abre.",
  blocked: "Aparece com cadeado e não abre.",
  hidden: "Não aparece nos tablets.",
  archived: "Não aparece e sai da lista principal. Dados e ranking ficam guardados.",
};

export const AUDIENCE_LABELS: Record<GameAudience, string> = {
  todos: "Todos",
  criancas: "Crianças",
  idosos: "Idosos",
  adultos: "Adultos",
};
