import { randomUUID } from "node:crypto";

import type { Database } from "../db/client";
import { withContentVersion } from "../db/content-version";
import { gameContent, games, gameTypes, users } from "../db/schema";
import { createRegistrationCode, registerDevice } from "../services/devices";

/** Cria um usuário do painel direto no banco (para testes). */
export async function insertUser(db: Database, role: "admin" | "editor" | "viewer" = "admin") {
  const [user] = await db
    .insert(users)
    .values({ username: `t-${randomUUID().slice(0, 8)}`, passwordHash: "nao-usado", role })
    .returning();
  if (!user) throw new Error("falha ao criar usuário de teste");
  return user;
}

/** Jogo de teste (tipo "teste"), já com versão de conteúdo. */
export async function insertGame(db: Database, overrides: Partial<typeof games.$inferInsert> = {}) {
  await db
    .insert(gameTypes)
    .values({ id: "teste", name: "Tipo de teste", schemaVersion: 1 })
    .onConflictDoNothing();
  const [game] = await withContentVersion(db, (tx, version) =>
    tx
      .insert(games)
      .values({
        slug: `jogo-${randomUUID().slice(0, 8)}`,
        typeId: "teste",
        title: "Jogo de teste",
        version,
        ...overrides,
      })
      .returning(),
  );
  if (!game) throw new Error("falha ao criar jogo de teste");
  return game;
}

/** Item de conteúdo de teste. */
export async function insertContent(
  db: Database,
  gameId: string,
  overrides: Partial<typeof gameContent.$inferInsert> = {},
) {
  const [item] = await withContentVersion(db, (tx, version) =>
    tx
      .insert(gameContent)
      .values({ gameId, data: { pergunta: "?" }, version, ...overrides })
      .returning(),
  );
  if (!item) throw new Error("falha ao criar conteúdo de teste");
  return item;
}

/** Tablet registrado pelo fluxo real (código → token). */
export async function registerTablet(db: Database, createdBy: string, name = "Tablet de teste") {
  const { code } = await createRegistrationCode(db, { deviceName: name, createdBy });
  return registerDevice(db, code);
}
