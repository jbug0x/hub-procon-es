import { palette } from "./palette";

/**
 * Papéis de cor (tokens semânticos). Telas usam estes nomes, não a paleta crua.
 * Nome no documento entre parênteses.
 */
export const colors = {
  /** (primaria) Cabeçalho, faixa, botão principal, pódio. */
  primary: palette.blue[700],
  /** (primaria-hover) Pressionado / faixa do hub. */
  primaryPressed: palette.blue[800],
  /** (primaria-suave) Fundos de ícone, realces leves. */
  primarySoft: palette.blue[50],
  /** Texto sobre `primary`. */
  onPrimary: palette.white,
  /** (acento) Ranking, recordes, botão de destaque. */
  accent: palette.gold[400],
  /** Texto sobre `accent` (branco não tem contraste suficiente). */
  onAccent: palette.blue[900],
  /** (apoio) Botões secundários de informação. */
  support: palette.teal[500],
  /** Rodapé e fundo de texto em petróleo (contraste AA com branco). */
  supportStrong: palette.teal[600],
  onSupport: palette.white,
  /** (detalhe) Só decorativo: traço sob título de seção. Nunca fundo de texto. */
  decoration: palette.pink[500],
  /** (sucesso) Resposta certa, sincronizado. */
  success: palette.success[600],
  successSoft: palette.success[50],
  onSuccess: palette.white,
  /** (erro) Resposta errada, apelido recusado. */
  error: palette.error[600],
  errorSoft: palette.error[50],
  onError: palette.white,
  /** (texto) Corpo. */
  text: palette.neutral[800],
  /** (texto-titulo) Títulos de seção. */
  textTitle: palette.neutral[700],
  /** (texto-suave) Descrições. */
  textMuted: palette.neutral[600],
  /** (fundo) Fundo das telas. */
  background: palette.neutral[50],
  /** (card) Cards. */
  card: palette.white,
  /** (borda) Divisórias. */
  border: palette.neutral[200],
  /** Medalhas do ranking. */
  medalGold: palette.gold[300],
  medalSilver: palette.neutral[200],
  medalBronze: "#d9a77c",
  /** (bloqueado-fundo) Cartão de jogo bloqueado. */
  blockedBackground: palette.neutral[100],
  /** (bloqueado-borda) Borda tracejada do cartão bloqueado. */
  blockedBorder: palette.neutral[300],
  /** (bloqueado-selo) Selo "Bloqueado"; texto branco. */
  blockedBadge: palette.neutral[700],
  /** (sobreposição) Fundo escurecido atrás de janelas (PIN da equipe): azul-900 a 60%. */
  overlay: "rgba(0, 31, 64, 0.6)",
} as const;

/**
 * Etiqueta de público no cartão do jogo: fundo claro (50) e texto escuro (700) da escala.
 * Chaves iguais a `GAME_AUDIENCES` de `@hub/shared`.
 */
export const audienceColors = {
  todos: { background: palette.blue[50], text: palette.blue[700] },
  criancas: { background: palette.gold[50], text: palette.gold[700] },
  idosos: { background: palette.teal[50], text: palette.teal[700] },
  adultos: { background: palette.blue[50], text: palette.blue[700] },
} as const;

export type ColorToken = keyof typeof colors;
