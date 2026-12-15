import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestDatabase } from "../test/db";
import { currentContentVersion, withContentVersion } from "./content-version";
import { insertGame } from "../test/fixtures";
import { devices, games, scores } from "./schema";

const { db, close } = createTestDatabase();
let gameId: string;
let deviceId: string;

beforeAll(async () => {
  const game = await insertGame(db);
  const [device] = await db
    .insert(devices)
    .values({ name: "Tablet de teste", tokenHash: `hash-${game.id}` })
    .returning();
  if (!device) throw new Error("falha no preparo");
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
    const id = randomUUID();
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
    await expect(db.insert(scores).values(score(randomUUID(), "luana"))).rejects.toThrow();
    await expect(db.insert(scores).values(score(randomUUID(), "LUA", -1))).rejects.toThrow();
  });

  it("não deixa apagar um jogo que tem pontuações (sem CASCADE)", async () => {
    const game = await insertGame(db);
    await db.insert(scores).values({ ...score(randomUUID()), gameId: game.id });
    await expect(db.delete(games).where(eq(games.id, game.id))).rejects.toThrow();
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
    expect(await withContentVersion(db, async (_tx, v) => v)).toBe(before + 1);
    expect(await withContentVersion(db, async (_tx, v) => v)).toBe(before + 2);
    expect(await currentContentVersion(db)).toBe(before + 2);
  });
});
