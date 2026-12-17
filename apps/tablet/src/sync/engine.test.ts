import { createHash } from "node:crypto";

import type { SyncContentResponse } from "@hub/shared";
import { describe, expect, it } from "vitest";

import { createApiClient } from "../api/client";
import { missingAssets, visibleGames } from "../db/content";
import { contentVersion } from "../db/meta";
import { pendingEvents, pendingScores, recordEvent, recordScore } from "../db/queue";
import { offlineFetch } from "../test/fakes";
import { createTestStore, testDeps } from "../test/local-db";
import { assetRetryDelayMs, type AssetFiles, syncOnce } from "./engine";

const GAME = "8d8f3f0e-6a59-4c5f-9a43-2b1f6a1c0d01";
const IMAGE = new Uint8Array([1, 2, 3, 4]);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const IMAGE_SHA = sha(IMAGE);

const content: SyncContentResponse = {
  version: 3,
  reset: false,
  moderation: [],
  games: [
    {
      id: GAME,
      slug: "quiz-golpes",
      typeId: "quiz",
      title: "Golpes",
      description: "",
      coverSha256: IMAGE_SHA,
      status: "active",
      sortOrder: 1,
      config: {},
      version: 3,
      updatedAt: "2026-12-15T12:00:00.000Z",
    },
  ],
  content: [],
  assets: [{ sha256: IMAGE_SHA, mime: "image/png", size: IMAGE.length }],
};

type Handler = (body: unknown) => { status: number; body?: unknown; bytes?: Uint8Array };

/** API falsa: responde por rota ("GET /health", "POST /sync/scores"…) e registra as chamadas. */
function fakeApi(routes: Record<string, Handler>) {
  const calls: string[] = [];
  const fetch = async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    const key = `${init?.method ?? "GET"} ${path.startsWith("/assets/") ? "/assets" : path}`;
    calls.push(key);
    const handler = routes[key];
    if (!handler)
      return new Response(JSON.stringify({ error: "nao_encontrado", message: "" }), {
        status: 404,
      });
    const r = handler(init?.body ? JSON.parse(String(init.body)) : undefined);
    if (r.bytes) return new Response(new Uint8Array(r.bytes), { status: r.status });
    return new Response(JSON.stringify(r.body ?? {}), {
      status: r.status,
      headers: { "content-type": "application/json" },
    });
  };
  return { calls, api: createApiClient({ baseUrl: "http://api", token: "t", fetch }) };
}

const acceptAll: Handler = (body) => {
  const items = body as { scores?: { id: string }[]; events?: { id: string }[] };
  return {
    status: 200,
    body: { accepted: (items.scores ?? items.events ?? []).map((i) => i.id), rejected: [] },
  };
};

const happyRoutes = (): Record<string, Handler> => ({
  "GET /health": () => ({ status: 200, body: { status: "ok", time: "2026-12-15T12:00:00.000Z" } }),
  "POST /sync/scores": acceptAll,
  "POST /sync/events": acceptAll,
  "GET /sync/content": () => ({ status: 200, body: content }),
  "GET /assets": () => ({ status: 200, bytes: IMAGE }),
});

async function setup(scoreCount = 1) {
  const store = await createTestStore();
  const deps = testDeps();
  for (let i = 0; i < scoreCount; i++) {
    await recordScore(store, { gameId: GAME, nickname: "ANA", points: 10 + i }, deps);
  }
  await recordEvent(store, { gameId: GAME, kind: "started" }, deps);
  const written = new Map<string, Uint8Array>();
  const files: AssetFiles = { write: async (s, b) => void written.set(s, b) };
  const sha256Bytes = async (b: Uint8Array) => sha(b);
  return { store, written, base: { store, files, sha256Bytes, now: deps.now } };
}

