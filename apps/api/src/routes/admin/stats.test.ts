import { randomUUID } from "node:crypto";

import { adminStatsSchema } from "@hub/shared";
import { afterAll, describe, expect, it } from "vitest";

import { localDate, resolvePeriod } from "../../services/stats";
import { createTestApp } from "../../test/app";
import { insertGame, loginAs, registerTablet } from "../../test/fixtures";

const { app, db, close } = createTestApp();
afterAll(close);

type Headers = Record<string, string>;
const stats = async (headers: Headers, query: string) => {
  const res = await app.inject({ method: "GET", url: `/admin/stats${query}`, headers });
  return { status: res.statusCode, body: res.json() as unknown };
};

async function send(token: string, url: string, payload: object) {
  const res = await app.inject({
    method: "POST",
    url,
    headers: { authorization: `Bearer ${token}` },
    payload,
  });
  expect(res.statusCode).toBe(200);
}

describe("período das estatísticas", () => {
  it("sem datas: últimos 30 dias até hoje, no fuso local", () => {
    // 02:00 UTC do dia 2 ainda é dia 1 em Brasília (UTC-3).
    const now = new Date("2026-12-02T02:00:00Z");
    expect(localDate(now)).toBe("2026-12-01");
    expect(resolvePeriod({}, now)).toEqual({ from: "2026-11-02", to: "2026-12-01" });
    expect(resolvePeriod({ from: "2026-01-01" }, now)).toEqual({
      from: "2026-01-01",
      to: "2026-01-30",
    });
  });
});

describe("GET /admin/stats", () => {
  it("conta partidas, abandonos, pontuações e recorde (sem ocultadas), por jogo, tablet e dia", async () => {
    const admin = await loginAs(app, db, "admin");
    const viewer = await loginAs(app, db, "viewer");
    const game = await insertGame(db, { title: "Jogo das estatísticas" });
    const tablet = await registerTablet(
      db,
      admin.user.id,
      `Estatística ${randomUUID().slice(0, 4)}`,
    );
    const ev = (kind: "started" | "finished", at: string) => ({
      id: randomUUID(),
      gameId: game.id,
      kind,
      at,
    });
    await send(tablet.token, "/sync/events", {
      events: [
        ev("started", "2020-02-10T13:00:00Z"),
        ev("finished", "2020-02-10T13:05:00Z"),
        ev("started", "2020-02-10T14:00:00Z"), // abandonada
        // 23:30 do dia 11 em Brasília = 02:30 UTC do dia 12.
        ev("started", "2020-02-12T02:30:00Z"),
        ev("finished", "2020-02-12T02:35:00Z"),
        ev("started", "2020-03-05T12:00:00Z"), // fora do período
      ],
    });
    const score = (nickname: string, points: number, at: string) => ({
      id: randomUUID(),
      gameId: game.id,
      nickname,
      points,
      playedAt: at,
    });
    const top = score("TOPO", 30, "2020-02-10T13:05:00Z");
    await send(tablet.token, "/sync/scores", {
      scores: [top, score("ANA", 10, "2020-02-12T02:35:00Z")],
    });
    await app.inject({
      method: "POST",
      url: `/admin/scores/${top.id}/hide`,
      headers: admin.headers,
    });

    const { status, body } = await stats(viewer.headers, "?from=2020-02-01&to=2020-02-29");
    expect(status).toBe(200);
    const s = adminStatsSchema.parse(body);
    expect(s).toMatchObject({ from: "2020-02-01", to: "2020-02-29" });

    const g = s.perGame.find((x) => x.gameId === game.id);
    expect(g).toMatchObject({ started: 3, finished: 2, abandoned: 1, scoresSaved: 2 });
    expect(g?.averagePoints).toBe(20);
    // A maior (30) foi ocultada: o recorde é a maior visível.
    expect(g?.record).toEqual({ points: 10, nickname: "ANA" });

    const d = s.perDevice.find((x) => x.deviceId === tablet.deviceId);
    expect(d).toMatchObject({ started: 3, finished: 2, abandoned: 1, active: true });
    expect(d?.lastSyncAt).not.toBeNull();

    expect(s.perDay).toHaveLength(29);
    const day = (date: string) => s.perDay.find((x) => x.date === date);
    expect(day("2020-02-10")).toMatchObject({ started: 2, finished: 1 });
    expect(day("2020-02-11")).toMatchObject({ started: 1, finished: 1 });
    expect(day("2020-02-12")).toMatchObject({ started: 0, finished: 0 });
    expect(s.totals.started).toBeGreaterThanOrEqual(3);
  });

  it("recusa período invertido ou longo demais, e exige login", async () => {
    const viewer = await loginAs(app, db, "viewer");
    expect((await stats(viewer.headers, "?from=2020-03-01&to=2020-02-01")).status).toBe(400);
    expect((await stats(viewer.headers, "?from=2019-01-01&to=2020-12-31")).status).toBe(400);
    expect((await stats(viewer.headers, "?from=2020-02-30")).status).toBe(400);
    expect((await stats({}, "")).status).toBe(401);
  });
});
