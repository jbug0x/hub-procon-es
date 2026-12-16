/** Tamanho máximo do apelido do ranking. */
export const NICKNAME_MAX_LENGTH = 5;

/** Perfis do painel (ver tabela de permissões em docs/arquitetura.md). */
export const USER_ROLES = ["admin", "editor", "viewer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Estados de um jogo. Nada é apagado: `archived` é o "excluir". */
export const GAME_STATUSES = ["active", "blocked", "hidden", "archived"] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

/** Estados que o tablet recebe na sincronização (os outros não aparecem no hub). */
export const GAME_STATUSES_VISIBLE_ON_TABLET = [
  "active",
  "blocked",
] as const satisfies readonly GameStatus[];

/**
 * Público de um jogo: etiqueta no cartão do hub. Valores fixos para cada um ter sua cor
 * (ver docs/design/identidade-visual.md). `todos` é o padrão.
 */
export const GAME_AUDIENCES = ["todos", "criancas", "idosos", "adultos"] as const;
export type GameAudience = (typeof GAME_AUDIENCES)[number];

/** Texto da etiqueta de público (o hub mostra em caixa alta). */
export const GAME_AUDIENCE_LABELS = {
  todos: "Todos",
  criancas: "Crianças",
  idosos: "Idosos",
  adultos: "Adultos",
} as const satisfies Record<GameAudience, string>;

/** Tipos de evento de uso enviados pelo tablet. */
export const PLAY_EVENT_KINDS = ["started", "finished"] as const;
export type PlayEventKind = (typeof PLAY_EVENT_KINDS)[number];

/** Máximo de itens por lote de sincronização (pontuações ou eventos). */
export const SYNC_BATCH_MAX = 200;

/** Maior pontuação aceita numa partida (proteção contra valores absurdos). */
export const SCORE_POINTS_MAX = 100_000;

/** Quantidade de posições devolvidas pelo ranking geral. */
export const RANKING_SIZE_DEFAULT = 50;
export const RANKING_SIZE_MAX = 100;
