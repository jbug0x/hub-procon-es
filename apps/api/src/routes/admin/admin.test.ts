import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  adminDeviceSchema,
  adminUserSchema,
  assetSchema,
  auditEntrySchema,
  registrationCodeResponseSchema,
} from "@hub/shared";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { sha256 } from "../../auth/tokens";
import { sha256Hex } from "../../services/assets";
import { createTestApp } from "../../test/app";
import { TEST_ASSETS_DIR } from "../../test/assets-dir";
import { fakePng, loginAs, multipartFile, TEST_PASSWORD } from "../../test/fixtures";

const { app, db, close } = createTestApp();
afterAll(close);

type Headers = Record<string, string>;
const req = (method: "GET" | "POST" | "PATCH", url: string, headers: Headers, payload?: object) =>
  app.inject({ method, url, headers, ...(payload ? { payload } : {}) });
const auditOf = async (headers: Headers) =>
  z.array(auditEntrySchema).parse((await req("GET", "/admin/audit?limit=200", headers)).json());

describe("permissões por perfil (checadas na API)", () => {
  it("só admin gerencia usuários, tablets e vê auditoria", async () => {
    const editor = await loginAs(app, db, "editor");
    const viewer = await loginAs(app, db, "viewer");
    const admin = await loginAs(app, db, "admin");
    for (const url of ["/admin/users", "/admin/devices", "/admin/audit"]) {
      expect((await req("GET", url, editor.headers)).statusCode).toBe(403);
      expect((await req("GET", url, viewer.headers)).statusCode).toBe(403);
      expect((await req("GET", url, {})).statusCode).toBe(401);
      expect((await req("GET", url, admin.headers)).statusCode).toBe(200);
    }
    const create = { username: "tentativa", password: "senha-forte-123", role: "admin" };
    expect((await req("POST", "/admin/users", editor.headers, create)).statusCode).toBe(403);
    expect(
      (await req("POST", "/admin/devices/registration-codes", editor.headers, { deviceName: "X" }))
        .statusCode,
    ).toBe(403);
  });

  it("observador não envia imagem; editor e admin enviam", async () => {
    const upload = (headers: Headers) => {
      const body = multipartFile("capa.png", fakePng());
      return app.inject({
        method: "POST",
        url: "/admin/assets",
        headers: { ...headers, ...body.headers },
        payload: body.payload,
      });
    };
    expect((await upload((await loginAs(app, db, "viewer")).headers)).statusCode).toBe(403);
    expect((await upload((await loginAs(app, db, "editor")).headers)).statusCode).toBe(201);
    expect((await upload((await loginAs(app, db, "admin")).headers)).statusCode).toBe(201);
  });
});

