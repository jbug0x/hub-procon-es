/**
 * Roda a sincronização de tempos em tempos e quando pedido (ex.: app volta para a frente).
 * - Nunca duas ao mesmo tempo, nem depois de `stop()` + `start()` (a trava é da instância).
 * - Um pedido durante uma rodada vira uma rodada logo depois.
 * - Entre o início de duas rodadas passa no mínimo `minGapMs`, venha o pedido de onde vier.
 */
export interface SyncScheduler {
  start(): void;
  stop(): void;
  /** Pede uma rodada agora (ou assim que possível). */
  trigger(): void;
}

export const SYNC_INTERVAL_MS = 60_000;
export const SYNC_MIN_GAP_MS = 20_000;

export function createSyncScheduler<T>(
  run: () => Promise<T>,
  onResult: (result: T) => void,
  { intervalMs = SYNC_INTERVAL_MS, minGapMs = SYNC_MIN_GAP_MS, now = () => Date.now() } = {},
): SyncScheduler {
  let timer: ReturnType<typeof setInterval> | null = null;
  let deferred: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let pending = false;
  let lastStart = -Infinity;

  function schedule() {
    if (timer === null || running || deferred !== null) {
      if (running) pending = true;
      return;
    }
    const wait = lastStart + minGapMs - now();
    if (wait > 0) {
      deferred = setTimeout(() => {
        deferred = null;
        schedule();
      }, wait);
      return;
    }
    void tick();
  }

  async function tick() {
    running = true;
    pending = false;
    lastStart = now();
    try {
      onResult(await run());
    } catch {
      // `run` não deve lançar; se lançar, a próxima rodada tenta de novo.
    } finally {
      running = false;
    }
    if (pending) schedule();
  }

  return {
    start() {
      if (timer !== null) return;
      timer = setInterval(schedule, intervalMs);
      schedule();
    },
    stop() {
      if (timer !== null) clearInterval(timer);
      if (deferred !== null) clearTimeout(deferred);
      timer = null;
      deferred = null;
      pending = false;
    },
    trigger: schedule,
  };
}
