import { describe, expect, it } from "vitest";

import { menuFor } from "./menu";

const labels = (role: Parameters<typeof menuFor>[0]) => menuFor(role).map((m) => m.label);

describe("menu por perfil", () => {
  it("admin vê tudo", () => {
    expect(labels("admin")).toEqual([
      "Início",
      "Jogos",
      "Ranking",
      "Estatísticas",
      "Tablets",
      "Usuários",
      "Auditoria",
    ]);
  });

  it.each(["editor", "viewer"] as const)("%s não vê tablets, usuários nem auditoria", (role) => {
    expect(labels(role)).toEqual(["Início", "Jogos", "Ranking", "Estatísticas"]);
  });
});
