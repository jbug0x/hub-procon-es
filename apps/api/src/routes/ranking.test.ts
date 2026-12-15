import { randomUUID } from "node:crypto";

import { rankingResponseSchema } from "@hub/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { scores } from "../db/schema";
import { createTestApp } from "../test/app";
import { insertGame, insertUser, registerTablet } from "../test/fixtures";

const { app, db, close } = createTestApp();
let token: string;
let deviceId: string;
let otherDeviceId: string;

beforeAll(async () => {
  const admin = await insertUser(db);
  ({ token, deviceId } = await registerTablet(db, admin.id));
  otherDeviceId = (await registerTablet(db, admin.id, "Outro")).deviceId;
});
afterAll(close);

const addScore = async (
  gameId: string,
  nickname: string,
  points: number,
  playedAt: string,
  device = deviceId,
) => {
  const id = randomUUID();
  await db
    .insert(scores)
    .values({ id, gameId, deviceId: device, nickname, points, playedAt: new Date(playedAt) });
  return id;
};
const getRanking = (gameId: string, query = "") =>
  app.inject({
    method: "GET",
    url: `/ranking/${gameId}${query}`,
    headers: { authorization: `Bearer ${token}` },
  });

describe("GET /ranking/:gameId", () => {
  it("ordena por pontos, empate para quem fez antes, junta todos os tablets", async () => {
    const game = await insertGame(db);
    await addScore(game.id, "ZECA", 21, "2026-12-10T10:00:00Z");
    await addScore(game.id, "LUANA", 27, "2026-12-12T10:00:00Z", otherDeviceId);
    await addScore(game.id, "BIA", 21, "2026-12-09T10:00:00Z");
    await addScore(game.id, "TONHO", 15, "2026-12-11T10:00:00Z");

    const res = await getRanking(game.id);
    expect(res.statusCode).toBe(200);
    const body = rankingResponseSchema.parse(res.json());
    expect(body.entries.map((e) => [e.position, e.nickname, e.points])).toEqual([
      [1, "LUANA", 27],
      [2, "BIA", 21],
      [3, "ZECA", 21],
      [4, "TONHO", 15],
    ]);
  });

  it("não mostra entradas ocultadas pela moderação", async () => {
    const game = await insertGame(db);
    const hidden = await addScore(game.id, "FEIO", 99, "2026-12-10T10:00:00Z");
    await addScore(game.id, "BIA", 10, "2026-12-10T10:00:00Z");
    await db.update(scores).set({ hiddenAt: new Date() }).where(eq(scores.id, hidden));

    const body = rankingResponseSchema.parse((await getRanking(game.id)).json());
    expect(body.entries.map((e) => e.nickname)).toEqual(["BIA"]);
    expect(body.entries[0]?.position).toBe(1);
  });

  it("respeita o limite (padrão 50, máximo 100)", async () => {
    const game = await insertGame(db);
    for (let i = 0; i < 55; i++) await addScore(game.id, "AAA", i, "2026-12-10T10:00:00Z");
    expect(rankingResponseSchema.parse((await getRanking(game.id)).json()).entries).toHaveLength(
      50,
    );
    expect(
      rankingResponseSchema
        .parse((await getRanking(game.id, "?limit=3")).json())
        .entries.map((e) => e.points),
    ).toEqual([54, 53, 52]);
    expect((await getRanking(game.id, "?limit=101")).statusCode).toBe(400);
  });

  it("jogo sem pontuação devolve lista vazia; jogo bloqueado ainda tem ranking", async () => {
    const blocked = await insertGame(db, { status: "blocked" });
    const body = rankingResponseSchema.parse((await getRanking(blocked.id)).json());
    expect(body).toEqual({ gameId: blocked.id, entries: [] });
  });

  it("jogo oculto, arquivado ou inexistente: 404", async () => {
    for (const status of ["hidden", "archived"] as const) {
      const game = await insertGame(db, { status });
      const res = await getRanking(game.id);
      expect(res.statusCode).toBe(404);
      expect(res.json().error).toBe("jogo_nao_encontrado");
    }
    expect((await getRanking(randomUUID())).statusCode).toBe(404);
    expect((await getRanking("nao-e-uuid")).statusCode).toBe(400);
  });

  it("exige token de tablet", async () => {
    const res = await app.inject({ method: "GET", url: `/ranking/${randomUUID()}` });
    expect(res.statusCode).toBe(401);
  });
});
