import {
  adminContentItemSchema,
  adminGameDetailSchema,
  adminGameSchema,
  auditEntrySchema,
} from "@hub/shared";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { currentContentVersion } from "../../db/content-version";
import { gameContent } from "../../db/schema";
import { createTestApp } from "../../test/app";
import { loginAs } from "../../test/fixtures";

const { app, db, close } = createTestApp();
afterAll(close);

type Headers = Record<string, string>;
type Method = "GET" | "POST" | "PATCH" | "PUT";
const req = (method: Method, url: string, headers: Headers, payload?: object) =>
  app.inject({ method, url, headers, ...(payload ? { payload } : {}) });

const question = (n: number) => ({
  question: `Pergunta de teste número ${n}?`,
  options: ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"],
  correct: n % 4,
  explanation: "Explicação de teste com tamanho suficiente.",
});

async function newQuiz(headers: Headers, title = "Quiz de Teste") {
  const res = await req("POST", "/admin/games", headers, { typeId: "quiz", title });
  expect(res.statusCode).toBe(201);
  return adminGameSchema.parse(res.json());
}
const detail = async (headers: Headers, id: string) =>
  adminGameDetailSchema.parse((await req("GET", `/admin/games/${id}`, headers)).json());
const audit = async (headers: Headers) =>
  z.array(auditEntrySchema).parse((await req("GET", "/admin/audit?limit=200", headers)).json());

describe("jogos no painel", () => {
  it("admin cria jogo oculto, com slug sem repetir e auditoria", async () => {
    const admin = await loginAs(app, db, "admin");
    const before = await currentContentVersion(db);
    const a = await newQuiz(admin.headers, "Quiz da Feira");
    const b = await newQuiz(admin.headers, "Quiz da Feira");
    expect(a).toMatchObject({
      status: "hidden",
      typeId: "quiz",
      activeItems: 0,
      slug: "quiz-da-feira",
    });
    expect(b.slug).toBe("quiz-da-feira-2");
    expect(await currentContentVersion(db)).toBeGreaterThan(before);
    expect(
      (await audit(admin.headers)).some((e) => e.action === "criar_jogo" && e.entityId === a.id),
    ).toBe(true);
  });

  it("tipo desconhecido é recusado", async () => {
    const admin = await loginAs(app, db, "admin");
    const res = await req("POST", "/admin/games", admin.headers, {
      typeId: "xadrez",
      title: "Xadrez",
    });
    expect(res.statusCode).toBe(400);
  });

  it("lista separa arquivados", async () => {
    const admin = await loginAs(app, db, "admin");
    const g = await newQuiz(admin.headers, "Quiz Para Arquivar");
    await req("PATCH", `/admin/games/${g.id}`, admin.headers, { status: "archived" });
    const list = z.array(adminGameSchema);
    const open = list.parse((await req("GET", "/admin/games", admin.headers)).json());
    const archived = list.parse(
      (await req("GET", "/admin/games?archived=true", admin.headers)).json(),
    );
    expect(open.some((x) => x.id === g.id)).toBe(false);
    expect(archived.some((x) => x.id === g.id)).toBe(true);
  });
});

