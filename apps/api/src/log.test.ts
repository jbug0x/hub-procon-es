import { describe, expect, it } from "vitest";

import { buildApp } from "./app";
import type { Database } from "./db/client";
import { TEST_ASSETS_DIR } from "./test/assets-dir";

const SECRET = "$argon2id$v=19$m=19456,t=2,p=1$segredo";

/** Erro como o drizzle-orm monta quando uma consulta falha. */
function drizzleQueryError() {
  const cause = Object.assign(new Error("duplicate key value violates unique constraint"), {
    code: "23505",
    constraint: "users_username_key",
    detail: `Key (password_hash)=(${SECRET}) already exists.`,
  });
  return Object.assign(
    new Error(`Failed query: update users set password_hash = $1\nparams: ${SECRET}`),
    {
      name: "DrizzleQueryError",
      query: "update users set password_hash = $1",
      params: [SECRET],
      cause,
    },
  );
}

describe("logs de erro", () => {
  it("não levam os parâmetros da consulta (hash de senha/token) quando o banco falha", async () => {
    const lines: string[] = [];
    const db = { execute: () => Promise.reject(drizzleQueryError()) } as unknown as Database;
    const app = buildApp({
      config: {
        LOG_LEVEL: "info",
        NODE_ENV: "test",
        ASSETS_DIR: TEST_ASSETS_DIR,
        COOKIE_SECURE: false,
      },
      db,
      logStream: { write: (line) => void lines.push(line) },
    });
    try {
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(503);
    } finally {
      await app.close();
    }
    const log = lines.join("\n");
    expect(log).toContain("Falha na consulta: update users set password_hash = $1");
    expect(log).toContain("23505");
    expect(log).not.toContain("segredo");
    expect(log).not.toContain("argon2id");
  });
});
