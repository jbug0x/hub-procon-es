import type { SyncOutcome } from "./engine";

export type PillTone = "ok" | "warn" | "off" | "bad";

/** Resumo curto para o selo da faixa do hub (o texto completo vem de `syncStatusText`). */
export function syncPill(outcome: SyncOutcome | null): { label: string; tone: PillTone } {
  if (!outcome) return { label: "Sincronizando…", tone: "off" };
  switch (outcome.status) {
    case "ok":
      return outcome.partial
        ? { label: "Sincronizado em parte", tone: "warn" }
        : { label: "Sincronizado", tone: "ok" };
    case "offline":
      return { label: "Sem conexão", tone: "off" };
    case "throttled":
      return { label: "API ocupada", tone: "warn" };
    case "error":
      return { label: "Erro no tablet", tone: "bad" };
    case "unauthorized":
      return { label: "Tablet sem acesso", tone: "bad" };
  }
}
