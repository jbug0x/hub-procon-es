import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { adminServerStatusSchema, type ServerStatusFile } from "@hub/shared";
import { afterAll, describe, expect, it } from "vitest";

import { serverAlerts } from "../../services/server-status";
import { createTestApp } from "../../test/app";
import { loginAs } from "../../test/fixtures";

const NOW = new Date("2026-12-18T15:00:00Z");
const GB = 1024 ** 3;

function goodStatus(): ServerStatusFile {
  return {
    version: 1,
    collectedAt: "2026-12-18T14:58:00Z",
    hostname: "PROSRVPRAPP02",
    os: "Ubuntu 26.04.1 LTS",
    kernel: "7.0.0-48-generic",
    uptimeSeconds: 7766,
    cpus: 1,
    load: [0.17, 0.05, 0.01],
    memory: { totalBytes: Math.round(3.3 * GB), availableBytes: Math.round(2.4 * GB) },
    disk: { totalBytes: 37 * GB, freeBytes: 27 * GB },
    containers: [
      { service: "api", state: "running", health: "healthy", exitCode: 0, image: "hub:1" },
      { service: "migrate", state: "exited", health: null, exitCode: 0, image: "hub:1" },
      { service: "postgres", state: "running", health: "healthy", exitCode: 0, image: "pg:18" },
    ],
    backups: {
      count: 3,
      totalBytes: 90_000,
      latest: { at: "2026-12-18T05:30:00Z", dbBytes: 30_000, imagesBytes: 112 },
    },
    updates: {
      checkedAt: "2026-12-18T14:30:00Z",
      security: 0,
      total: 0,
      rebootRequired: false,
    },
  };
}

const messages = (s: ServerStatusFile, age = 120) =>
  serverAlerts(s, age, NOW).map((a) => `${a.level}: ${a.message}`);

describe("alertas do servidor", () => {
  it("servidor saudável: nenhum alerta", () => {
    expect(messages(goodStatus())).toEqual([]);
  });

  it("coletor parado, serviço parado ou doente, migrations com erro", () => {
    const s = goodStatus();
    s.containers = [
      { service: "api", state: "running", health: "unhealthy", exitCode: 0, image: "x" },
      { service: "migrate", state: "exited", health: null, exitCode: 1, image: "x" },
      { service: "postgres", state: "exited", health: null, exitCode: 137, image: "x" },
    ];
    expect(messages(s, 20 * 60)).toEqual([
      "grave: Os dados do servidor não são atualizados há 20 minutos. Confira o cron do status.py.",
      "grave: O serviço api não está saudável.",
      "grave: As migrations falharam (código 1).",
      "grave: O serviço postgres está parado (exited).",
    ]);
  });

  it("serviço que sumiu do Docker", () => {
    const s = goodStatus();
    s.containers = s.containers.filter((c) => c.service !== "postgres");
    expect(messages(s)).toEqual(["grave: O serviço postgres não aparece no Docker."]);
  });

  it("disco: aviso a partir de 85%, grave a partir de 95%", () => {
    const s = goodStatus();
    s.disk = { totalBytes: 100, freeBytes: 12 };
    expect(messages(s)).toEqual(["aviso: Disco com 88% usado."]);
    s.disk = { totalBytes: 100, freeBytes: 3 };
    expect(messages(s)).toEqual(["grave: Disco quase cheio: 97% usado."]);
  });

  it("memória livre abaixo de 10%", () => {
    const s = goodStatus();
    s.memory = { totalBytes: 100, availableBytes: 5 };
    expect(messages(s)).toEqual(["aviso: Pouca memória livre: 5%."]);
  });

  it("backup ausente ou velho", () => {
    const s = goodStatus();
    s.backups = { count: 0, totalBytes: 0, latest: null };
    expect(messages(s)).toEqual(["grave: Nenhum backup encontrado no servidor."]);
    s.backups = {
      count: 1,
      totalBytes: 1,
      latest: { at: "2026-12-17T05:30:00Z", dbBytes: 1, imagesBytes: 0 },
    };
    expect(messages(s)).toEqual([
      "grave: O último backup tem 33 horas. O backup diário pode ter falhado.",
    ]);
  });

  it("atualizações de segurança e reinício pendente; graves vêm primeiro", () => {
    const s = goodStatus();
    s.updates = { checkedAt: null, security: 1, total: 4, rebootRequired: true };
    s.backups.latest = null;
    expect(messages(s)).toEqual([
      "grave: Nenhum backup encontrado no servidor.",
      "aviso: 1 atualização de segurança pendente.",
      "aviso: O servidor pede reinício para concluir atualizações.",
    ]);
    s.updates.security = 3;
    expect(messages(s)).toContain("aviso: 3 atualizações de segurança pendentes.");
  });
});

