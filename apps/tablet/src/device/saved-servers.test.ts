import { describe, expect, it } from "vitest";

import { getMeta, serverEpoch } from "../db/meta";
import { games, scores } from "../db/schema";
import { fakeFetch, memorySecrets, nodePinCrypto, offlineFetch } from "../test/fakes";
import { createTestStore } from "../test/local-db";
import {
  changeApiUrl,
  otherSavedServers,
  registerTablet,
  returnToServer,
  switchServer,
} from "./registration";
import { loadSavedServers, rememberServer, SAVED_SERVERS_MAX } from "./saved-servers";

const DEV = {
  deviceId: "5b0f1c6e-8f7a-4d1e-9c2b-3a4d5e6f7a8b",
  name: "Tablet 07",
  token: "d".repeat(43),
};
const PROD = {
  deviceId: "22222222-2222-4222-8222-222222222222",
  name: "Tablet 07",
  token: "p".repeat(43),
};
const HEALTH = { status: "ok", time: "2026-12-18T12:00:00.000Z" };

/** API do Hub de mentira: `/health` sempre ok; `/devices/me` responde `status`/`me`. */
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

/** Registrado no desenvolvimento e depois trocado para a Prodest. */
async function devThenProd() {
  const store = await createTestStore();
  const secrets = memorySecrets();
  const deps = { store, secrets, ...nodePinCrypto };
  await registerTablet(
    { apiUrl: "localhost:3000", code: "ABCD2345", pin: "4821", pinConfirm: "4821" },
    { ...deps, fetch: fakeFetch(201, DEV) },
  );
  await switchServer(
    { apiUrl: "10.243.155.57", code: "WXYZ6789" },
    { ...deps, fetch: fakeFetch(201, PROD) },
  );
  return { store, secrets, deps };
}

