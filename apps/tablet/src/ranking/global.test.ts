import { describe, expect, it } from "vitest";

import { createApiClient } from "../api/client";
import { fetchGlobalRanking } from "./global";

const GAME = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

function apiReturning(status: number, body: unknown, seen: string[] = []) {
  return createApiClient({
    baseUrl: "http://api.local",
    token: "tk",
    fetch: (url, init) => {
      seen.push(`${init?.method} ${url} ${new Headers(init?.headers).get("authorization")}`);
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    },
  });
}

describe("ranking geral", () => {
  it("pede o jogo com o token do tablet e devolve as entradas", async () => {
    const seen: string[] = [];
    const entries = [
      { position: 1, nickname: "LUANA", points: 27, playedAt: "2026-12-16T10:00:00.000Z" },
    ];
    const api = apiReturning(200, { gameId: GAME, entries }, seen);
    expect(await fetchGlobalRanking(api, GAME)).toEqual({ kind: "ok", entries });
    expect(seen).toEqual([`GET http://api.local/ranking/${GAME} Bearer tk`]);
  });

  it("sem rede vira offline, sem lançar erro", async () => {
    const api = createApiClient({
      baseUrl: "http://api.local",
      fetch: () => Promise.reject(new TypeError("Network request failed")),
    });
    expect(await fetchGlobalRanking(api, GAME)).toEqual({ kind: "offline" });
  });

  it("jogo que a API não conhece vira not_found; outros erros, error", async () => {
    const notFound = { error: "jogo_nao_encontrado", message: "Jogo não encontrado." };
    expect(await fetchGlobalRanking(apiReturning(404, notFound), GAME)).toEqual({
      kind: "not_found",
    });
    const off = { error: "tablet_desativado", message: "x" };
    expect(await fetchGlobalRanking(apiReturning(403, off), GAME)).toEqual({ kind: "error" });
    expect(await fetchGlobalRanking(apiReturning(200, { nada: 1 }), GAME)).toEqual({
      kind: "error",
    });
    expect(await fetchGlobalRanking(null, GAME)).toEqual({ kind: "error" });
  });
});
