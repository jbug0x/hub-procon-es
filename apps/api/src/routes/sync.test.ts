import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { syncBatchResponseSchema, syncContentResponseSchema } from "@hub/shared";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sha256 } from "../auth/tokens";
import { currentContentVersion, withContentVersion } from "../db/content-version";
import { assets, devices, games, playEvents, scores } from "../db/schema";
import { createTestApp } from "../test/app";
import { TEST_ASSETS_DIR } from "../test/assets-dir";
import { insertContent, insertGame, insertUser, registerTablet } from "../test/fixtures";

const { app, db, close } = createTestApp();
let token: string;
let deviceId: string;
let gameId: string;

beforeAll(async () => {
  const admin = await insertUser(db);
  ({ token, deviceId } = await registerTablet(db, admin.id));
  gameId = (await insertGame(db)).id;
});
afterAll(close);

const auth = () => ({ authorization: `Bearer ${token}` });
const score = (over: Record<string, unknown> = {}) => ({
  id: randomUUID(),
  gameId,
  nickname: "luana",
  points: 12,
  playedAt: "2026-12-15T10:00:00-03:00",
  ...over,
});
const postScores = async (list: unknown[]) => {
  const res = await app.inject({
    method: "POST",
    url: "/sync/scores",
    headers: auth(),
    payload: { scores: list },
  });
  return {
    status: res.statusCode,
    body: res.statusCode === 200 ? syncBatchResponseSchema.parse(res.json()) : res.json(),
  };
};

describe("POST /sync/scores", () => {
  it("grava o lote com o apelido normalizado e o tablet do token", async () => {
    const s = score();
    const { status, body } = await postScores([s]);
    expect(status).toBe(200);
    expect(body).toEqual({ accepted: [s.id], rejected: [] });
    const [row] = await db.select().from(scores).where(eq(scores.id, s.id));
    expect(row).toMatchObject({ nickname: "LUANA", points: 12, deviceId, gameId });
  });

  it("reenvio não duplica e volta como aceito", async () => {
    const s = score();
    await postScores([s]);
    const { body } = await postScores([s, s]);
    expect(body).toEqual({ accepted: [s.id], rejected: [] });
    expect(await db.select().from(scores).where(eq(scores.id, s.id))).toHaveLength(1);
  });

  it("rejeita item a item sem derrubar o lote", async () => {
    const ok = score();
    const blocked = score({ nickname: "P0RR4" });
    const badNick = score({ nickname: "LUANAS" });
    const badData = score({ points: -5 });
    const noGame = score({ gameId: randomUUID() });
    const { body } = await postScores([
      ok,
      blocked,
      badNick,
      badData,
      noGame,
      { lixo: true },
      null,
    ]);
    expect(body.accepted).toEqual([ok.id]);
    expect(body.rejected).toEqual(
      expect.arrayContaining([
        { id: blocked.id, reason: "apelido_bloqueado" },
        { id: badNick.id, reason: "apelido_invalido" },
        { id: badData.id, reason: "dados_invalidos" },
        { id: noGame.id, reason: "jogo_inexistente" },
      ]),
    );
    expect(body.rejected).toHaveLength(4);
    const stored = await db
      .select({ id: scores.id })
      .from(scores)
      .where(inArray(scores.id, [blocked.id, badNick.id, badData.id, noGame.id]));
    expect(stored).toHaveLength(0);
  });

  it("aceita pontuação de jogo arquivado (nada se perde)", async () => {
    const archived = await insertGame(db, { status: "archived" });
    const s = score({ gameId: archived.id });
    expect((await postScores([s])).body).toEqual({ accepted: [s.id], rejected: [] });
  });

  it("lote vazio responde vazio; lote acima de 200 é 400", async () => {
    expect((await postScores([])).body).toEqual({ accepted: [], rejected: [] });
    expect((await postScores(Array.from({ length: 201 }, () => score()))).status).toBe(400);
  });

  it("exige token de tablet", async () => {
    const res = await app.inject({ method: "POST", url: "/sync/scores", payload: { scores: [] } });
    expect(res.statusCode).toBe(401);
  });

  it("marca a hora da última sincronização do tablet", async () => {
    await db.update(devices).set({ lastSyncAt: null }).where(eq(devices.id, deviceId));
    await postScores([]);
    const [row] = await db.select().from(devices).where(eq(devices.id, deviceId));
    expect(row?.lastSyncAt).toBeInstanceOf(Date);
  });
});

