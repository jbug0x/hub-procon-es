import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import { join } from "node:path";

import { sha256Schema } from "@hub/shared";
import { eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { assets } from "../db/schema";
import { HttpError } from "../errors";
import { requireDevice } from "../plugins/device-auth";
import { RATE_LIMITS } from "../plugins/rate-limit";

/**
 * `GET /assets/:sha256`: download de imagem pelo tablet. O nome do arquivo em disco é o
 * próprio hash validado (sem risco de "../"), e o conteúdo nunca muda: cache eterno.
 */
export function assetRoutes(assetsDir: string): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      "/assets/:sha256",
      {
        config: { rateLimit: RATE_LIMITS.tablet },
        preHandler: requireDevice,
        schema: { params: z.object({ sha256: sha256Schema }) },
      },
      async (request, reply) => {
        const { sha256 } = request.params;
        const [asset] = await app.db.select().from(assets).where(eq(assets.sha256, sha256));
        const path = join(assetsDir, sha256);
        const exists = asset
          ? await access(path).then(
              () => true,
              () => false,
            )
          : false;
        if (asset && !exists) request.log.error({ sha256 }, "imagem no banco sem arquivo em disco");
        if (!asset || !exists)
          throw new HttpError(404, "imagem_nao_encontrada", "Imagem não encontrada.");
        return reply
          .header("content-type", asset.mime)
          .header("content-length", asset.size)
          .header("cache-control", "public, max-age=31536000, immutable")
          .send(createReadStream(path));
      },
    );
  };
}
