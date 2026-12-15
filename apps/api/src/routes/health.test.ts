import { healthResponseSchema } from "@hub/shared";
import { afterAll, describe, expect, it } from "vitest";

import { buildApp } from "../app";
import { TEST_ASSETS_DIR } from "../test/assets-dir";
import type { Database } from "../db/client";
import { createTestApp } from "../test/app";

const { app, close } = createTestApp();
afterAll(close);

describe("GET /health", () => {
  it("responde ok com o banco no ar", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(healthResponseSchema.parse(res.json()).status).toBe("ok");
  });

  it("responde 503 quando o banco não responde", async () => {
    const brokenDb = {
      execute: () => Promise.reject(new Error("sem conexão")),
    } as unknown as Database;
    const broken = buildApp({
      config: {
        LOG_LEVEL: "silent",
        NODE_ENV: "test",
        ASSETS_DIR: TEST_ASSETS_DIR,
        COOKIE_SECURE: false,
      },
      db: brokenDb,
    });
    const res = await broken.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({
      error: "banco_indisponivel",
      message: "Banco de dados indisponível.",
    });
    await broken.close();
  });
});

describe("erros", () => {
  it("rota inexistente devolve 404 no formato padrão", async () => {
    const res = await app.inject({ method: "GET", url: "/nao-existe" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: "nao_encontrado", message: "Rota não encontrada." });
  });
});
