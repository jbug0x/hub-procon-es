import { auditEntrySchema, auditQuerySchema } from "@hub/shared";
import { desc, eq, lt } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { auditLog, users } from "../../db/schema";
import { requireUser } from "../../plugins/user-auth";

/** Ver a auditoria: só admin. Mais recentes primeiro; `before` pagina para trás. */
export const adminAuditRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/admin/audit",
    {
      preHandler: requireUser("admin"),
      schema: { querystring: auditQuerySchema, response: { 200: z.array(auditEntrySchema) } },
    },
    async (request) => {
      const { limit, before } = request.query;
      const rows = await app.db
        .select({
          id: auditLog.id,
          username: users.username,
          action: auditLog.action,
          entity: auditLog.entity,
          entityId: auditLog.entityId,
          before: auditLog.before,
          after: auditLog.after,
          at: auditLog.at,
        })
        .from(auditLog)
        .innerJoin(users, eq(users.id, auditLog.userId))
        .where(before ? lt(auditLog.id, before) : undefined)
        .orderBy(desc(auditLog.id))
        .limit(limit);
      return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
    },
  );
};
