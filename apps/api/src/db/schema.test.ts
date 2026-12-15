import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestDatabase } from "../test/db";
import { currentContentVersion, nextContentVersion } from "./content-version";
import { devices, gameTypes, games, scores } from "./schema";

const { db, close } = createTestDatabase();
let gameId: string;
let deviceId: string;

beforeAll(async () => {
  await db.insert(gameTypes).values({ id: "teste", name: "Tipo de teste", schemaVersion: 1 });
  const [game] = await db
    .insert(games)
    .values({
      slug: "jogo-teste",
      typeId: "teste",
      title: "Jogo de teste",
      version: await nextContentVersion(db),
    })
    .returning();
  const [device] = await db
    .insert(devices)
    .values({ name: "Tablet de teste", tokenHash: "hash-teste" })
    .returning();
  if (!game || !device) throw new Error("falha no preparo");
  gameId = game.id;
  deviceId = device.id;
});

afterAll(close);

const score = (id: string, nickname = "LUANA", points = 10) => ({
  id,
  gameId,
  deviceId,
  nickname,
  points,
  playedAt: new Date("2026-12-14T18:00:00Z"),
});

describe("scores", () => {
  it("reenvio do mesmo UUID não duplica (ON CONFLICT DO NOTHING)", async () => {
    const id = "6f1c1f0e-3a3b-4c5d-9e8f-0a1b2c3d4e5f";
    const first = await db
      .insert(scores)
      .values(score(id))
      .onConflictDoNothing()
      .returning({ id: scores.id });
    const again = await db
      .insert(scores)
      .values(score(id))
      .onConflictDoNothing()
      .returning({ id: scores.id });
    expect(first).toHaveLength(1);
    expect(again).toHaveLength(0);
    const rows = await db.select().from(scores).where(eq(scores.id, id));
    expect(rows).toHaveLength(1);
  });

  it("o banco recusa apelido fora do formato e pontuação negativa", async () => {
    await expect(
      db.insert(scores).values(score("1a2b3c4d-1a2b-4c3d-8e9f-a1b2c3d4e5f6", "luana")),
    ).rejects.toThrow();
    await expect(
      db.insert(scores).values(score("2a2b3c4d-1a2b-4c3d-8e9f-a1b2c3d4e5f6", "LUA", -1)),
    ).rejects.toThrow();
  });

  it("não deixa apagar um jogo que tem pontuações (sem CASCADE)", async () => {
    await expect(db.delete(games).where(eq(games.id, gameId))).rejects.toThrow();
  });

  it("a consulta do ranking usa o índice parcial", async () => {
    const plan = await db.transaction(async (tx) => {
      await tx.execute(sql`set local enable_seqscan = off`);
      return tx.execute(
        sql`explain select nickname, points from scores where game_id = ${gameId} and hidden_at is null order by points desc, played_at asc limit 50`,
      );
    });
    expect(JSON.stringify(plan.rows)).toContain("scores_ranking_idx");
  });
});

describe("versão do conteúdo", () => {
  it("sobe de um em um", async () => {
    const before = await currentContentVersion(db);
    expect(await nextContentVersion(db)).toBe(before + 1);
    expect(await nextContentVersion(db)).toBe(before + 2);
    expect(await currentContentVersion(db)).toBe(before + 2);
  });
});
