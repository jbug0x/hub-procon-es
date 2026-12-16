import { type RankingEntry, rankingResponseSchema } from "@hub/shared";

import type { ApiClient } from "../api/client";

/**
 * Aba "Geral": a única tela que depende de rede. Consulta ao vivo, sem guardar nada,
 * e nunca lança erro: fora da rede do Procon vira `offline` e a tela explica.
 */
export type GlobalRanking =
  | { kind: "ok"; entries: RankingEntry[] }
  /** Sem resposta da API: fora da rede do Procon ou API desligada. */
  | { kind: "offline" }
  /** O jogo ainda não chegou à API (ou foi ocultado). */
  | { kind: "not_found" }
  /** Tablet desativado, limite de pedidos ou resposta fora do contrato. */
  | { kind: "error" };

export async function fetchGlobalRanking(
  api: ApiClient | null,
  gameId: string,
): Promise<GlobalRanking> {
  if (!api) return { kind: "error" };
  const res = await api.get(`/ranking/${encodeURIComponent(gameId)}`, rankingResponseSchema);
  if (res.ok) return { kind: "ok", entries: res.data.entries };
  if (res.kind === "offline") return { kind: "offline" };
  if (res.kind === "http" && res.status === 404) return { kind: "not_found" };
  return { kind: "error" };
}
