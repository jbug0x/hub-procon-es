import { and, eq, gt, isNull } from "drizzle-orm";

import { generateRegistrationCode, generateToken, sha256 } from "../auth/tokens";
import type { Database } from "../db/client";
import type { Transaction } from "../db/content-version";
import { deviceRegistrationCodes, devices } from "../db/schema";
import { HttpError } from "../errors";

/** Validade do código de registro gerado no painel. */
export const REGISTRATION_CODE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Gera um código de uso único para registrar um tablet (usado pelo painel, só admin).
 * Devolve o código em claro UMA vez; no banco fica só o hash.
 */
export async function createRegistrationCode(
  db: Database | Transaction,
  input: { deviceName: string; createdBy: string; now?: Date },
): Promise<{ id: string; code: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  const code = generateRegistrationCode();
  const expiresAt = new Date(now.getTime() + REGISTRATION_CODE_TTL_MS);
  const [row] = await db
    .insert(deviceRegistrationCodes)
    .values({
      codeHash: sha256(code),
      deviceName: input.deviceName,
      createdBy: input.createdBy,
      expiresAt,
    })
    .returning({ id: deviceRegistrationCodes.id });
  if (!row) throw new Error("Falha ao gravar o código de registro.");
  return { id: row.id, code, expiresAt };
}

/**
 * Troca um código válido por um tablet novo e seu token. O código é marcado como usado
 * na mesma transação, com `used_at IS NULL` no WHERE: dois tablets com o mesmo código
 * não registram os dois.
 */
export async function registerDevice(
  db: Database,
  code: string,
  now: Date = new Date(),
): Promise<{ deviceId: string; name: string; token: string }> {
  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(deviceRegistrationCodes)
      .set({ usedAt: now })
      .where(
        and(
          eq(deviceRegistrationCodes.codeHash, sha256(code)),
          isNull(deviceRegistrationCodes.usedAt),
          gt(deviceRegistrationCodes.expiresAt, now),
        ),
      )
      .returning({
        id: deviceRegistrationCodes.id,
        deviceName: deviceRegistrationCodes.deviceName,
      });
    if (!claimed)
      throw new HttpError(400, "codigo_invalido", "Código inválido, vencido ou já usado.");

    const token = generateToken();
    const [device] = await tx
      .insert(devices)
      .values({ name: claimed.deviceName, tokenHash: sha256(token), registeredAt: now })
      .returning({ id: devices.id, name: devices.name });
    if (!device) throw new Error("Falha ao gravar o tablet.");

    await tx
      .update(deviceRegistrationCodes)
      .set({ deviceId: device.id })
      .where(eq(deviceRegistrationCodes.id, claimed.id));
    return { deviceId: device.id, name: device.name, token };
  });
}

export interface AuthenticatedDevice {
  id: string;
  name: string;
}

/** Acha o tablet pelo token. Token desconhecido → 401; tablet desativado no painel → 403. */
export async function findDeviceByToken(db: Database, token: string): Promise<AuthenticatedDevice> {
  const [device] = await db
    .select({ id: devices.id, name: devices.name, active: devices.active })
    .from(devices)
    .where(eq(devices.tokenHash, sha256(token)));
  if (!device)
    throw new HttpError(
      401,
      "token_invalido",
      "Tablet não registrado. Registre de novo com um código.",
    );
  if (!device.active)
    throw new HttpError(403, "tablet_desativado", "Este tablet foi desativado no painel.");
  return { id: device.id, name: device.name };
}
