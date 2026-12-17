import { afterEach, describe, expect, it, vi } from "vitest";

import { createIdleTimer, createPinGuard, createSecretTap } from "./rules";

afterEach(() => vi.useRealTimers());

describe("inatividade", () => {
  it("dispara depois do tempo sem toque, e cada toque recomeça a contagem", () => {
    vi.useFakeTimers();
    const onIdle = vi.fn();
    const idle = createIdleTimer(1000, onIdle);
    vi.advanceTimersByTime(900);
    idle.poke();
    vi.advanceTimersByTime(900);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(onIdle).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(onIdle).toHaveBeenCalledTimes(1);
    idle.poke();
    idle.stop();
    vi.advanceTimersByTime(5000);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });
});

describe("gesto escondido", () => {
  it("abre só com 5 toques dentro de 3 s", () => {
    let t = 0;
    const secret = createSecretTap(5, 3000, () => t);
    const results: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      results.push(secret.tap());
      t += 500;
    }
    expect(results).toEqual([false, false, false, false, true]);
  });

  it("toques espaçados demais não contam", () => {
    let t = 0;
    const secret = createSecretTap(5, 3000, () => t);
    const results: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      results.push(secret.tap());
      t += 1000;
    }
    // Na janela de 3 s cabem no máximo 4 toques espaçados de 1 s.
    expect(results.some(Boolean)).toBe(false);
  });
});

describe("tentativas de PIN", () => {
  it("bloqueia 60 s depois de 5 erros e libera depois", () => {
    let t = 0;
    const guard = createPinGuard(5, 60_000, () => t);
    for (let i = 0; i < 4; i++) guard.fail();
    expect(guard.waitMs()).toBe(0);
    guard.fail();
    expect(guard.waitMs()).toBe(60_000);
    t += 59_000;
    expect(guard.waitMs()).toBe(1000);
    t += 1000;
    expect(guard.waitMs()).toBe(0);
  });

  it("acerto zera os erros", () => {
    const guard = createPinGuard(3, 1000, () => 0);
    guard.fail();
    guard.fail();
    guard.succeed();
    guard.fail();
    guard.fail();
    expect(guard.waitMs()).toBe(0);
  });
});
