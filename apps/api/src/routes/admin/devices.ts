import {
  type AdminDevice,
  adminDeviceSchema,
  createRegistrationCodeRequestSchema,
  idSchema,
  registrationCodeResponseSchema,
  updateDeviceRequestSchema,
} from "@hub/shared";
import { asc, eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { devices } from "../../db/schema";
import { HttpError } from "../../errors";
import { currentUser, requireUser } from "../../plugins/user-auth";
import { withAudit } from "../../services/audit";
import { createRegistrationCode } from "../../services/devices";

/** Visão do tablet para o painel: nunca inclui o hash do token. */
function toAdminDevice(d: typeof devices.$inferSelect): AdminDevice {
  return {
    id: d.id,
    name: d.name,
    active: d.active,
    registeredAt: d.registeredAt.toISOString(),
    lastSyncAt: d.lastSyncAt?.toISOString() ?? null,
  };
}

/** Registrar e desativar tablets: só admin. */
export const adminDeviceRoutes: FastifyPluginAsyncZod = async (app) => {
  const admin = requireUser("admin");

  app.get(
    "/admin/devices",
    { preHandler: admin, schema: { response: { 200: z.array(adminDeviceSchema) } } },
    async () => (await app.db.select().from(devices).orderBy(asc(devices.name))).map(toAdminDevice),
  );

  /** Gera o código que o tablet digita na primeira abertura. O código aparece só aqui, uma vez. */
  app.post(
    "/admin/devices/registration-codes",
    {
      preHandler: admin,
      schema: {
        body: createRegistrationCodeRequestSchema,
        response: { 201: registrationCodeResponseSchema },
      },
    },
    async (request, reply) => {
      const me = currentUser(request);
      const { deviceName } = request.body;
      const result = await withAudit(app.db, me.id, async (tx, audit) => {
        const created = await createRegistrationCode(tx, { deviceName, createdBy: me.id });
        // O código em si não vai para a auditoria.
        await audit({
          action: "gerar_codigo_tablet",
          entity: "device_registration_code",
          entityId: created.id,
          after: { deviceName, expiresAt: created.expiresAt.toISOString() },
        });
        return created;
      });
      return reply
        .status(201)
        .send({ code: result.code, deviceName, expiresAt: result.expiresAt.toISOString() });
    },
  );

  app.patch(
    "/admin/devices/:id",
    {
      preHandler: admin,
      schema: {
        params: z.object({ id: idSchema }),
        body: updateDeviceRequestSchema,
        response: { 200: adminDeviceSchema },
      },
    },
    async (request) => {
      const me = currentUser(request);
      const { id } = request.params;
      const { name, active } = request.body;
      return withAudit(app.db, me.id, async (tx, audit) => {
        const [current] = await tx.select().from(devices).where(eq(devices.id, id)).for("update");
        if (!current) throw new HttpError(404, "tablet_nao_encontrado", "Tablet não encontrado.");
        const deactivating = active === false && current.active;
        const [row] = await tx
          .update(devices)
          .set({
            ...(name !== undefined ? { name } : {}),
            ...(active !== undefined ? { active } : {}),
            ...(deactivating ? { deactivatedAt: new Date() } : {}),
            ...(active === true ? { deactivatedAt: null } : {}),
          })
          .where(eq(devices.id, id))
          .returning();
        if (!row) throw new Error("Falha ao alterar tablet.");
        const after = toAdminDevice(row);
        await audit({
          action: "alterar_tablet",
          entity: "device",
          entityId: id,
          before: toAdminDevice(current),
          after,
        });
        return after;
      });
    },
  );
};
