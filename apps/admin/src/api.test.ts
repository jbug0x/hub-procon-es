import { describe, expect, it } from "vitest";
import { z } from "zod";

import { api } from "./api";

const reply = (status: number, body: unknown) => async () =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("api do painel", () => {
  const schema = z.object({ status: z.literal("ok") });

  it("valida a resposta com o schema", async () => {
    expect(await api("/health", schema, {}, reply(200, { status: "ok" }))).toEqual({
      ok: true,
      data: { status: "ok" },
    });
    expect(await api("/health", schema, {}, reply(200, { status: "x" }))).toMatchObject({
      ok: false,
      error: "resposta_invalida",
    });
  });

  it("erro da API mantém código e mensagem", async () => {
    const r = await api("/x", schema, {}, reply(403, { error: "sem_permissao", message: "Não" }));
    expect(r).toEqual({ ok: false, status: 403, error: "sem_permissao", message: "Não" });
  });

  it("sem rede vira status 0", async () => {
    const r = await api("/x", schema, {}, async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(r).toMatchObject({ ok: false, status: 0, error: "sem_rede" });
  });

  it("manda JSON no corpo", async () => {
    let seen: RequestInit | undefined;
    await api("/x", schema, { method: "POST", body: { a: 1 } }, async (_u, init) => {
      seen = init;
      return new Response("{}", { status: 200 });
    });
    expect(seen?.method).toBe("POST");
    expect(seen?.body).toBe('{"a":1}');
    expect(new Headers(seen?.headers).get("content-type")).toBe("application/json");
  });
});
