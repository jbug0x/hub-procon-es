import { randomUUID } from "node:crypto";

import { adminScoreSchema, auditEntrySchema, syncContentResponseSchema } from "@hub/shared";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { currentContentVersion } from "../../db/content-version";
import { createTestApp } from "../../test/app";
import { insertGame, loginAs, registerTablet } from "../../test/fixtures";

const { app, db, close } = createTestApp();
afterAll(close);

type Headers = Record<string, string>;
const req = (method: "GET" | "POST", url: string, headers: Headers) =>
  app.inject({ method, url, headers });
const list = async (headers: Headers, gameId: string, hidden = false) =>
  z
    .array(adminScoreSchema)
    .parse((await req("GET", `/admin/games/${gameId}/scores?hidden=${hidden}`, headers)).json());

/** Tablet novo com pontuações enviadas pela sincronização de verdade. */
async function tabletWithScores(gameId: string, adminId: string, points: number[]) {
  const tablet = await registerTablet(db, adminId, `Tablet ${randomUUID().slice(0, 4)}`);
  const sent = points.map((p, i) => ({
    id: randomUUID(),
    gameId,
    nickname: ["ANA", "BIA", "CAU", "DUDA"][i % 4],
    points: p,
    playedAt: new Date(Date.UTC(2026, 11, 1, 10, i)).toISOString(),
  }));
  const res = await app.inject({
    method: "POST",
    url: "/sync/scores",
    headers: { authorization: `Bearer ${tablet.token}` },
    payload: { scores: sent },
  });
  expect(res.statusCode).toBe(200);
  const content = async (since: number) =>
    syncContentResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `/sync/content?since=${since}`,
          headers: { authorization: `Bearer ${tablet.token}` },
        })
      ).json(),
    );
  return { ids: sent.map((s) => s.id), content };
}

describe("moderação do ranking (ADR 0010)", () => {
  it("lista o ranking do jogo com o nome do tablet", async () => {
    const admin = await loginAs(app, db, "admin");
    const viewer = await loginAs(app, db, "viewer");
    const game = await insertGame(db);
    await tabletWithScores(game.id, admin.user.id, [3, 9, 5]);
    const rows = await list(viewer.headers, game.id);
    expect(rows.map((r) => r.points)).toEqual([9, 5, 3]);
    expect(rows[0]?.deviceName).toMatch(/^Tablet /);
    // Observador: o dia, sem a hora (10:0x UTC = 07:0x em Brasília, mesmo dia).
    expect(rows[0]).toMatchObject({ playedOn: "2026-12-01", playedAt: null });
    expect((await list(admin.headers, game.id))[0]?.playedAt).toMatch(/^2026-12-01T10:/);
    expect(
      (await req("GET", `/admin/games/${randomUUID()}/scores`, viewer.headers)).statusCode,
    ).toBe(404);
  });

  it("observador não oculta; editor oculta e reexibe, com auditoria", async () => {
    const admin = await loginAs(app, db, "admin");
    const editor = await loginAs(app, db, "editor");
    const viewer = await loginAs(app, db, "viewer");
    const game = await insertGame(db);
    const { ids } = await tabletWithScores(game.id, admin.user.id, [7]);
    const id = ids[0] ?? "";

    expect((await req("POST", `/admin/scores/${id}/hide`, viewer.headers)).statusCode).toBe(403);
    expect((await req("POST", `/admin/scores/${id}/hide`, {})).statusCode).toBe(401);

    const hidden = await req("POST", `/admin/scores/${id}/hide`, editor.headers);
    expect(hidden.statusCode).toBe(200);
    expect(adminScoreSchema.parse(hidden.json())).toMatchObject({ hiddenBy: editor.username });
    expect(await list(editor.headers, game.id)).toEqual([]);
    expect((await list(editor.headers, game.id, true)).map((r) => r.id)).toEqual([id]);
    // Login de quem ocultou: o editor vê; o observador não.
    expect((await list(editor.headers, game.id, true))[0]?.hiddenBy).toBe(editor.username);
    expect((await list(viewer.headers, game.id, true))[0]).toMatchObject({ id, hiddenBy: null });
    // Some também do ranking "Geral" que os tablets consultam.
    expect((await req("POST", `/admin/scores/${id}/hide`, editor.headers)).statusCode).toBe(409);

    expect((await req("POST", `/admin/scores/${id}/unhide`, editor.headers)).statusCode).toBe(200);
    expect((await list(editor.headers, game.id)).map((r) => r.id)).toEqual([id]);
    expect((await req("POST", `/admin/scores/${id}/unhide`, editor.headers)).statusCode).toBe(409);

    const audit = z
      .array(auditEntrySchema)
      .parse((await req("GET", "/admin/audit?limit=200", admin.headers)).json())
      .filter((e) => e.entityId === id)
      .map((e) => e.action);
    expect(audit).toEqual(expect.arrayContaining(["ocultar_pontuacao", "reexibir_pontuacao"]));
  });

  it("a sincronização avisa só o tablet dono, depois da versão dele", async () => {
    const admin = await loginAs(app, db, "admin");
    const game = await insertGame(db);
    const mine = await tabletWithScores(game.id, admin.user.id, [4, 6]);
    const other = await tabletWithScores(game.id, admin.user.id, [5]);
    const before = await currentContentVersion(db);
    const [first, second] = mine.ids;

    await req("POST", `/admin/scores/${first}/hide`, admin.headers);
    const v1 = await currentContentVersion(db);
    expect(v1).toBeGreaterThan(before);

    expect((await mine.content(before)).moderation).toEqual([{ scoreId: first, hidden: true }]);
    expect((await other.content(before)).moderation).toEqual([]);
    // Já sincronizado depois de ocultar: nada novo.
    expect((await mine.content(v1)).moderation).toEqual([]);

    await req("POST", `/admin/scores/${first}/unhide`, admin.headers);
    await req("POST", `/admin/scores/${second}/hide`, admin.headers);
    expect(
      (await mine.content(v1)).moderation.sort((a, b) => Number(a.hidden) - Number(b.hidden)),
    ).toEqual([
      { scoreId: first, hidden: false },
      { scoreId: second, hidden: true },
    ]);

    // Reset (tablet à frente do servidor): vem o estado de todas as moderadas dele.
    const reset = await mine.content(1_000_000_000);
    expect(reset.reset).toBe(true);
    expect(reset.moderation).toHaveLength(2);
  });

  it("pontuação inexistente: 404", async () => {
    const admin = await loginAs(app, db, "admin");
    expect(
      (await req("POST", `/admin/scores/${randomUUID()}/hide`, admin.headers)).statusCode,
    ).toBe(404);
  });
});