describe("POST /sync/events", () => {
  it("grava eventos de forma idempotente e rejeita tipo inválido", async () => {
    const ev = { id: randomUUID(), gameId, kind: "started", at: "2026-12-15T10:00:00Z" };
    const bad = { ...ev, id: randomUUID(), kind: "desconhecido" };
    const send = () =>
      app.inject({
        method: "POST",
        url: "/sync/events",
        headers: auth(),
        payload: { events: [ev, bad] },
      });
    const first = syncBatchResponseSchema.parse((await send()).json());
    const again = syncBatchResponseSchema.parse((await send()).json());
    expect(first).toEqual({
      accepted: [ev.id],
      rejected: [{ id: bad.id, reason: "dados_invalidos" }],
    });
    expect(again).toEqual(first);
    expect(await db.select().from(playEvents).where(eq(playEvents.id, ev.id))).toHaveLength(1);
  });
});

describe("GET /sync/content", () => {
  const getContent = async (since: number) => {
    const res = await app.inject({
      method: "GET",
      url: `/sync/content?since=${since}`,
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    return syncContentResponseSchema.parse(res.json());
  };

  it("envia só o que mudou depois da versão pedida", async () => {
    const before = await currentContentVersion(db);
    const game = await insertGame(db, { title: "Quiz novo" });
    const hidden = await insertGame(db, { status: "hidden", audience: "idosos" });
    const item = await insertContent(db, game.id);
    const old = await insertContent(db, game.id, { archivedAt: new Date() });

    const delta = await getContent(before);
    expect(delta.version).toBe(await currentContentVersion(db));
    expect(delta.games.map((g) => g.id).sort()).toEqual([game.id, hidden.id].sort());
    expect(delta.games.find((g) => g.id === hidden.id)?.status).toBe("hidden");
    // Público vai junto; sem escolher, é "todos".
    expect(delta.games.find((g) => g.id === hidden.id)?.audience).toBe("idosos");
    expect(delta.games.find((g) => g.id === game.id)?.audience).toBe("todos");
    expect(delta.content.map((c) => [c.id, c.archived])).toEqual(
      expect.arrayContaining([
        [item.id, false],
        [old.id, true],
      ]),
    );
    expect(delta.content).toHaveLength(2);

    const nothing = await getContent(delta.version);
    expect(nothing.games).toEqual([]);
    expect(nothing.content).toEqual([]);
    expect(nothing.version).toBe(delta.version);

    // Mudou o estado do jogo: só ele volta.
    await withContentVersion(db, (tx, version) =>
      tx.update(games).set({ status: "blocked", version }).where(eq(games.id, game.id)),
    );
    const changed = await getContent(delta.version);
    expect(changed.games.map((g) => [g.id, g.status])).toEqual([[game.id, "blocked"]]);
    expect(changed.content).toEqual([]);
  });

  it("since=0 traz tudo, com o manifesto de imagens", async () => {
    const all = await getContent(0);
    expect(all.games.some((g) => g.id === gameId)).toBe(true);
    expect(Array.isArray(all.assets)).toBe(true);
  });

  it("since inválido é 400", async () => {
    const res = await app.inject({ method: "GET", url: "/sync/content?since=-1", headers: auth() });
    expect(res.statusCode).toBe(400);
  });
});

describe("GET /assets/:sha256", () => {
  it("entrega a imagem com cache eterno", async () => {
    const bytes = Buffer.from(`imagem-${randomUUID()}`);
    const hash = sha256(bytes.toString());
    writeFileSync(join(TEST_ASSETS_DIR, hash), bytes);
    await db
      .insert(assets)
      .values({ sha256: hash, filename: "capa.png", mime: "image/png", size: bytes.length });

    const res = await app.inject({ method: "GET", url: `/assets/${hash}`, headers: auth() });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.headers["cache-control"]).toContain("immutable");
    expect(res.rawPayload.equals(bytes)).toBe(true);
  });

  it("404 para imagem desconhecida ou sem arquivo; 400 para hash inválido", async () => {
    const missing = sha256(randomUUID());
    expect(
      (await app.inject({ method: "GET", url: `/assets/${missing}`, headers: auth() })).statusCode,
    ).toBe(404);
    await db
      .insert(assets)
      .values({ sha256: missing, filename: "x.png", mime: "image/png", size: 10 });
    expect(
      (await app.inject({ method: "GET", url: `/assets/${missing}`, headers: auth() })).statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: "GET", url: "/assets/..%2F..%2Fetc", headers: auth() }))
        .statusCode,
    ).toBe(400);
  });
});

