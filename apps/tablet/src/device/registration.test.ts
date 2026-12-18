import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getMeta } from "../db/meta";
import { fakeFetch, memorySecrets, nodePinCrypto, offlineFetch } from "../test/fakes";
import { createTestStore } from "../test/local-db";
import { verifyPin } from "./pin";
import { assets, gameContent, games, playEvents, scores, syncLog } from "../db/schema";
import { applyContent } from "../db/content";
import { ServerChangedError, serverEpoch } from "../db/meta";
import { applyScoreResult, pendingCounts } from "../db/queue";
import { changeApiUrl, currentRegistration, registerTablet, switchServer } from "./registration";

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

  describe("troca rápida de servidor", () => {
    const NEW_TOKEN = "n".repeat(43);
    const newServer = {
      deviceId: "22222222-2222-4222-8222-222222222222",
      name: "Tablet 07 - Servidor novo",
      token: NEW_TOKEN,
    };

    /** Tablet registrado, com conteúdo, uma pontuação enviada, uma na fila e um evento. */
    async function withData() {
      const s = await setup(fakeFetch(201, okResponse));
      await registerTablet(input, s.deps);
      const pinHash = s.secrets.data.get("hub.pinHash");
      await s.store.write(async (db) => {
        await db.insert(games).values({
          id: "g1",
          slug: "q",
          typeId: "quiz",
          title: "Quiz",
          description: "",
          status: "active",
          sortOrder: 0,
          config: {},
          version: 1,
          updatedAt: "2026-12-01T00:00:00Z",
        });
        await db
          .insert(gameContent)
          .values({ id: "c1", gameId: "g1", data: {}, sortOrder: 0, version: 1 });
        await db.insert(assets).values({ sha256: "a".repeat(64), mime: "image/png", size: 1 });
        await db.insert(scores).values([
          {
            id: "s1",
            gameId: "g1",
            nickname: "ANA",
            points: 5,
            playedAt: "2026-12-01T00:00:00Z",
            syncedAt: "2026-12-01T00:01:00Z",
          },
          { id: "s2", gameId: "g1", nickname: "BIA", points: 7, playedAt: "2026-12-02T00:00:00Z" },
        ]);
        await db
          .insert(playEvents)
          .values({ id: "e1", gameId: "g1", kind: "started", at: "2026-12-02T00:00:00Z" });
        await db
          .insert(syncLog)
          .values({ at: "2026-12-02T00:00:00Z", level: "info", message: "x" });
        await db.run(sql`insert or replace into meta (key, value) values ('contentVersion', '9')`);
      });
      return { ...s, pinHash };
    }

    const countOf = (store: Awaited<ReturnType<typeof setup>>["store"], table: string) =>
      (store.sqlite.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;

    it("conta o que ainda não subiu (para o aviso); recusadas não contam", async () => {
      const empty = await createTestStore();
      expect(await pendingCounts(empty.db)).toEqual({ scores: 0, events: 0 });
      const { store } = await withData();
      await store.write((db) =>
        db.insert(scores).values({
          id: "s3",
          gameId: "g1",
          nickname: "CAU",
          points: 1,
          playedAt: "2026-12-03T00:00:00Z",
          syncedAt: "2026-12-03T00:01:00Z",
          rejectedReason: "apelido_invalido",
        }),
      );
      expect(await pendingCounts(store.db)).toEqual({ scores: 1, events: 1 });
    });

    it("rodada do servidor antigo que termina depois da troca não grava nada", async () => {
      const { store, deps } = await withData();
      const epoch = await serverEpoch(store.db);
      await switchServer(
        { apiUrl: "10.243.155.57", code: "WXYZ6789" },
        { ...deps, fetch: fakeFetch(201, newServer) },
      );
      expect(await serverEpoch(store.db)).toBe(epoch + 1);

      const oldContent = {
        version: 9,
        reset: false,
        content: [],
        assets: [],
        moderation: [],
        games: [
          {
            id: "g1",
            slug: "q",
            typeId: "quiz",
            title: "Quiz",
            description: "",
            coverSha256: null,
            status: "active",
            audience: "todos",
            sortOrder: 0,
            config: {},
            version: 1,
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
      } as unknown as Parameters<typeof applyContent>[1];
      await expect(applyContent(store, oldContent, epoch)).rejects.toBeInstanceOf(
        ServerChangedError,
      );
      await expect(
        applyScoreResult(store, ["s2"], { accepted: ["s2"], rejected: [] }, new Date(), epoch),
      ).rejects.toBeInstanceOf(ServerChangedError);
      expect(countOf(store, "games")).toBe(0);
      expect(await getMeta(store.db, "contentVersion")).toBe("0");
      // A rodada nova (com o contador atual) grava normalmente.
      await applyContent(store, oldContent, epoch + 1);
      expect(countOf(store, "games")).toBe(1);
    });

    it("falha ao gravar o token: avisa e não apaga nada", async () => {
      const { store, secrets, deps } = await withData();
      const broken = { ...secrets, set: () => Promise.reject(new Error("keystore")) };
      const r = await switchServer(
        { apiUrl: "10.243.155.57", code: "WXYZ6789" },
        { ...deps, secrets: broken, fetch: fakeFetch(201, newServer) },
      );
      expect(r).toMatchObject({ ok: false, field: "form" });
      expect(countOf(store, "scores")).toBe(2);
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.0.0.10:3000");
    });

    it("servidor novo aceitou: troca registro e token, apaga o do antigo e mantém o PIN", async () => {
      const { store, secrets, deps, pinHash } = await withData();
      const f = fakeFetch(201, newServer);
      expect(
        await switchServer({ apiUrl: "10.243.155.57", code: "wxyz-6789" }, { ...deps, fetch: f }),
      ).toEqual({
        ok: true,
        apiUrl: "http://10.243.155.57",
        deviceName: newServer.name,
      });
      expect(f.calls[0]?.url).toBe("http://10.243.155.57/devices/register");
      expect(JSON.parse(String(f.calls[0]?.init?.body))).toEqual({ code: "WXYZ6789" });

      expect(secrets.data.get("hub.deviceToken")).toBe(NEW_TOKEN);
      expect(secrets.data.get("hub.pinHash")).toBe(pinHash);
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.243.155.57");
      expect(await getMeta(store.db, "deviceId")).toBe(newServer.deviceId);
      expect(await getMeta(store.db, "deviceName")).toBe(newServer.name);
      expect(await getMeta(store.db, "contentVersion")).toBe("0");
      for (const t of ["games", "game_content", "assets", "scores", "play_events"])
        expect(countOf(store, t)).toBe(0);
      // O log local fica (ajuda a entender o que houve).
      expect(countOf(store, "sync_log")).toBe(1);
      const dump = JSON.stringify(store.sqlite.prepare("select * from meta").all());
      expect(dump).not.toContain(NEW_TOKEN);
    });

    it.each([
      ["código recusado", fakeFetch(400, { error: "codigo_invalido", message: "x" }), "code"],
      ["API fora do ar", offlineFetch, "apiUrl"],
      ["resposta estranha", fakeFetch(201, { qualquer: "coisa" }), "form"],
      ["muitas tentativas", fakeFetch(429, { error: "muitas_requisicoes", message: "x" }), "form"],
      ["erro no servidor", fakeFetch(500, { error: "erro_interno", message: "x" }), "form"],
    ])("%s: nada muda", async (_, f, field) => {
      const { store, secrets, deps } = await withData();
      const r = await switchServer(
        { apiUrl: "10.243.155.57", code: "WXYZ6789" },
        { ...deps, fetch: f },
      );
      expect(r).toMatchObject({ ok: false, field });
      expect(secrets.data.get("hub.deviceToken")).toBe(TOKEN);
      expect(await getMeta(store.db, "apiUrl")).toBe("http://10.0.0.10:3000");
      expect(await getMeta(store.db, "contentVersion")).toBe("9");
      expect(countOf(store, "scores")).toBe(2);
      expect(countOf(store, "games")).toBe(1);
      for (const tb of ["game_content", "assets", "play_events"])
        expect(countOf(store, tb)).toBe(1);
      expect(await getMeta(store.db, "deviceId")).toBe(okResponse.deviceId);
      expect(await getMeta(store.db, "deviceName")).toBe(okResponse.name);
      expect(await serverEpoch(store.db)).toBe(0);
    });

    it.each([
      [{ apiUrl: "ftp://x" }, "apiUrl"],
      [{ code: "123" }, "code"],
    ])("valida antes de chamar a API: %o", async (change, field) => {
      const f = fakeFetch(201, newServer);
      const { deps } = await withData();
      const r = await switchServer(
        { apiUrl: "10.243.155.57", code: "WXYZ6789", ...change },
        { ...deps, fetch: f },
      );
      expect(r).toMatchObject({ ok: false, field });
      expect(f.calls).toHaveLength(0);
    });
  });
});
