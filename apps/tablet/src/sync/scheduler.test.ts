import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSyncScheduler } from "./scheduler";

function slowRun(ms = 100) {
  const state = { runs: 0, active: 0, maxActive: 0 };
  const run = async () => {
    state.active++;
    state.maxActive = Math.max(state.maxActive, state.active);
    await new Promise((r) => setTimeout(r, ms));
    state.active--;
    return ++state.runs;
  };
  return { state, run };
}

describe("agendador da sincronização", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const opts = { intervalMs: 1000, minGapMs: 300, now: () => Date.now() };

  it("nunca roda duas ao mesmo tempo; pedido durante a rodada vira uma rodada depois", async () => {
    const { state, run } = slowRun();
    const s = createSyncScheduler(run, () => undefined, opts);
    s.start();
    s.trigger();
    s.trigger();
    await vi.advanceTimersByTimeAsync(150);
    expect(state.runs).toBe(1);
    await vi.advanceTimersByTimeAsync(400);
    expect(state.runs).toBe(2);
    expect(state.maxActive).toBe(1);
    s.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(state.runs).toBe(2);
  });

  it("respeita o intervalo mínimo entre rodadas, venha o pedido de onde vier", async () => {
    const { state, run } = slowRun(10);
    const s = createSyncScheduler(run, () => undefined, opts);
    s.start();
    await vi.advanceTimersByTimeAsync(20);
    s.trigger();
    s.trigger();
    await vi.advanceTimersByTimeAsync(200);
    expect(state.runs).toBe(1);
    await vi.advanceTimersByTimeAsync(150);
    expect(state.runs).toBe(2);
    s.stop();
  });

  it("parar e voltar com uma rodada em andamento não cria uma segunda em paralelo", async () => {
    const { state, run } = slowRun(500);
    const s = createSyncScheduler(run, () => undefined, opts);
    s.start();
    await vi.advanceTimersByTimeAsync(10);
    s.stop();
    s.start();
    await vi.advanceTimersByTimeAsync(400);
    expect(state.maxActive).toBe(1);
    expect(state.runs).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(state.runs).toBe(1);
    s.stop();
  });
});
