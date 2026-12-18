/** Textos da auditoria para quem não é técnico (a presidência usa o painel). */

const ACTIONS: Record<string, string> = {
  criar_jogo: "Criou um jogo",
  alterar_jogo: "Alterou um jogo",
  mudar_estado_jogo: "Mudou o estado de um jogo",
  criar_conteudo: "Criou uma pergunta",
  alterar_conteudo: "Alterou uma pergunta",
  arquivar_conteudo: "Arquivou uma pergunta",
  enviar_imagem: "Enviou uma imagem",
  ocultar_pontuacao: "Ocultou uma pontuação do ranking",
  reexibir_pontuacao: "Reexibiu uma pontuação no ranking",
  gerar_codigo_tablet: "Gerou um código de registro de tablet",
  gerar_codigo_tablet_pelo_terminal: "Gerou um código de tablet pelo terminal",
  alterar_tablet: "Alterou um tablet",
  criar_usuario: "Criou um usuário",
  alterar_usuario: "Alterou um usuário",
  alterar_usuario_e_senha: "Redefiniu a senha de um usuário",
  trocar_propria_senha: "Trocou a própria senha",
  criar_admin_pelo_terminal: "Criou um administrador pelo terminal",
  redefinir_senha_pelo_terminal: "Redefiniu uma senha pelo terminal",
  criar_jogo_exemplo_pelo_terminal: "Criou um jogo de exemplo pelo terminal",
  atualizar_jogo_exemplo_pelo_terminal: "Atualizou um jogo de exemplo pelo terminal",
  cadastrar_perguntas_exemplo_pelo_terminal: "Cadastrou perguntas de exemplo pelo terminal",
};

/** Ação conhecida → frase; desconhecida → o próprio nome, sem sublinhados. */
export function actionText(action: string): string {
  return ACTIONS[action] ?? action.replace(/_/g, " ");
}

const FIELDS: Record<string, string> = {
  title: "Título",
  description: "Descrição",
  status: "Estado",
  sortOrder: "Ordem",
  audience: "Público",
  coverSha256: "Capa",
  name: "Nome",
  deviceName: "Nome do tablet",
  active: "Ativo",
  role: "Perfil",
  username: "Usuário",
  hidden: "Oculta",
  nickname: "Apelido",
  points: "Pontos",
  data: "Conteúdo",
  typeId: "Tipo",
  activeItems: "Perguntas ativas",
  perguntasAtivas: "Perguntas ativas",
  archived: "Arquivada",
  expiresAt: "Vale até",
};

export const fieldText = (key: string) => FIELDS[key] ?? key;

const VALUES: Record<string, string> = {
  active: "Ativo",
  hidden: "Oculto",
  blocked: "Bloqueado",
  archived: "Arquivado",
  admin: "Administrador",
  editor: "Editor",
  viewer: "Observador",
  todos: "Todos",
  criancas: "Crianças",
  idosos: "Idosos",
};

const ISO = /^\d{4}-\d{2}-\d{2}T/;

/** Valor de um campo em texto curto. */
export function valueText(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (typeof v === "string") {
    if (ISO.test(v))
      return new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    return VALUES[v] ?? v;
  }
  if (typeof v === "number") return v.toLocaleString("pt-BR");
  return JSON.stringify(v);
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Campos ignorados na comparação: técnicos e que mudam a cada gravação. */
const SKIP = new Set([
  "id",
  "version",
  "updatedAt",
  "createdAt",
  "registeredAt",
  "slug",
  "coverAssetId",
]);

export interface FieldChange {
  key: string;
  before: unknown;
  after: unknown;
}

/** Só o que mudou entre antes e depois (ou tudo o que foi criado, se não há "antes"). */
export function changes(before: unknown, after: unknown): FieldChange[] {
  const b = isRecord(before) ? before : {};
  const a = isRecord(after) ? after : {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !SKIP.has(k));
  return keys
    .filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => ({ key: k, before: b[k], after: a[k] }));
}

/** Nome legível do item afetado, quando o registro tem um. */
export function subject(before: unknown, after: unknown): string | null {
  for (const v of [after, before]) {
    if (!isRecord(v)) continue;
    for (const k of ["title", "name", "deviceName", "username", "nickname"]) {
      const s = v[k];
      if (typeof s === "string" && s) return s;
    }
    if (isRecord(v.data) && typeof v.data.question === "string") return v.data.question;
  }
  return null;
}
