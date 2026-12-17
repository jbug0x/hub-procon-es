import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { buildApp } from "../app";
import type { Database } from "../db/client";
import { TEST_ASSETS_DIR } from "../test/assets-dir";

const dir = mkdtempSync(join(tmpdir(), "hub-painel-"));
mkdirSync(join(dir, "assets"));
writeFileSync(join(dir, "index.html"), "<!doctype html><title>Painel</title>");
writeFileSync(join(dir, "assets", "index-abc123.js"), "console.log(1)");

// O painel não usa o banco.
const db = {} as Database;
const config = {
  LOG_LEVEL: "silent" as const,
  NODE_ENV: "test" as const,
  ASSETS_DIR: TEST_ASSETS_DIR,
  COOKIE_SECURE: false,
};
const app = buildApp({ config: { ...config, ADMIN_DIR: dir }, db });
const noBuild = buildApp({ config: { ...config, ADMIN_DIR: join(dir, "nao-existe") }, db });

afterAll(async () => {
  await app.close();
  await noBuild.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("painel em /painel", () => {
  it("/painel redireciona para /painel/", async () => {
    const res = await app.inject({ method: "GET", url: "/painel" });
    expect(res.statusCode).toBe(301);
    expect(res.headers.location).toBe("/painel/");
  });

  it.each(["/painel/", "/painel/jogos", "/painel/jogos/123/perguntas"])(
    "%s abre o index.html (rotas do navegador), sem cache",
    async (url) => {
      const res = await app.inject({ method: "GET", url });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain("<title>Painel</title>");
      expect(res.headers["cache-control"]).toBe("no-cache");
    },
  );

  it("arquivos com hash vão com cache longo", async () => {
    const res = await app.inject({ method: "GET", url: "/painel/assets/index-abc123.js" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toContain("immutable");
  });

  it("arquivo de build que não existe é 404", async () => {
    const res = await app.inject({ method: "GET", url: "/painel/assets/sumiu.js" });
    expect(res.statusCode).toBe(404);
  });

  it("só carrega coisas do próprio servidor e não abre dentro de outro site", async () => {
    const res = await app.inject({ method: "GET", url: "/painel/" });
    const csp = String(res.headers["content-security-policy"]);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/https?:/);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("não sai da pasta do painel", async () => {
    const res = await app.inject({ method: "GET", url: "/painel/..%2f..%2fpackage.json" });
    expect(res.body).not.toContain('"name"');
  });

  it("rotas da API não recebem os cabeçalhos do painel", async () => {
    const res = await app.inject({ method: "GET", url: "/rota-que-nao-existe" });
    expect(res.statusCode).toBe(404);
    expect(res.headers["content-security-policy"]).toBeUndefined();
  });

  it("sem build do painel, avisa com 503", async () => {
    const res = await noBuild.inject({ method: "GET", url: "/painel/" });
    expect(res.statusCode).toBe(503);
    expect(res.body).toContain("pnpm --filter @hub/admin build");
  });
});
