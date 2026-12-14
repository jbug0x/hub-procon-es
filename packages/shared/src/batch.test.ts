import { describe, expect, it } from "vitest";

import { splitBatch } from "./batch";
import { scoreInputSchema } from "./schemas/sync";

const id = "6f1c1f0e-3a3b-4c5d-9e8f-0a1b2c3d4e5f";
const gameId = "0b8e5c3a-1d2f-4a6b-8c9d-1e2f3a4b5c6d";
const good = { id, gameId, nickname: "LUANA", points: 12, playedAt: "2026-12-14T15:00:00-03:00" };

describe("splitBatch", () => {
  it("separa itens válidos dos inválidos sem derrubar o lote", () => {
    const badId = "1a2b3c4d-1a2b-4c3d-8e9f-a1b2c3d4e5f6";
    const result = splitBatch(
      [good, { ...good, id: badId, points: -1 }, { lixo: true }, null, "x"],
      scoreInputSchema,
    );
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0]?.id).toBe(id);
    expect(result.invalidIds).toEqual([badId]);
  });
});

describe("scoreInputSchema", () => {
  it("exige data com fuso", () => {
    expect(scoreInputSchema.safeParse({ ...good, playedAt: "2026-12-14 15:00" }).success).toBe(
      false,
    );
  });
  it("rejeita pontuação fracionada ou absurda", () => {
    expect(scoreInputSchema.safeParse({ ...good, points: 1.5 }).success).toBe(false);
    expect(scoreInputSchema.safeParse({ ...good, points: 10_000_000 }).success).toBe(false);
  });
});
