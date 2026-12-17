import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { createTestStore } from "../test/local-db";
import { migrate } from "./client";
import { logSync } from "./log";
import { contentVersion } from "./meta";
import { MIGRATIONS } from "./migrations.generated";
import { syncLog } from "./schema";

describe("banco local", () => {
  it("migrations aplicadas e reaplicar não faz nada", async () => {
    const store = await createTestStore();
    const version = store.sqlite.prepare("pragma user_version").get() as { user_version: number };
    expect(version.user_version).toBe(MIGRATIONS.length);
    await migrate(store);
  });

  it("APK antigo atualizado: a migração da moderação zera a versão do conteúdo (ADR 0010)", async () => {
    const store = await createTestStore();
    // Volta ao banco do APK anterior (3 migrações), já sincronizado na versão 50.
    store.sqlite.exec("alter table scores drop column hidden_at");
    store.sqlite.exec("pragma user_version = 3");
    store.sqlite.exec("insert into meta (key, value) values ('contentVersion', '50')");
    await migrate(store);
    expect(await contentVersion(store.db)).toBe(0);
    const cols = store.sqlite.prepare("pragma table_info(scores)").all() as { name: string }[];
    expect(cols.map((c) => c.name)).toContain("hidden_at");
  });

  it("gravações em fila: uma não entra na transação da outra", async () => {
    const store = await createTestStore();
    const order: string[] = [];
    const slow = store.write(async (db) => {
      order.push("a-início");
      await new Promise((r) => setTimeout(r, 20));
      await db.run(sql`insert into meta (key, value) values ('a', '1')`);
      order.push("a-fim");
    });
    const fast = store.write(async (db) => {
      order.push("b");
      await db.run(sql`insert into meta (key, value) values ('b', '1')`);
    });
    await Promise.all([slow, fast]);
    expect(order).toEqual(["a-início", "a-fim", "b"]);
  });

  it("falha desfaz a gravação e não trava as próximas", async () => {
    const store = await createTestStore();
    await expect(
      store.write(async (db) => {
        await db.run(sql`insert into meta (key, value) values ('x', '1')`);
        throw new Error("falhou");
      }),
    ).rejects.toThrow("falhou");
    await store.write(async (db) => {
      await db.run(sql`insert into meta (key, value) values ('y', '1')`);
    });
    const keys = store.sqlite.prepare("select key from meta order by key").all() as {
      key: string;
    }[];
    expect(keys.map((k) => k.key)).toEqual(["y"]);
  });

  it("log local guarda só os últimos 500", async () => {
    const store = await createTestStore();
    for (let i = 0; i < 510; i++) await logSync(store, "info", `linha ${i}`, new Date());
    const rows = await store.db.select().from(syncLog);
    expect(rows).toHaveLength(500);
    expect(rows[0]?.message).toBe("linha 10");
  });
});
