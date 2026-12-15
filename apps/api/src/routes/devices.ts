import { registerDeviceRequestSchema, registerDeviceResponseSchema } from "@hub/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { currentDevice, requireDevice } from "../plugins/device-auth";
import { RATE_LIMITS } from "../plugins/rate-limit";
import { registerDevice } from "../services/devices";

export const deviceRoutes: FastifyPluginAsyncZod = async (app) => {
  /** Primeira abertura do tablet: troca o código gerado no painel pelo token do aparelho. */
  app.post(
    "/devices/register",
    {
      config: { rateLimit: RATE_LIMITS.register },
      schema: {
        body: registerDeviceRequestSchema,
        response: { 201: registerDeviceResponseSchema },
      },
    },
    async (request, reply) => {
      const result = await registerDevice(app.db, request.body.code);
      request.log.info({ deviceId: result.deviceId }, "tablet registrado");
      return reply.status(201).send(result);
    },
  );

  /** O tablet confere se o seu token ainda vale (tela de registro e diagnóstico). */
  app.get(
    "/devices/me",
    {
      config: { rateLimit: RATE_LIMITS.tablet },
      preHandler: requireDevice,
      schema: { response: { 200: z.object({ deviceId: z.uuid(), name: z.string() }) } },
    },
    async (request) => {
      const device = currentDevice(request);
      return { deviceId: device.id, name: device.name };
    },
  );
};