describe("servidores guardados", () => {
  it("guarda o registro de cada servidor; o atual fica fora da lista de volta", async () => {
    const { store, secrets, deps } = await devThenProd();
    const saved = await loadSavedServers(secrets);
    expect(saved.map((s) => s.apiUrl)).toEqual(["http://10.243.155.57", "http://localhost:3000"]);
    expect(saved.find((s) => s.apiUrl === "http://localhost:3000")?.token).toBe(DEV.token);
    expect(await otherSavedServers(deps)).toEqual([
      { apiUrl: "http://localhost:3000", deviceName: "Tablet 07" },
    ]);
    // Os tokens guardados ficam só no armazenamento seguro, nunca no SQLite.
    const dump = JSON.stringify(store.sqlite.prepare("select * from meta").all());
    expect(dump).not.toContain(DEV.token);
  });

  it("tablet registrado antes desta versão: o registro atual é guardado na primeira troca", async () => {
    const store = await createTestStore();
    const secrets = memorySecrets();
    const deps = { store, secrets, ...nodePinCrypto };
    await registerTablet(
      { apiUrl: "localhost:3000", code: "ABCD2345", pin: "4821", pinConfirm: "4821" },
      { ...deps, fetch: fakeFetch(201, DEV) },
    );
    secrets.data.delete("hub.savedServers");
    await switchServer(
      { apiUrl: "10.243.155.57", code: "WXYZ6789" },
      { ...deps, fetch: fakeFetch(201, PROD) },
    );
    expect(await otherSavedServers(deps)).toEqual([
      { apiUrl: "http://localhost:3000", deviceName: "Tablet 07" },
    ]);
  });

  it("volta sem código: confere /health sem token e /devices/me com o token guardado", async () => {
    const { store, secrets, deps } = await devThenProd();
    await store.write(async (db) => {
      await db.insert(games).values({
        id: "g-prod",
        slug: "q",
        typeId: "quiz",
        title: "Quiz",
        description: "",
        status: "active",
        sortOrder: 0,
        config: {},
        version: 1,
        updatedAt: "2026-12-18T00:00:00Z",
      });
      await db.insert(scores).values({
        id: "s1",
        gameId: "g-prod",
        nickname: "ANA",
        points: 3,
        playedAt: "2026-12-18T00:00:00Z",
      });
    });
    const epoch = await serverEpoch(store.db);
    const f = hubApi(200, { deviceId: DEV.deviceId, name: "Tablet 07 - TI" });

    expect(await returnToServer("http://localhost:3000", { ...deps, fetch: f })).toEqual({
      ok: true,
      apiUrl: "http://localhost:3000",
      deviceName: "Tablet 07 - TI",
    });
    expect(auth(f.calls[0]?.init)).toBeNull();
    expect(f.calls[1]?.url).toBe("http://localhost:3000/devices/me");
    expect(auth(f.calls[1]?.init)).toBe(`Bearer ${DEV.token}`);

    expect(secrets.data.get("hub.deviceToken")).toBe(DEV.token);
    expect(await getMeta(store.db, "apiUrl")).toBe("http://localhost:3000");
    expect(await getMeta(store.db, "deviceId")).toBe(DEV.deviceId);
    expect(await getMeta(store.db, "contentVersion")).toBe("0");
    expect(await serverEpoch(store.db)).toBe(epoch + 1);
    expect(store.sqlite.prepare("select count(*) as n from games").get()).toEqual({ n: 0 });
    expect(store.sqlite.prepare("select count(*) as n from scores").get()).toEqual({ n: 0 });
    // E a Prodest continua guardada para voltar depois.
    expect(await otherSavedServers(deps)).toEqual([
      { apiUrl: "http://10.243.155.57", deviceName: "Tablet 07" },
    ]);
  });

  it.each([
    ["desativado no painel", hubApi(403, { error: "tablet_desativado", message: "" })],
    ["banco refeito (token desconhecido)", hubApi(401, { error: "token_invalido", message: "" })],
    ["outro registro no mesmo endereço", hubApi(200, { deviceId: PROD.deviceId, name: "X" })],
  ])("%s: esquece o registro guardado e não troca nada", async (_, f) => {
    const { store, secrets, deps } = await devThenProd();
    const r = await returnToServer("http://localhost:3000", { ...deps, fetch: f });
    expect(r).toMatchObject({ ok: false, forgotten: true });
    expect(secrets.data.get("hub.deviceToken")).toBe(PROD.token);
    expect(await getMeta(store.db, "apiUrl")).toBe("http://10.243.155.57");
    expect(await otherSavedServers(deps)).toEqual([]);
  });

  it("servidor fora do ar: não troca e mantém o registro guardado", async () => {
    const { store, deps } = await devThenProd();
    const r = await returnToServer("http://localhost:3000", { ...deps, fetch: offlineFetch });
    expect(r).toMatchObject({ ok: false, forgotten: false });
    expect(await getMeta(store.db, "apiUrl")).toBe("http://10.243.155.57");
    expect(await otherSavedServers(deps)).toHaveLength(1);
  });

  it("endereço que não está guardado: não chama a API", async () => {
    const { deps } = await devThenProd();
    const f = hubApi(200, {});
    const r = await returnToServer("http://10.9.9.9", { ...deps, fetch: f });
    expect(r.ok).toBe(false);
    expect(f.calls).toHaveLength(0);
  });

  it("trocar o endereço do mesmo registro atualiza o guardado", async () => {
    const { secrets, deps } = await devThenProd();
    await changeApiUrl("hub.procon.local", {
      ...deps,
      fetch: hubApi(200, { deviceId: PROD.deviceId, name: "Tablet 07" }),
    });
    const urls = (await loadSavedServers(secrets)).map((s) => s.apiUrl);
    expect(urls).toEqual(["http://hub.procon.local", "http://localhost:3000"]);
  });

  it(`guarda no máximo ${SAVED_SERVERS_MAX}, descartando os mais antigos`, async () => {
    const secrets = memorySecrets();
    for (let i = 0; i < SAVED_SERVERS_MAX + 2; i++) {
      await rememberServer(secrets, {
        apiUrl: `http://10.0.0.${i}`,
        deviceId: `id-${i}`,
        deviceName: "T",
        token: "x",
      });
    }
    const list = await loadSavedServers(secrets);
    expect(list).toHaveLength(SAVED_SERVERS_MAX);
    expect(list[0]?.apiUrl).toBe(`http://10.0.0.${SAVED_SERVERS_MAX + 1}`);
  });

  it("conteúdo guardado estragado vira lista vazia", async () => {
    const secrets = memorySecrets();
    await secrets.set("hub.savedServers", "{não é json");
    expect(await loadSavedServers(secrets)).toEqual([]);
    await secrets.set("hub.savedServers", JSON.stringify([{ apiUrl: 1 }, "x"]));
    expect(await loadSavedServers(secrets)).toEqual([]);
  });
});
