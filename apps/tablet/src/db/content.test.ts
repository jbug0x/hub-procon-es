import type { SyncContentResponse, SyncGame } from "@hub/shared";
import { describe, expect, it } from "vitest";

import { createTestStore, testDeps } from "../test/local-db";
import {
  applyContent,
  contentOf,
  downloadedAssets,
  gameCount,
  markAssetDownloaded,
  missingAssets,
  visibleGames,
} from "./content";
import { contentVersion } from "./meta";
import { recordScore } from "./queue";
import { localPositionFor, localRanking } from "./ranking";

const SHA = (c: string) => c.repeat(64);
const game = (id: string, over: Partial<SyncGame> = {}): SyncGame => ({
  id,
  slug: `jogo-${id.slice(0, 4)}`,
  typeId: "quiz",
  title: `Jogo ${id.slice(0, 4)}`,
  description: "",
  coverSha256: null,
  status: "active",
  sortOrder: 0,
  config: { tempo: 20 },
  version: 1,
  updatedAt: "2026-12-15T12:00:00.000Z",
  ...over,
});
const G1 = "aaaaaaaa-0000-4000-8000-000000000001";
const G2 = "aaaaaaaa-0000-4000-8000-000000000002";
const Q1 = "bbbbbbbb-0000-4000-8000-000000000001";
const Q2 = "bbbbbbbb-0000-4000-8000-000000000002";

const response = (over: Partial<SyncContentResponse>): SyncContentResponse => ({
  version: 1,
  reset: false,
  games: [],
  content: [],
  assets: [],
  moderation: [],
  ...over,
});

describe("applyContent", () => {
  it("grava jogos, conteúdo, imagens e a versão", async () => {
    const store = await createTestStore();
    await applyContent(
      store,
      response({
        version: 7,
        games: [game(G1, { sortOrder: 2 }), game(G2, { sortOrder: 1, status: "blocked" })],
        content: [
          { id: Q2, gameId: G1, data: { p: "2" }, sortOrder: 2, archived: false, version: 7 },
          { id: Q1, gameId: G1, data: { p: "1" }, sortOrder: 1, archived: false, version: 7 },
        ],
        assets: [{ sha256: SHA("a"), mime: "image/png", size: 10 }],
      }),
    );
    expect(await contentVersion(store.db)).toBe(7);
    expect((await visibleGames(store.db)).map((g) => [g.id, g.status])).toEqual([
      [G2, "blocked"],
      [G1, "active"],
    ]);
    expect((await visibleGames(store.db))[1]?.config).toEqual({ tempo: 20 });
    expect(await contentOf(store.db, G1)).toEqual([
      { id: Q1, data: { p: "1" } },
      { id: Q2, data: { p: "2" } },
    ]);
    expect(await missingAssets(store.db)).toEqual([
      { sha256: SHA("a"), mime: "image/png", size: 10, attempts: 0, lastAttemptAt: null },
    ]);
  });

  it("atualiza o que mudou, apaga conteúdo arquivado e some com jogo oculto", async () => {
    const store = await createTestStore();
    await applyContent(
      store,
      response({
        games: [game(G1), game(G2)],
        content: [
          { id: Q1, gameId: G1, data: 1, sortOrder: 1, archived: false, version: 1 },
          { id: Q2, gameId: G1, data: 2, sortOrder: 2, archived: false, version: 1 },
        ],
      }),
    );
    await applyContent(
      store,
      response({
        version: 2,
        games: [
          game(G1, { title: "Novo título", version: 2 }),
          game(G2, { status: "hidden", version: 2 }),
        ],
        content: [{ id: Q2, gameId: G1, data: 2, sortOrder: 2, archived: true, version: 2 }],
      }),
    );
    const visible = await visibleGames(store.db);
    expect(visible.map((g) => g.title)).toEqual(["Novo título"]);
    expect((await contentOf(store.db, G1)).map((c) => c.id)).toEqual([Q1]);
  });

  it("reset substitui tudo em vez de mesclar", async () => {
    const store = await createTestStore();
    await applyContent(
      store,
      response({
        version: 50,
        games: [game(G1)],
        content: [{ id: Q1, gameId: G1, data: 1, sortOrder: 1, archived: false, version: 50 }],
      }),
    );
    await applyContent(store, response({ version: 3, reset: true, games: [game(G2)] }));
    expect((await visibleGames(store.db)).map((g) => g.id)).toEqual([G2]);
    expect(await contentOf(store.db, G1)).toEqual([]);
    expect(await contentVersion(store.db)).toBe(3);
  });

  it("manifesto completo: imagem que saiu é removida; a já baixada continua baixada", async () => {
    const store = await createTestStore();
    await applyContent(
      store,
      response({
        assets: [
          { sha256: SHA("a"), mime: "image/png", size: 1 },
          { sha256: SHA("b"), mime: "image/png", size: 1 },
        ],
      }),
    );
    await markAssetDownloaded(store, SHA("a"), new Date());
    await applyContent(
      store,
      response({ version: 2, assets: [{ sha256: SHA("a"), mime: "image/png", size: 1 }] }),
    );
    expect(await missingAssets(store.db)).toEqual([]);
    await applyContent(store, response({ version: 3, assets: [] }));
    expect(await missingAssets(store.db)).toEqual([]);
  });

  it("se algo falha no meio, nada é aplicado (nem a versão)", async () => {
    const store = await createTestStore();
    const broken = response({
      version: 9,
      games: [game(G1), { ...game(G2), title: null as unknown as string }],
    });
    await expect(applyContent(store, broken)).rejects.toThrow();
    expect(await gameCount(store.db)).toBe(0);
    expect(await contentVersion(store.db)).toBe(0);
  });

  it("guarda o público do jogo; API antiga sem o campo vira 'todos'", async () => {
    const store = await createTestStore();
    const { audience: _omit, ...old } = game(G2);
    await applyContent(
      store,
      response({
        games: [game(G1, { audience: "criancas", sortOrder: 1 }), { ...old, sortOrder: 2 }],
      }),
    );
    expect((await visibleGames(store.db)).map((g) => g.audience)).toEqual(["criancas", "todos"]);
  });

  it("downloadedAssets lista só as imagens já baixadas", async () => {
    const store = await createTestStore();
    await applyContent(
      store,
      response({
        assets: [
          { sha256: SHA("a"), mime: "image/png", size: 1 },
          { sha256: SHA("b"), mime: "image/png", size: 1 },
        ],
      }),
    );
    await markAssetDownloaded(store, SHA("b"), new Date());
    expect([...(await downloadedAssets(store.db))]).toEqual([SHA("b")]);
  });
});