describe("GET /admin/server", () => {
  const dir = mkdtempSync(join(tmpdir(), "hub-status-"));
  const file = join(dir, "status.json");
  const withFile = createTestApp({ SERVER_STATUS_FILE: file });
  const withoutFile = createTestApp();
  afterAll(async () => {
    await withFile.close();
    await withoutFile.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const get = async (t: typeof withFile, cookie?: string) => {
    const res = await t.app.inject({
      method: "GET",
      url: "/admin/server",
      headers: cookie ? { cookie } : {},
    });
    return { status: res.statusCode, body: res.json() as unknown };
  };

  it("só administradores", async () => {
    expect((await get(withFile)).status).toBe(401);
    for (const role of ["editor", "viewer"] as const) {
      const user = await loginAs(withFile.app, withFile.db, role);
      expect((await get(withFile, user.headers.cookie)).status).toBe(403);
    }
  });

  it("sem arquivo configurado (desenvolvimento): avisa e ainda mostra o tamanho do banco", async () => {
    const admin = await loginAs(withoutFile.app, withoutFile.db, "admin");
    const { status, body } = await get(withoutFile, admin.headers.cookie);
    expect(status).toBe(200);
    const parsed = adminServerStatusSchema.parse(body);
    expect(parsed.available).toBe(false);
    expect(parsed.database.sizeBytes).toBeGreaterThan(0);
  });

  it("arquivo ainda não criado ou estragado: indisponível, sem erro", async () => {
    const admin = await loginAs(withFile.app, withFile.db, "admin");
    rmSync(file, { force: true });
    expect(
      adminServerStatusSchema.parse((await get(withFile, admin.headers.cookie)).body),
    ).toMatchObject({
      available: false,
    });
    writeFileSync(file, "{ não é json");
    expect(
      adminServerStatusSchema.parse((await get(withFile, admin.headers.cookie)).body),
    ).toMatchObject({
      available: false,
    });
    writeFileSync(file, JSON.stringify({ ...goodStatus(), version: 2 }));
    expect(
      adminServerStatusSchema.parse((await get(withFile, admin.headers.cookie)).body),
    ).toMatchObject({
      available: false,
    });
  });

  it("arquivo válido: devolve a situação, a idade da coleta e os alertas", async () => {
    const admin = await loginAs(withFile.app, withFile.db, "admin");
    const s = { ...goodStatus(), collectedAt: new Date().toISOString() };
    s.updates = { ...s.updates, security: 2 };
    writeFileSync(file, JSON.stringify(s));
    const { status, body } = await get(withFile, admin.headers.cookie);
    expect(status).toBe(200);
    const parsed = adminServerStatusSchema.parse(body);
    if (!parsed.available) throw new Error("esperava dados");
    expect(parsed.status.hostname).toBe("PROSRVPRAPP02");
    expect(parsed.ageSeconds).toBeLessThan(60);
    expect(parsed.database.sizeBytes).toBeGreaterThan(0);
    expect(parsed.alerts.map((a) => a.message)).toContain("2 atualizações de segurança pendentes.");
  });
});
