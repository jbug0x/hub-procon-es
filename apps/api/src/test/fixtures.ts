import { randomUUID } from "node:crypto";

import type { App } from "../app";
import { hashPassword } from "../auth/passwords";
import type { Database } from "../db/client";
import { withContentVersion } from "../db/content-version";
import { gameContent, games, gameTypes, users } from "../db/schema";
import { createRegistrationCode, registerDevice } from "../services/devices";
import { createSession } from "../services/sessions";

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

export const TEST_PASSWORD = "senha-de-teste-123";

/**
 * Usuário com senha conhecida e sessão aberta: devolve o cabeçalho de cookie.
 * A sessão é criada direto (sem passar por /auth/login), para não esbarrar no limite
 * de tentativas de login; o fluxo de login de verdade é testado em auth.test.ts.
 */
export async function loginAs(_app: App, db: Database, role: "admin" | "editor" | "viewer") {
  const username = `u-${randomUUID().slice(0, 8)}`;
  const [user] = await db
    .insert(users)
    .values({ username, passwordHash: await hashPassword(TEST_PASSWORD), role })
    .returning();
  if (!user) throw new Error("falha ao criar usuário de teste");
  const token = await createSession(db, user.id);
  return { user, username, headers: { cookie: `hub_sessao=${token}` } };
}

/** Corpo multipart/form-data com um arquivo no campo `file`. */
export function multipartFile(
  filename: string,
  bytes: Buffer,
  contentType = "application/octet-stream",
) {
  const boundary = `----teste${randomUUID()}`;
  const payload = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
    ),
    bytes,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return { payload, headers: { "content-type": `multipart/form-data; boundary=${boundary}` } };
}

/** PNG mínimo (só a assinatura importa para a detecção de formato). */
/** PNG mínimo com a estrutura certa (IHDR, IDAT com a semente, IEND), sem metadados. */
export function fakePng(seed = randomUUID()) {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    return Buffer.concat([len, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
  };
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", Buffer.alloc(13)),
    chunk("IDAT", Buffer.from(seed)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
