import { describe, expect, it } from "vitest";

import { freeSlug, slugify } from "./slug";

describe("slug do jogo", () => {
  it.each([
    ["Quiz da Melhor Idade", "quiz-da-melhor-idade"],
    ["Ação & Reação: CDC!", "acao-reacao-cdc"],
    ["  --  ", "jogo"],
  ])("%s → %s", (title, slug) => expect(slugify(title)).toBe(slug));

  it("não repete slug existente", () => {
    expect(freeSlug("quiz", new Set())).toBe("quiz");
    expect(freeSlug("quiz", new Set(["quiz", "quiz-2"]))).toBe("quiz-3");
  });
});