describe("moderação do ranking local (ADR 0010)", () => {
  async function withScores() {
    const store = await createTestStore();
    const deps = testDeps();
    const ids: string[] = [];
    for (const [nickname, points] of [
      ["ANA", 9],
      ["BOBO", 7],
      ["CAU", 5],
    ] as const) {
      const r = await recordScore(store, { gameId: G1, nickname, points }, deps);
      if (!r.ok) throw new Error("falha ao gravar");
      ids.push(r.score.id);
    }
    const names = async () => (await localRanking(store.db, G1)).map((e) => e.nickname);
    return { store, ids, names };
  }

  it("ocultada no painel sai do ranking e da posição prevista; reexibida volta", async () => {
    const { store, ids, names } = await withScores();
    const [, bobo] = ids;
    await applyContent(
      store,
      response({ version: 2, moderation: [{ scoreId: bobo!, hidden: true }] }),
    );
    expect(await names()).toEqual(["ANA", "CAU"]);
    expect(await localPositionFor(store.db, G1, 6)).toBe(2);
    expect(await contentVersion(store.db)).toBe(2);

    await applyContent(
      store,
      response({ version: 3, moderation: [{ scoreId: bobo!, hidden: false }] }),
    );
    expect(await names()).toEqual(["ANA", "BOBO", "CAU"]);
  });

  it("pontuação desconhecida na lista é ignorada", async () => {
    const { store, names } = await withScores();
    await applyContent(
      store,
      response({ moderation: [{ scoreId: "cccccccc-0000-4000-8000-000000000009", hidden: true }] }),
    );
    expect(await names()).toEqual(["ANA", "BOBO", "CAU"]);
  });

  it("no reset, vale só a lista nova: o que não veio volta ao ranking", async () => {
    const { store, ids, names } = await withScores();
    const [ana, bobo] = ids;
    await applyContent(store, response({ moderation: [{ scoreId: bobo!, hidden: true }] }));
    await applyContent(
      store,
      response({ version: 1, reset: true, moderation: [{ scoreId: ana!, hidden: true }] }),
    );
    expect(await names()).toEqual(["BOBO", "CAU"]);
  });
});
