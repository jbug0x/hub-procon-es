import { healthResponseSchema } from "@hub/shared";
import { describe, expect, it } from "vitest";

import { fakeFetch, offlineFetch } from "../test/fakes";
import { createApiClient, normalizeApiUrl } from "./client";

describe("normalizeApiUrl", () => {
  it.each([
    ["10.0.0.10:3000", "http://10.0.0.10:3000"],
    [" http://api.procon.local/ ", "http://api.procon.local"],
    ["https://hub.prodest.es.gov.br/api/", "https://hub.prodest.es.gov.br/api"],
  ])("%s → %s", (raw, expected) => expect(normalizeApiUrl(raw)).toBe(expected));

  it.each(["", "ftp://x", "http://user:senha@10.0.0.1", "http://x/?a=1", "javascript:alert(1)"])(
    "recusa %s",
    (raw) => expect(normalizeApiUrl(raw)).toBeNull(),
  );
});

describe("createApiClient", () => {
  const ok = { status: "ok", time: "2026-12-15T12:00:00.000Z" };

  it("valida a resposta e manda o token só no cabeçalho", async () => {
    const f = fakeFetch(200, ok);
    const api = createApiClient({ baseUrl: "http://api", token: "segredo", fetch: f });
    expect(await api.get("/health", healthResponseSchema)).toEqual({
      ok: true,
      status: 200,
      data: ok,
    });
    expect(f.calls[0]?.url).toBe("http://api/health");
    expect((f.calls[0]?.init?.headers as Record<string, string>).authorization).toBe(
      "Bearer segredo",
    );
  });

  it("sem rede vira offline, sem lançar erro", async () => {
    const api = createApiClient({ baseUrl: "http://api", fetch: offlineFetch });
    expect(await api.get("/health", healthResponseSchema)).toEqual({ ok: false, kind: "offline" });
  });

  it("sem resposta no tempo limite vira offline", async () => {
    const hang = (_: string, init?: RequestInit) =>
      new Promise<Response>((_r, reject) =>
        init?.signal?.addEventListener("abort", () => reject(new Error("abort"))),
      );
    const api = createApiClient({ baseUrl: "http://api", fetch: hang, timeoutMs: 20 });
    expect(await api.get("/health", healthResponseSchema)).toEqual({ ok: false, kind: "offline" });
  });

  it("erro da API traz o código; resposta fora do contrato vira invalid", async () => {
    const err = createApiClient({
      baseUrl: "http://api",
      fetch: fakeFetch(403, { error: "tablet_desativado", message: "x" }),
    });
    expect(await err.get("/health", healthResponseSchema)).toMatchObject({
      ok: false,
      kind: "http",
      status: 403,
      error: "tablet_desativado",
    });
    const odd = createApiClient({
      baseUrl: "http://api",
      fetch: fakeFetch(200, { status: "talvez" }),
    });
    expect(await odd.get("/health", healthResponseSchema)).toEqual({
      ok: false,
      kind: "invalid",
      status: 200,
    });
  });
});