describe("permissões (checadas na API)", () => {
  it("observador só vê; editor edita textos e conteúdo, mas não cria nem muda estado", async () => {
    const admin = await loginAs(app, db, "admin");
    const editor = await loginAs(app, db, "editor");
    const viewer = await loginAs(app, db, "viewer");
    const g = await newQuiz(admin.headers);

    expect((await req("GET", "/admin/games", viewer.headers)).statusCode).toBe(200);
    expect((await req("GET", `/admin/games/${g.id}`, viewer.headers)).statusCode).toBe(200);
    expect(
      (await req("PATCH", `/admin/games/${g.id}`, viewer.headers, { title: "Novo" })).statusCode,
    ).toBe(403);
    expect(
      (await req("POST", `/admin/games/${g.id}/content`, viewer.headers, { data: question(1) }))
        .statusCode,
    ).toBe(403);

    expect(
      (await req("POST", "/admin/games", editor.headers, { typeId: "quiz", title: "X do editor" }))
        .statusCode,
    ).toBe(403);
    expect(
      (await req("PATCH", `/admin/games/${g.id}`, editor.headers, { status: "active" })).statusCode,
    ).toBe(403);
    expect(
      (await req("PATCH", `/admin/games/${g.id}`, editor.headers, { sortOrder: 1 })).statusCode,
    ).toBe(403);
    const ok = await req("PATCH", `/admin/games/${g.id}`, editor.headers, {
      title: "Título do editor",
      audience: "idosos",
    });
    expect(ok.statusCode).toBe(200);
    expect(adminGameSchema.parse(ok.json())).toMatchObject({
      title: "Título do editor",
      audience: "idosos",
    });
    expect(
      (await req("POST", `/admin/games/${g.id}/content`, editor.headers, { data: question(1) }))
        .statusCode,
    ).toBe(201);

    expect((await req("GET", "/admin/games", {})).statusCode).toBe(401);
  });

  it("admin muda o estado, com auditoria de antes e depois", async () => {
    const admin = await loginAs(app, db, "admin");
    const g = await newQuiz(admin.headers);
    const res = await req("PATCH", `/admin/games/${g.id}`, admin.headers, { status: "active" });
    expect(adminGameSchema.parse(res.json()).status).toBe("active");
    const entry = (await audit(admin.headers)).find(
      (e) => e.action === "mudar_estado_jogo" && e.entityId === g.id,
    );
    expect(entry?.before).toMatchObject({ status: "hidden" });
    expect(entry?.after).toMatchObject({ status: "active" });
  });

  it("capa precisa ser uma imagem cadastrada", async () => {
    const admin = await loginAs(app, db, "admin");
    const g = await newQuiz(admin.headers);
    const res = await req("PATCH", `/admin/games/${g.id}`, admin.headers, {
      coverAssetId: "11111111-1111-4111-8111-111111111111",
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("perguntas", () => {
  it("valida pelo formato do quiz: 4 alternativas e explicação", async () => {
    const admin = await loginAs(app, db, "admin");
    const g = await newQuiz(admin.headers);
    const bad = { ...question(1), options: ["A", "B", "C"] };
    const res = await req("POST", `/admin/games/${g.id}/content`, admin.headers, { data: bad });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: "conteudo_invalido" });
    const noExpl = { ...question(1), explanation: "" };
    expect(
      (await req("POST", `/admin/games/${g.id}/content`, admin.headers, { data: noExpl }))
        .statusCode,
    ).toBe(400);
  });

  it("cria, edita e arquiva; cada passo gera versão para os tablets", async () => {
    const admin = await loginAs(app, db, "admin");
    const g = await newQuiz(admin.headers);
    const ids: string[] = [];
    for (const n of [1, 2, 3]) {
      const res = await req("POST", `/admin/games/${g.id}/content`, admin.headers, {
        data: question(n),
      });
      ids.push(adminContentItemSchema.parse(res.json()).id);
    }
    expect((await detail(admin.headers, g.id)).activeItems).toBe(3);

    const v1 = await currentContentVersion(db);
    const edited = { ...question(2), question: "Pergunta editada pelo painel?" };
    const put = await req("PUT", `/admin/games/${g.id}/content/${ids[1]}`, admin.headers, {
      data: edited,
    });
    expect(put.statusCode).toBe(200);
    expect(await currentContentVersion(db)).toBeGreaterThan(v1);

    const after = await detail(admin.headers, g.id);
    expect(after.items.map((i) => i.id)).toEqual(ids);
    expect(after.items[1]?.data).toMatchObject({ question: "Pergunta editada pelo painel?" });

    expect(
      (await req("POST", `/admin/games/${g.id}/content/${ids[0]}/archive`, admin.headers))
        .statusCode,
    ).toBe(204);
    const final = await detail(admin.headers, g.id);
    expect(final.items.map((i) => i.id)).toEqual([ids[1], ids[2]]);
    expect(final.activeItems).toBe(2);
    // Nada é apagado: a pergunta arquivada continua no banco.
    const [row] = await db
      .select()
      .from(gameContent)
      .where(eq(gameContent.id, ids[0] ?? ""));
    expect(row?.archivedAt).not.toBeNull();

    // Arquivar de novo ou editar a arquivada: não encontrado.
    expect(
      (await req("POST", `/admin/games/${g.id}/content/${ids[0]}/archive`, admin.headers))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await req("PUT", `/admin/games/${g.id}/content/${ids[0]}`, admin.headers, {
          data: question(1),
        })
      ).statusCode,
    ).toBe(404);

    const actions = (await audit(admin.headers)).map((e) => e.action);
    for (const a of ["criar_conteudo", "alterar_conteudo", "arquivar_conteudo"])
      expect(actions).toContain(a);
  });

  it("item de outro jogo não é alcançável", async () => {
    const admin = await loginAs(app, db, "admin");
    const a = await newQuiz(admin.headers);
    const b = await newQuiz(admin.headers);
    const res = await req("POST", `/admin/games/${a.id}/content`, admin.headers, {
      data: question(1),
    });
    const id = adminContentItemSchema.parse(res.json()).id;
    expect(
      (await req("POST", `/admin/games/${b.id}/content/${id}/archive`, admin.headers)).statusCode,
    ).toBe(404);
  });
});
