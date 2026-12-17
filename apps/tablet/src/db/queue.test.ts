import { describe, expect, it } from "vitest";

import { createTestStore, testDeps } from "../test/local-db";
import { localPositionFor, localRanking } from "./ranking";
import {
  applyEventResult,
  applyScoreResult,
  pendingEvents,
  pendingScores,
  recordEvent,
  recordScore,
} from "./queue";

const GAME = "8d8f3f0e-6a59-4c5f-9a43-2b1f6a1c0d01";

describe("fila de pontuações", () => {
  it("grava offline com UUID e apelido normalizado, e entra na fila", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    const r = await recordScore(store, { gameId: GAME, nickname: "joão", points: 120 }, deps);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.score.nickname).toBe("JOAO");
    expect(r.score.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await pendingScores(store.db)).toEqual([r.score]);
  });

  it("recusa apelido bloqueado ou inválido sem gravar nada", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    expect(await recordScore(store, { gameId: GAME, nickname: "PUTA", points: 1 }, deps)).toEqual({
      ok: false,
      reason: "apelido_bloqueado",
    });
    expect(await recordScore(store, { gameId: GAME, nickname: "ABCDEF", points: 1 }, deps)).toEqual(
      {
        ok: false,
        reason: "apelido_invalido",
      },
    );
    expect(await pendingScores(store.db)).toHaveLength(0);
  });

  it("aceitas e recusadas saem da fila; o que não veio na resposta fica; recusada sai do ranking", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    const ids: string[] = [];
    for (const [nick, pts] of [
      ["ANA", 50],
      ["BIA", 90],
      ["CAU", 70],
    ] as const) {
      const r = await recordScore(store, { gameId: GAME, nickname: nick, points: pts }, deps);
      if (r.ok) ids.push(r.score.id);
    }
    const [a, b, c] = ids as [string, string, string];
    const res = await applyScoreResult(
      store,
      [a, b, c],
      {
        accepted: [a, "00000000-0000-4000-8000-000000000000"],
        rejected: [{ id: b, reason: "apelido_bloqueado" }],
      },
      deps.now(),
    );
    expect(res).toEqual({ accepted: 1, rejected: 1 });
    expect((await pendingScores(store.db)).map((s) => s.id)).toEqual([c]);
    expect((await localRanking(store.db, GAME)).map((e) => [e.nickname, e.pending])).toEqual([
      ["CAU", true],
      ["ANA", false],
    ]);
  });

  it("lote limitado a 200 e na ordem de quando aconteceu", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    for (let i = 0; i < 205; i++)
      await recordScore(store, { gameId: GAME, nickname: "ZE", points: i }, deps);
    const batch = await pendingScores(store.db, 1000);
    expect(batch).toHaveLength(200);
    expect(batch[0]?.points).toBe(0);
    expect(batch[199]?.points).toBe(199);
  });
});

describe("fila de eventos", () => {
  it("confirmados (aceitos ou recusados) são apagados; o resto fica", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    const e1 = await recordEvent(store, { gameId: GAME, kind: "started" }, deps);
    const e2 = await recordEvent(store, { gameId: GAME, kind: "finished" }, deps);
    const e3 = await recordEvent(store, { gameId: GAME, kind: "started" }, deps);
    await applyEventResult(store, [e1.id, e2.id, e3.id], {
      accepted: [e1.id],
      rejected: [{ id: e2.id, reason: "jogo_inexistente" }],
    });
    expect((await pendingEvents(store.db)).map((e) => e.id)).toEqual([e3.id]);
  });
});

describe("ranking deste tablet", () => {
  it("mais pontos primeiro; empate, quem fez antes", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    for (const [nick, pts] of [
      ["PRI", 10],
      ["SEG", 30],
      ["TER", 30],
    ] as const) {
      await recordScore(store, { gameId: GAME, nickname: nick, points: pts }, deps);
    }
    await recordScore(
      store,
      { gameId: "11111111-1111-4111-8111-111111111111", nickname: "OUT", points: 999 },
      deps,
    );
    expect(await localRanking(store.db, GAME)).toEqual([
      expect.objectContaining({ position: 1, nickname: "SEG", points: 30 }),
      expect.objectContaining({ position: 2, nickname: "TER", points: 30 }),
      expect.objectContaining({ position: 3, nickname: "PRI", points: 10 }),
    ]);
    // Ainda na fila: a tela mostra "aguardando envio".
    expect((await localRanking(store.db, GAME)).every((e) => e.pending)).toBe(true);
  });

  it("posição prevista no fim de jogo: empate fica atrás de quem fez antes", async () => {
    const store = await createTestStore();
    const deps = testDeps();
    for (const pts of [10, 7, 7, 3])
      await recordScore(store, { gameId: GAME, nickname: "ZE", points: pts }, deps);
    expect(await localPositionFor(store.db, GAME, 11)).toBe(1);
    expect(await localPositionFor(store.db, GAME, 7)).toBe(4);
    expect(await localPositionFor(store.db, GAME, 1)).toBe(5);
    expect(await localPositionFor(store.db, "11111111-1111-4111-8111-111111111111", 1)).toBe(1);
  });
});
