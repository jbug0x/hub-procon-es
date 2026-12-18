import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { createApiClient } from "../api/client";
import type { Store } from "../db/client";
import { assetFiles, secureStore, sha256Bytes } from "../device/native";
import { type SyncOutcome, syncOnce } from "./engine";
import { createSyncScheduler, type SyncScheduler } from "./scheduler";

/** Sem acesso (401/403): tenta de novo só a cada 15 min (o painel pode reativar). */
export const UNAUTHORIZED_RETRY_MS = 15 * 60_000;

export interface SyncState {
  outcome: SyncOutcome | null;
  at: Date | null;
  /** Pede uma rodada agora (ex.: ao terminar uma partida). */
  trigger: () => void;
}

/**
 * Usado uma vez só, no `App` (que nunca desmonta): sincroniza a cada minuto e sempre
 * que o app volta para a frente, independente da tela aberta.
 */
export function useSync(
  store: Store | null,
  apiUrl: string | null,
  /** Muda a cada troca de servidor: recomeça do zero, mesmo com o mesmo endereço. */
  generation = 0,
): SyncState {
  const [last, setLast] = useState<{ outcome: SyncOutcome; at: Date } | null>(null);
  const scheduler = useRef<SyncScheduler | null>(null);

  useEffect(() => {
    if (!store || !apiUrl) return;
    let cancelled = false;
    let blockedUntil = 0;
    let lastBlocked: SyncOutcome | null = null;

    const run = async (): Promise<SyncOutcome> => {
      if (lastBlocked && Date.now() < blockedUntil) return lastBlocked;
      const token = await secureStore.get("hub.deviceToken");
      const outcome: SyncOutcome = token
        ? await syncOnce({
            store,
            api: createApiClient({ baseUrl: apiUrl, token }),
            files: assetFiles,
            sha256Bytes,
            now: () => new Date(),
          })
        : { status: "unauthorized", error: "sem_token" };
      if (outcome.status === "unauthorized") {
        lastBlocked = outcome;
        blockedUntil = Date.now() + UNAUTHORIZED_RETRY_MS;
      } else {
        lastBlocked = null;
      }
      return outcome;
    };

    const s = createSyncScheduler(run, (outcome) => {
      if (!cancelled) setLast({ outcome, at: new Date() });
    });
    scheduler.current = s;
    s.start();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") s.trigger();
    });
    return () => {
      cancelled = true;
      s.stop();
      sub.remove();
      scheduler.current = null;
    };
  }, [store, apiUrl, generation]);

  return {
    outcome: last?.outcome ?? null,
    at: last?.at ?? null,
    trigger: () => scheduler.current?.trigger(),
  };
}