describe("usuários", () => {
  it("cria usuário com auditoria sem senha nem hash", async () => {
    const admin = await loginAs(app, db, "admin");
    const res = await req("POST", "/admin/users", admin.headers, {
      username: "maria.editora",
      password: "senha-forte-123",
      role: "editor",
    });
    expect(res.statusCode).toBe(201);
    const created = adminUserSchema.parse(res.json());
    expect(JSON.stringify(res.json())).not.toContain("passwordHash");

    const entry = (await auditOf(admin.headers)).find((e) => e.entityId === created.id);
    expect(entry).toMatchObject({ action: "criar_usuario", username: admin.username });
    expect(JSON.stringify(entry)).not.toMatch(/senha-forte-123|argon2|passwordHash/);

    const dup = await req("POST", "/admin/users", admin.headers, {
      username: "maria.editora",
      password: "senha-forte-123",
      role: "viewer",
    });
    expect(dup.statusCode).toBe(409);
  });

  it("desativar usuário derruba a sessão dele; admin não desativa a si mesmo", async () => {
    const admin = await loginAs(app, db, "admin");
    const editor = await loginAs(app, db, "editor");
    const off = await req("PATCH", `/admin/users/${editor.user.id}`, admin.headers, {
      active: false,
    });
    expect(off.statusCode).toBe(200);
    expect((await req("GET", "/auth/me", editor.headers)).statusCode).toBe(401);

    const self = await req("PATCH", `/admin/users/${admin.user.id}`, admin.headers, {
      active: false,
    });
    expect(self.statusCode).toBe(400);
    const demote = await req("PATCH", `/admin/users/${admin.user.id}`, admin.headers, {
      role: "viewer",
    });
    expect(demote.statusCode).toBe(400);
  });

  it("admin redefine a senha de outro usuário", async () => {
    const admin = await loginAs(app, db, "admin");
    const viewer = await loginAs(app, db, "viewer");
    const res = await req("PATCH", `/admin/users/${viewer.user.id}`, admin.headers, {
      password: "redefinida-123",
    });
    expect(res.statusCode).toBe(200);
    const login = (password: string) =>
      app.inject({
        method: "POST",
        url: "/auth/login",
        payload: { username: viewer.username, password },
      });
    expect((await login(TEST_PASSWORD)).statusCode).toBe(401);
    expect((await login("redefinida-123")).statusCode).toBe(200);
  });
});

