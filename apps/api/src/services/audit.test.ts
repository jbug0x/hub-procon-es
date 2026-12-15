import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { auditLog, devices } from "../db/schema";
import { createTestDatabase } from "../test/db";
import { insertUser } from "../test/fixtures";
import { withAudit } from "./audit";

const { db, close } = createTestDatabase();
afterAll(close);

describe("withAudit", () => {
  it("grava a alteração e a auditoria juntas", async () => {
    const user = await insertUser(db);
    const device = await withAudit(db, user.id, async (tx, audit) => {
      const [row] = await tx
        .insert(devices)
        .values({ name: "Auditado", tokenHash: `h-${user.id}` })
        .returning();
      await audit({ action: "teste", entity: "device", entityId: row!.id });
      return row!;
    });
    const entries = await db.select().from(auditLog).where(eq(auditLog.entityId, device.id));
    expect(entries).toHaveLength(1);
  });

  it("escrita sem auditoria é desfeita", async () => {
    const user = await insertUser(db);
    const token = `sem-auditoria-${user.id}`;
    await expect(
      withAudit(db, user.id, async (tx) => {
        await tx.insert(devices).values({ name: "Sem auditoria", tokenHash: token });
      }),
    ).rejects.toThrow(/auditoria/);
    expect(await db.select().from(devices).where(eq(devices.tokenHash, token))).toHaveLength(0);
  });

  it("se a alteração falha, a auditoria também não fica", async () => {
    const user = await insertUser(db);
    await expect(
      withAudit(db, user.id, async (_tx, audit) => {
        await audit({ action: "falhou_depois", entity: "teste", entityId: user.id });
        throw new Error("falha no meio");
      }),
    ).rejects.toThrow("falha no meio");
    expect(
      await db.select().from(auditLog).where(eq(auditLog.action, "falhou_depois")),
    ).toHaveLength(0);
  });
});
