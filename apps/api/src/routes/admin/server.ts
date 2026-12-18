import { adminServerStatusSchema } from "@hub/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

import { requireUser } from "../../plugins/user-auth";
import { serverStatus } from "../../services/server-status";

/** Situação do servidor (ADR 0012): só administradores. Só leitura, sem auditoria. */
export const adminServerRoutes =
  (statusFile: string | undefined): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(
      "/admin/server",
      {
        preHandler: requireUser("admin"),
        schema: { response: { 200: adminServerStatusSchema } },
      },
      async () => serverStatus(app.db, statusFile),
    );
  };
