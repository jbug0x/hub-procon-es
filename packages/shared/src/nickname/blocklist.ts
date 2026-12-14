// Lista de bloqueio de apelidos — ARQUIVO DE DADOS, separado do código do filtro.
// ⚠️ PROVISÓRIA: montada como ponto de partida, precisa ser revisada pelo Procon-ES.
//
// Regras para editar:
// - Só letras A–Z, sem acento (o filtro normaliza antes de comparar).
// - Apelidos têm até 5 letras: termos maiores só pegam se couberem; use o radical
//   (ex.: "CARAL" pega "CARALHO" cortado).
// - Toda mudança aqui precisa de teste em filter.test.ts.

/**
 * Bloqueados em QUALQUER posição do apelido ("XPUTA" é bloqueado).
 * Só termos que dificilmente aparecem dentro de palavras inocentes.
 */
export const BLOCKED_ANYWHERE: readonly string[] = [
  // palavrões
  "PUTA",
  "PUTO",
  "MERDA",
  "BOSTA",
  "PORRA",
  "CARAL",
  "CACET",
  "FODA",
  "FODE",
  "FODI",
  "FODO",
  "FUDE",
  "FUDI",
  "FUDID",
  "FDP",
  "PQP",
  "VSF",
  "TNC",
  "KCT",
  "ARROM",
  "BABAC",
  "OTARI",
  "CORNO",
  "CORNA",
  "VIADO",
  "VIADA",
  // sexual / anatomia
  "BUCET",
  "XOXOT",
  "XOTA",
  "XEREC",
  "PIROC",
  "PIKA",
  "PINTO",
  "BUNDA",
  "PENIS",
  "VAGIN",
  "SEXO",
  "TESAO",
  "TEZAO",
  "BROXA",
  "GOZAR",
  "PUNHE",
  "PORN",
  "TETAS",
  // ódio
  "NAZI",
  "HITLE",
  // inglês comum
  "FUCK",
  "SHIT",
  "BITCH",
  "DICK",
  "PUSSY",
  "SLUT",
  "WHORE",
  "NIGG",
];

/**
 * Bloqueados só quando o apelido INTEIRO é o termo. São curtos e aparecem dentro de
 * palavras inocentes (CU em "CURSO", PAU em "PAULO", ROLA em "ROLAR").
 */
export const BLOCKED_EXACT: readonly string[] = [
  "CU",
  "CUS",
  "KU",
  "KUS",
  "PAU",
  "PAUS",
  "ROLA",
  "ROLAS",
  "BICHA",
  "ANUS",
  "ANAL",
  "TETA",
  "PICA",
  "PICAS",
  "PIRU",
  "RABO",
  "XANA",
  "CUZAO",
  "CUZA",
  "SEX",
  "SEXY",
  "ASS",
  "COCK",
  "CUM",
];
