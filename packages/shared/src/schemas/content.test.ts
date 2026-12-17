import { describe, expect, it } from "vitest";

import { syncGameSchema } from "./content";

const game = {
  id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  slug: "exemplo",
  typeId: "quiz",
  title: "Quiz",
  description: "",
  coverSha256: null,
  status: "active",
  audience: "idosos",
  sortOrder: 0,
  config: {},
  version: 3,
  updatedAt: "2026-12-16T10:00:00.000Z",
};

describe("jogo na sincronização", () => {
  it("aceita os valores conhecidos", () => {
    expect(syncGameSchema.parse(game)).toMatchObject({ status: "active", audience: "idosos" });
  });

  it("valor que este APK não conhece não trava a sincronização", () => {
    // Público novo (versão futura) vira "todos"; estado novo vira "hidden" (some do hub).
    const parsed = syncGameSchema.parse({ ...game, audience: "jovens", status: "rascunho" });
    expect(parsed).toMatchObject({ audience: "todos", status: "hidden" });
  });

  it("API antiga sem o público continua valendo", () => {
    const { audience: _omit, ...old } = game;
    expect(syncGameSchema.parse(old).audience).toBeUndefined();
  });
});
