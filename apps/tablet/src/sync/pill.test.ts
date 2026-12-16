import { describe, expect, it } from "vitest";

import { syncPill } from "./pill";

const ok = {
  status: "ok" as const,
  scores: { accepted: 0, rejected: 0 },
  events: { accepted: 0, rejected: 0 },
  contentVersion: 1,
  assets: { downloaded: 0, pending: 0 },
  partial: false,
};

describe("selo de sincronização do hub", () => {
  it.each([
    [null, "Sincronizando…", "off"],
    [ok, "Sincronizado", "ok"],
    [{ ...ok, partial: true }, "Sincronizado em parte", "warn"],
    [{ status: "offline" as const }, "Sem conexão", "off"],
    [{ status: "throttled" as const }, "API ocupada", "warn"],
    [{ status: "error" as const }, "Erro no tablet", "bad"],
    [{ status: "unauthorized" as const, error: "tablet_desativado" }, "Tablet sem acesso", "bad"],
  ])("%o → %s", (outcome, label, tone) => {
    expect(syncPill(outcome)).toEqual({ label, tone });
  });
});