describe("pontos da revisão de sincronização", () => {
  it("UUID já gravado por OUTRO tablet volta como id_conflitante (não some em silêncio)", async () => {
    const admin = await insertUser(db);
    const other = await registerTablet(db, admin.id, "Outro tablet");
    const s = score();
    const fromOther = await app.inject({
      method: "POST",
      url: "/sync/scores",
      headers: { authorization: `Bearer ${other.token}` },
      payload: { scores: [s] },
    });
    expect(syncBatchResponseSchema.parse(fromOther.json()).accepted).toEqual([s.id]);

    const { body } = await postScores([{ ...s, points: 99 }]);
    expect(body).toEqual({ accepted: [], rejected: [{ id: s.id, reason: "id_conflitante" }] });
    const [row] = await db.select().from(scores).where(eq(scores.id, s.id));
    expect(row).toMatchObject({ deviceId: other.deviceId, points: 12 });
  });

  it("item recusado pelo banco não trava o lote: os outros são gravados", async () => {
    // Simula uma restrição futura que o Zod não conhece.
    await db.execute(
      sql`alter table scores add constraint teste_rejeita_777 check (points <> 777)`,
    );
    try {
      const ok1 = score();
      const bad = score({ points: 777 });
      const ok2 = score();
      const { status, body } = await postScores([ok1, bad, ok2]);
      expect(status).toBe(200);
      expect(body.accepted.sort()).toEqual([ok1.id, ok2.id].sort());
      expect(body.rejected).toEqual([{ id: bad.id, reason: "erro_gravacao" }]);
    } finally {
      await db.execute(sql`alter table scores drop constraint teste_rejeita_777`);
    }
  });

  it("tablet à frente do servidor (backup restaurado) recebe tudo com reset", async () => {
    const version = await currentContentVersion(db);
    const res = await app.inject({
      method: "GET",
      url: `/sync/content?since=${version + 1000}`,
      headers: auth(),
    });
    const body = syncContentResponseSchema.parse(res.json());
    expect(body.reset).toBe(true);
    expect(body.version).toBe(version);
    expect(body.games.some((g) => g.id === gameId)).toBe(true);
  });

  it("leitura durante uma escrita não publica a versão antes dos dados", async () => {
    const before = await currentContentVersion(db);
    let release!: () => void;
    const hold = new Promise<void>((resolve) => (release = resolve));
    let wrote!: () => void;
    const written = new Promise<void>((resolve) => (wrote = resolve));

    // Escritor: pega a versão, grava o jogo e fica parado antes do commit.
    const writer = withContentVersion(db, async (tx, version) => {
      await tx
        .insert(games)
        .values({ slug: `corrida-${version}`, typeId: "teste", title: "Corrida", version });
      wrote();
      await hold;
      return version;
    });
    await written;

    // Leitor no meio: não pode ver a versão nova sem o jogo.
    const during = syncContentResponseSchema.parse(
      (
        await app.inject({ method: "GET", url: `/sync/content?since=${before}`, headers: auth() })
      ).json(),
    );
    expect(during.version).toBe(before);
    expect(during.games).toEqual([]);

    release();
    const version = await writer;
    const after = syncContentResponseSchema.parse(
      (
        await app.inject({
          method: "GET",
          url: `/sync/content?since=${during.version}`,
          headers: auth(),
        })
      ).json(),
    );
    expect(after.version).toBe(version);
    expect(after.games.map((g) => g.slug)).toEqual([`corrida-${version}`]);
  });
});