describe("tablets", () => {
  it("o código gerado no painel registra o tablet; o código não vai para a auditoria", async () => {
    const admin = await loginAs(app, db, "admin");
    const res = await req("POST", "/admin/devices/registration-codes", admin.headers, {
      deviceName: "Tablet 07 - Feira",
    });
    expect(res.statusCode).toBe(201);
    const { code } = registrationCodeResponseSchema.parse(res.json());

    const reg = await app.inject({ method: "POST", url: "/devices/register", payload: { code } });
    expect(reg.statusCode).toBe(201);
    const { token, deviceId } = reg.json() as { token: string; deviceId: string };

    const list = z
      .array(adminDeviceSchema)
      .parse((await req("GET", "/admin/devices", admin.headers)).json());
    expect(list.find((d) => d.id === deviceId)?.name).toBe("Tablet 07 - Feira");
    expect(JSON.stringify(list)).not.toContain(sha256(token));

    const audit = JSON.stringify(await auditOf(admin.headers));
    expect(audit).toContain("gerar_codigo_tablet");
    expect(audit).not.toContain(code);

    // Desativar: o tablet passa a receber 403.
    const off = await req("PATCH", `/admin/devices/${deviceId}`, admin.headers, { active: false });
    expect(off.statusCode).toBe(200);
    const tablet = await app.inject({
      method: "GET",
      url: "/devices/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(tablet.statusCode).toBe(403);
  });
});

describe("auditoria", () => {
  it("lista do mais recente para o mais antigo, com paginação", async () => {
    const admin = await loginAs(app, db, "admin");
    for (const name of ["A", "B", "C"]) {
      await req("POST", "/admin/devices/registration-codes", admin.headers, {
        deviceName: `Pag ${name}`,
      });
    }
    const page1 = z
      .array(auditEntrySchema)
      .parse((await req("GET", "/admin/audit?limit=2", admin.headers)).json());
    expect(page1).toHaveLength(2);
    expect(page1[0]!.id).toBeGreaterThan(page1[1]!.id);
    const page2 = z
      .array(auditEntrySchema)
      .parse(
        (await req("GET", `/admin/audit?limit=2&before=${page1[1]!.id}`, admin.headers)).json(),
      );
    expect(page2[0]!.id).toBeLessThan(page1[1]!.id);
  });
});

describe("POST /admin/assets", () => {
  const upload = async (headers: Headers, name: string, bytes: Buffer) => {
    const body = multipartFile(name, bytes);
    return app.inject({
      method: "POST",
      url: "/admin/assets",
      headers: { ...headers, ...body.headers },
      payload: body.payload,
    });
  };

  it("grava em disco com o nome do hash; repetir a mesma imagem devolve o mesmo registro", async () => {
    const { headers } = await loginAs(app, db, "editor");
    const png = fakePng();
    const first = await upload(headers, "../../capa do quiz.png", png);
    expect(first.statusCode).toBe(201);
    const asset = assetSchema.parse(first.json());
    expect(asset.mime).toBe("image/png");
    // O nome original não é guardado (podia ter nome de pessoa).
    expect(asset.filename).toBe(`imagem-${asset.sha256.slice(0, 8)}.png`);
    expect(readFileSync(join(TEST_ASSETS_DIR, asset.sha256)).equals(png)).toBe(true);

    const again = await upload(headers, "outro-nome.png", png);
    expect(again.statusCode).toBe(200);
    expect(assetSchema.parse(again.json()).id).toBe(asset.id);
  });

  it("recusa formato pelo conteúdo (SVG, texto disfarçado de .png) e arquivo acima de 5 MB", async () => {
    const { headers } = await loginAs(app, db, "editor");
    const svg = await upload(
      headers,
      "x.svg",
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    );
    expect(svg.statusCode).toBe(415);
    const fake = await upload(headers, "foto.png", Buffer.from("não sou imagem"));
    expect(fake.statusCode).toBe(415);
    const big = await upload(
      headers,
      "grande.png",
      Buffer.concat([fakePng(), Buffer.alloc(5 * 1024 * 1024)]),
    );
    expect(big.statusCode).toBe(413);
    expect(existsSync(join(TEST_ASSETS_DIR, sha256("não sou imagem")))).toBe(false);
  });

  it("tira os metadados (EXIF com GPS) antes de guardar; PNG quebrado é recusado", async () => {
    const { headers } = await loginAs(app, db, "editor");
    const clean = fakePng();
    const exif = Buffer.from("GPS -20.3155 -40.3128");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(exif.length);
    const withGps = Buffer.concat([
      clean.subarray(0, 8 + 25), // assinatura + IHDR
      Buffer.concat([len, Buffer.from("eXIf"), exif, Buffer.alloc(4)]),
      clean.subarray(8 + 25),
    ]);
    const res = await upload(headers, "foto.png", withGps);
    expect(res.statusCode).toBe(201);
    const asset = assetSchema.parse(res.json());
    expect(asset.sha256).toBe(sha256Hex(clean));
    expect(readFileSync(join(TEST_ASSETS_DIR, asset.sha256)).equals(clean)).toBe(true);

    const broken = Buffer.concat([clean.subarray(0, 8), Buffer.from("sem pedaços")]);
    expect((await upload(headers, "quebrada.png", broken)).statusCode).toBe(415);
  });
});

describe("imagem no painel", () => {
  it("quem está logado vê a imagem enviada; sem login, não", async () => {
    const editor = await loginAs(app, db, "editor");
    const body = multipartFile("capa.png", fakePng());
    const up = await app.inject({
      method: "POST",
      url: "/admin/assets",
      headers: { ...editor.headers, ...body.headers },
      payload: body.payload,
    });
    const { sha256 } = assetSchema.parse(up.json());
    const viewer = await loginAs(app, db, "viewer");
    const res = await req("GET", `/admin/assets/${sha256}`, viewer.headers);
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.headers["cache-control"]).toBe("private, max-age=31536000, immutable");
    // Dados do painel não ficam no cache do navegador.
    const list = await req("GET", "/admin/games", viewer.headers);
    expect(list.headers["cache-control"]).toBe("no-store");
    expect((await req("GET", "/auth/me", viewer.headers)).headers["cache-control"]).toBe(
      "no-store",
    );
    expect((await req("GET", `/admin/assets/${sha256}`, {})).statusCode).toBe(401);
    expect((await req("GET", `/admin/assets/${"0".repeat(64)}`, viewer.headers)).statusCode).toBe(
      404,
    );
  });
});
