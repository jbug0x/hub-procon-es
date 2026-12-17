/**
 * Regras do quiosque (ADR 0009), sem nada de tela, para dar para testar.
 *
 * - Inatividade: sem toque por `IDLE_MS`, o app volta ao hub (e, em manutenção, volta a fixar).
 * - Gesto escondido: `SECRET_TAPS` toques na marca do cabeçalho em até `SECRET_WINDOW_MS`.
 * - PIN: depois de `PIN_MAX_TRIES` erros seguidos, espera `PIN_LOCK_MS` para tentar de novo.
 */
export const IDLE_MS = 2 * 60_000;
export const SECRET_TAPS = 5;
export const SECRET_WINDOW_MS = 3000;
export const PIN_MAX_TRIES = 5;
export const PIN_LOCK_MS = 60_000;

type Now = () => number;

/** Chama `onIdle` depois de `timeoutMs` sem `poke()`. Uma vez por período parado. */
export function createIdleTimer(timeoutMs: number, onIdle: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const poke = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onIdle();
    }, timeoutMs);
  };
  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  poke();
  return { poke, stop };
}

/** Conta toques seguidos; `tap()` devolve true no toque que completa a sequência. */
export function createSecretTap(
  taps = SECRET_TAPS,
  windowMs = SECRET_WINDOW_MS,
  now: Now = Date.now,
) {
  let times: number[] = [];
  return {
    tap(): boolean {
      const t = now();
      times = [...times.filter((x) => t - x <= windowMs), t];
      if (times.length >= taps) {
        times = [];
        return true;
      }
      return false;
    },
  };
}

/** Limite de tentativas de PIN (só em memória: reiniciar o app exige sair da fixação). */
export function createPinGuard(
  maxTries = PIN_MAX_TRIES,
  lockMs = PIN_LOCK_MS,
  now: Now = Date.now,
) {
  let fails = 0;
  let lockedUntil = 0;
  return {
    /** 0 = pode tentar; senão, milissegundos até liberar. */
    waitMs(): number {
      return Math.max(0, lockedUntil - now());
    },
    fail(): void {
      fails += 1;
      if (fails >= maxTries) {
        fails = 0;
        lockedUntil = now() + lockMs;
      }
    },
    succeed(): void {
      fails = 0;
      lockedUntil = 0;
    },
  };
}