describe("syncOnce", () => {
  it("sem rede: não mexe em nada e não lança erro", async () => {
    const { store, base } = await setup();
    const api = createApiClient({ baseUrl: "http://api", fetch: offlineFetch });
    expect(await syncOnce({ ...base, api })).toEqual({ status: "offline" });
    expect(await pendingScores(store.db)).toHaveLength(1);
    expect(await pendingEvents(store.db)).toHaveLength(1);
  });

  it("rodada completa: envia a fila, baixa conteúdo e imagem conferida pelo hash", async () => {
    const { store, written, base } = await setup();
    const { api, calls } = fakeApi(happyRoutes());
    expect(await syncOnce({ ...base, api })).toMatchObject({
      status: "ok",
      scores: { accepted: 1, rejected: 0 },
      events: { accepted: 1, rejected: 0 },
      contentVersion: 3,
      assets: { downloaded: 1, pending: 0 },
      partial: false,
    });
    expect(calls).toEqual([
      "GET /health",
      "POST /sync/scores",
      "POST /sync/events",
      "GET /sync/content",
      "GET /assets",
    ]);
    expect(await pendingScores(store.db)).toHaveLength(0);
    expect(await pendingEvents(store.db)).toHaveLength(0);
    expect((await visibleGames(store.db)).map((g) => g.title)).toEqual(["Golpes"]);
    expect(written.get(IMAGE_SHA)).toEqual(IMAGE);
    expect(await missingAssets(store.db)).toHaveLength(0);
  });

  it("mais de 200 pontuações vão em vários lotes", async () => {
    const { store, base } = await setup(450);
    const { api, calls } = fakeApi(happyRoutes());
    expect(await syncOnce({ ...base, api })).toMatchObject({ scores: { accepted: 450 } });
    expect(calls.filter((c) => c === "POST /sync/scores")).toHaveLength(3);
    expect(await pendingScores(store.db)).toHaveLength(0);
  });

  it("erro no envio mantém a fila; a próxima rodada reenvia os mesmos IDs", async () => {
    const { store, base } = await setup();
    const before = (await pendingScores(store.db)).map((s) => s.id);
    const routes = happyRoutes();
    routes["POST /sync/scores"] = () => ({
      status: 500,
      body: { error: "erro_interno", message: "" },
    });
    expect(await syncOnce({ ...base, api: fakeApi(routes).api })).toMatchObject({
      status: "ok",
      partial: true,
    });
    expect((await pendingScores(store.db)).map((s) => s.id)).toEqual(before);

    let sent: string[] = [];
    const retry = happyRoutes();
    retry["POST /sync/scores"] = (body) => {
      sent = (body as { scores: { id: string }[] }).scores.map((s) => s.id);
      return acceptAll(body);
    };
    await syncOnce({ ...base, api: fakeApi(retry).api });
    expect(sent).toEqual(before);
    expect(await pendingScores(store.db)).toHaveLength(0);
  });

  it("tablet desativado (403): para tudo e mantém a fila", async () => {
    const { store, base } = await setup();
    const routes = happyRoutes();
    routes["POST /sync/scores"] = () => ({
      status: 403,
      body: { error: "tablet_desativado", message: "" },
    });
    const { api, calls } = fakeApi(routes);
    expect(await syncOnce({ ...base, api })).toEqual({
      status: "unauthorized",
      error: "tablet_desativado",
    });
    expect(calls).toEqual(["GET /health", "POST /sync/scores"]);
    expect(await pendingScores(store.db)).toHaveLength(1);
  });

  it("imagem corrompida não é gravada e fica para a próxima vez", async () => {
    const { store, written, base } = await setup();
    const routes = happyRoutes();
    routes["GET /assets"] = () => ({ status: 200, bytes: new Uint8Array([9, 9]) });
    expect(await syncOnce({ ...base, api: fakeApi(routes).api })).toMatchObject({
      partial: true,
      assets: { downloaded: 0, pending: 1 },
    });
    expect(written.size).toBe(0);
    expect(await missingAssets(store.db)).toHaveLength(1);
    expect(await contentVersion(store.db)).toBe(3);
  });

  it("lote sem nenhuma confirmação não entra em laço", async () => {
    const { base } = await setup();
    const routes = happyRoutes();
    routes["POST /sync/scores"] = () => ({ status: 200, body: { accepted: [], rejected: [] } });
    const { api, calls } = fakeApi(routes);
    await syncOnce({ ...base, api });
    expect(calls.filter((c) => c === "POST /sync/scores")).toHaveLength(1);
  });

  it("401 e 429 encerram a rodada sem mexer na fila", async () => {
    for (const [status, error, expected] of [
      [401, "token_invalido", { status: "unauthorized", error: "token_invalido" }],
      [429, "muitas_requisicoes", { status: "throttled" }],
    ] as const) {
      const { store, base } = await setup();
      const routes = happyRoutes();
      routes["POST /sync/scores"] = () => ({ status, body: { error, message: "" } });
      const { api, calls } = fakeApi(routes);
      expect(await syncOnce({ ...base, api })).toEqual(expected);
      expect(calls).toEqual(["GET /health", "POST /sync/scores"]);
      expect(await pendingScores(store.db)).toHaveLength(1);
    }
  });

  it("reset troca o conteúdo local inteiro e não toca nas pontuações", async () => {
    const { store, base } = await setup();
    await syncOnce({ ...base, api: fakeApi(happyRoutes()).api });
    const other = "8d8f3f0e-6a59-4c5f-9a43-2b1f6a1c0d02";
    const routes = happyRoutes();
    routes["GET /sync/content"] = () => ({
      status: 200,
      body: {
        ...content,
        version: 1,
        reset: true,
        games: [{ ...content.games[0], id: other, title: "Outro", coverSha256: null }],
        assets: [],
      },
    });
    await recordScore(store, { gameId: GAME, nickname: "BIA", points: 5 }, testDeps());
    expect(await syncOnce({ ...base, api: fakeApi(routes).api })).toMatchObject({
      contentVersion: 1,
    });
    expect((await visibleGames(store.db)).map((g) => g.title)).toEqual(["Outro"]);
    expect(store.sqlite.prepare("select count(*) as n from scores").get()).toEqual({ n: 2 });
  });

  it("falha ao gravar a imagem no tablet não derruba a rodada", async () => {
    const { store, base } = await setup();
    const files: AssetFiles = {
      write: async () => {
        throw new Error("disco cheio");
      },
    };
    expect(await syncOnce({ ...base, files, api: fakeApi(happyRoutes()).api })).toMatchObject({
      status: "ok",
      partial: true,
      contentVersion: 3,
    });
    expect(await missingAssets(store.db)).toMatchObject([{ attempts: 1 }]);
  });

  it("imagem com falha espera cada vez mais e não trava as outras", async () => {
    const { store, base } = await setup();
    const routes = happyRoutes();
    routes["GET /assets"] = () => ({
      status: 404,
      body: { error: "imagem_nao_encontrada", message: "" },
    });
    const first = fakeApi(routes);
    await syncOnce({ ...base, api: first.api });
    expect(first.calls.filter((c) => c === "GET /assets")).toHaveLength(1);

    // Logo em seguida: ainda no tempo de espera, nem tenta.
    const second = fakeApi(routes);
    await syncOnce({ ...base, api: second.api });
    expect(second.calls.filter((c) => c === "GET /assets")).toHaveLength(0);
    expect(await missingAssets(store.db)).toMatchObject([{ attempts: 1 }]);

    // Depois da espera, tenta de novo.
    const later = { ...base, now: () => new Date(Date.parse("2026-12-15T13:00:00.000Z")) };
    await syncOnce({ ...later, api: fakeApi(happyRoutes()).api });
    expect(await missingAssets(store.db)).toHaveLength(0);
  });

  it("tamanho diferente do manifesto conta como corrompida", async () => {
    const { store, base } = await setup();
    const routes = happyRoutes();
    routes["GET /assets"] = () => ({ status: 200, bytes: new Uint8Array([...IMAGE, 0]) });
    await syncOnce({ ...base, api: fakeApi(routes).api });
    expect(await missingAssets(store.db)).toMatchObject([{ attempts: 1 }]);
  });

  it("espera entre tentativas de imagem: 1, 2, 4 min… até 6 h", () => {
    expect([0, 1, 2, 3].map(assetRetryDelayMs)).toEqual([0, 60_000, 120_000, 240_000]);
    expect(assetRetryDelayMs(30)).toBe(6 * 60 * 60_000);
  });
});
