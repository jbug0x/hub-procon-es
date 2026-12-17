import { describe, expect, it } from "vitest";

import { getMeta } from "../db/meta";
import { fakeFetch, memorySecrets, nodePinCrypto, offlineFetch } from "../test/fakes";
import { createTestStore } from "../test/local-db";
import { verifyPin } from "./pin";
import { changeApiUrl, currentRegistration, registerTablet } from "./registration";

const TOKEN = "t".repeat(43);
const okResponse = {
  deviceId: "5b0f1c6e-8f7a-4d1e-9c2b-3a4d5e6f7a8b",
  name: "Tablet 07 - Feira",
  token: TOKEN,
};
const input = { apiUrl: "10.0.0.10:3000", code: "abcd-2345", pin: "4821", pinConfirm: "4821" };

async function setup(fetch: Parameters<typeof registerTablet>[1]["fetch"]) {
  const store = await createTestStore();
  const secrets = memorySecrets();
  return { store, secrets, deps: { store, secrets, fetch, ...nodePinCrypto } };
}

describe("registro do tablet", () => {
  it("troca o código pelo token; token e PIN no cofre, endereço e nome no banco", async () => {
    const f = fakeFetch(201, okResponse);
    const { store, secrets, deps } = await setup(f);
    expect(await currentRegistration(deps)).toBeNull();

    expect(await registerTablet(input, deps)).toEqual({
      ok: true,
      apiUrl: "http://10.0.0.10:3000",
      deviceName: "Tablet 07 - Feira",
    });
    expect(f.calls[0]?.url).toBe("http://10.0.0.10:3000/devices/register");
    expect(JSON.parse(String(f.calls[0]?.init?.body))).toEqual({ code: "ABCD2345" });

    expect(secrets.data.get("hub.deviceToken")).toBe(TOKEN);
    expect(await verifyPin("4821", secrets.data.get("hub.pinHash") ?? "", nodePinCrypto)).toBe(
      true,
    );
    expect(await getMeta(store.db, "apiUrl")).toBe("http://10.0.0.10:3000");
    expect(await currentRegistration(deps)).toEqual({
      apiUrl: "http://10.0.0.10:3000",
      deviceName: "Tablet 07 - Feira",
    });

    // O token nunca vai para o SQLite.
    const dump = JSON.stringify(store.sqlite.prepare("select * from meta").all());
    expect(dump).not.toContain(TOKEN);
  });

  it.each([
    [{ apiUrl: "ftp://x" }, "apiUrl"],
    [{ code: "123" }, "code"],
    [{ pin: "12", pinConfirm: "12" }, "pin"],
    [{ pinConfirm: "9999" }, "pinConfirm"],
  ])("valida antes de chamar a API: %o", async (change, field) => {
    const f = fakeFetch(201, okResponse);
    const { deps } = await setup(f);
    expect(await registerTablet({ ...input, ...change }, deps)).toMatchObject({ ok: false, field });
    expect(f.calls).toHaveLength(0);
  });

  it("API fora do ar: avisa no campo do endereço e não grava nada", async () => {
    const { secrets, deps } = await setup(offlineFetch);
    expect(await registerTablet(input, deps)).toMatchObject({ ok: false, field: "apiUrl" });
    expect(secrets.data.size).toBe(0);
    expect(await currentRegistration(deps)).toBeNull();
  });

  it("código recusado pela API aparece no campo do código", async () => {
    const { deps } = await setup(
      fakeFetch(400, { error: "codigo_invalido", message: "Código inválido" }),
    );
    expect(await registerTablet(input, deps)).toMatchObject({ ok: false, field: "code" });
  });

  it("muitas tentativas: mensagem geral", async () => {
    const { deps } = await setup(fakeFetch(429, { error: "muitas_requisicoes", message: "x" }));
    expect(await registerTablet(input, deps)).toMatchObject({
      ok: false,
      field: "form",
      message: expect.stringContaining("Espere"),
    });
  });

  describe("trocar endereço da API (modo manutenção)", () => {
    const HEALTH = { status: "ok", time: "2026-12-17T12:00:00.000Z" };

    /** API falsa: `/health` responde sem token; `/devices/me` com o status e corpo dados. */
    function hubApi(status: number, me: unknown) {
      const calls: { url: string; init: RequestInit | undefined }[] = [];
      const fn = async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        const [code, body] = url.endsWith("/health") ? [200, HEALTH] : [status, me];
        return new Response(JSON.stringify(body), {
          status: code,
          headers: { "content-type": "application/json" },
        });
      };
      return Object.assign(fn, { calls });
    }
    const auth = (init: RequestInit | undefined) => new Headers(init?.headers).get("authorization");

    async function registered() {
      const s = await setup(fakeFetch(201, okResponse));
      await registerTablet(input, s.deps);
      return s;
    }

    it("mesmo registro no endereço novo: confere /health sem token, grava e mantém o token", async () => {
      const { store, secrets, deps } = await registered();
      const f = hubApi(200, { deviceId: okResponse.deviceId, name: "Tablet 07 - Sala 2" });
      expect(await changeApiUrl("10.9.9.9:3000", { ...deps, fetch: f })).toEqual({
        ok: true,
        apiUrl: "http://10.9.9.9:3000",
        deviceName: "Tablet 07 - Sala 2",
      });
      expect(f.calls.map((c) => c.url)).toEqual([
        "http://10.9.9.9:3000/health",
        "http://10.9.9.9:3000/devices/me",
      ]);
      expect(auth(f.calls[0]?.init)).toBeNull();
      expect(auth(f.calls[1]?.init)).toBe(`Bearer ${TOKEN}`);
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.9.9.9:3000");
      expect(secrets.data.get("hub.deviceToken")).toBe(TOKEN);
    });

    it("endereço que não é a API do Hub nunca recebe o token", async () => {
      const { store, deps } = await registered();
      const f = fakeFetch(200, { qualquer: "coisa" });
      const r = await changeApiUrl("10.9.9.9:8080", { ...deps, fetch: f });
      expect(r.ok).toBe(false);
      expect(f.calls).toHaveLength(1);
      expect(auth(f.calls[0]?.init)).toBeNull();
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.0.0.10:3000");
    });

    it.each([
      ["servidor que não conhece o token", hubApi(401, { error: "token_invalido", message: "" })],
      [
        "outro registro (outro banco)",
        hubApi(200, { deviceId: "11111111-1111-4111-8111-111111111111", name: "X" }),
      ],
      ["API fora do ar", offlineFetch],
    ])("%s: não grava nada", async (_, f) => {
      const { store, deps } = await registered();
      const r = await changeApiUrl("10.9.9.9:3000", { ...deps, fetch: f });
      expect(r.ok).toBe(false);
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.0.0.10:3000");
    });

    it("endereço inválido nem chama a API", async () => {
      const f = fakeFetch(200, {});
      const { deps } = await registered();
      expect((await changeApiUrl("ftp://x", { ...deps, fetch: f })).ok).toBe(false);
      expect(f.calls).toHaveLength(0);
    });
  });
});
