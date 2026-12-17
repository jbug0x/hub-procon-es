/** Tipo de jogo "quiz" (ADR 0006). Cada quiz do painel é uma instância deste tipo. */
export const manifest = {
  id: "quiz",
  name: "Quiz",
  /** Nome genérico do ícone; o hub usa a capa de cada jogo. */
  icon: "quiz",
  /** Versão do formato do conteúdo (ver regras em .claude/rules/jogos.md). */
  schemaVersion: 1,
} as const;
