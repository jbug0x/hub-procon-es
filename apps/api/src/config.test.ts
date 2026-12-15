import { describe, expect, it } from "vitest";

import { loadConfig } from "./config";

describe("loadConfig", () => {
  it("usa valores padrão", () => {
    const config = loadConfig({ DATABASE_URL: "postgres://x" });
    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe("development");
  });
  it("falha na partida se faltar o banco", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });
  it("rejeita porta inválida", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgres://x", PORT: "abc" })).toThrow(/PORT/);
  });
});
