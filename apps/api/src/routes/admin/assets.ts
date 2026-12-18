import { createReadStream } from "node:fs";
import { access } from "node:fs/promises";
import { join } from "node:path";

import { ASSET_MAX_BYTES, assetSchema, type Asset, sha256Schema } from "@hub/shared";
import { eq } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import { assets } from "../../db/schema";
import { HttpError } from "../../errors";
import { ANY_ROLE, currentUser, requireUser } from "../../plugins/user-auth";
import { withAudit } from "../../services/audit";
import { detectImageMime, neutralFilename, sha256Hex, storeAssetFile } from "../../services/assets";
import { stripImageMetadata } from "../../services/image-metadata";

function toAsset(row: typeof assets.$inferSelect): Asset {
  return {
    id: row.id,
    sha256: row.sha256,
    filename: row.filename,
    mime: row.mime as Asset["mime"],
    size: row.size,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Upload de imagem (admin e editor), em multipart com um campo `file`.
 * A mesma imagem enviada duas vezes vira um registro só (mesmo hash).
 */
export function adminAssetRoutes(assetsDir: string): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      "/admin/assets",
      {
        preHandler: requireUser("admin", "editor"),
        schema: { response: { 200: assetSchema, 201: assetSchema } },
      },
      async (request, reply) => {
        const me = currentUser(request);
        if (!request.isMultipart())
          throw new HttpError(400, "dados_invalidos", "Envie a imagem como multipart/form-data.");
        const file = await request.file({ limits: { fileSize: ASSET_MAX_BYTES, files: 1 } });
        if (!file) throw new HttpError(400, "dados_invalidos", "Nenhum arquivo enviado.");
        const raw = await file.toBuffer().catch((err: unknown) => {
          if (err instanceof app.multipartErrors.RequestFileTooLargeError) {
            throw new HttpError(413, "imagem_grande_demais", "A imagem passa de 5 MB.");
          }
          throw err;
        });
        if (raw.length === 0) throw new HttpError(400, "dados_invalidos", "Arquivo vazio.");
        const mime = detectImageMime(raw);
        if (!mime) throw new HttpError(415, "formato_nao_aceito", "Use PNG, JPEG ou WebP.");
        // Sem EXIF/XMP: foto de celular traz GPS e dados do aparelho (revisão LGPD da fase 4).
        const bytes = stripImageMetadata(raw, mime);
        if (!bytes)
          throw new HttpError(
            415,
            "imagem_danificada",
            "Não foi possível ler a imagem. Salve de novo e envie.",
          );

        const sha256 = sha256Hex(bytes);
        const [existing] = await app.db.select().from(assets).where(eq(assets.sha256, sha256));
        await storeAssetFile(assetsDir, sha256, bytes);
        if (existing) return reply.status(200).send(toAsset(existing));

        const created = await withAudit(app.db, me.id, async (tx, audit) => {
          const [row] = await tx
            .insert(assets)
            .values({
              sha256,
              filename: neutralFilename(sha256, mime),
              mime,
              size: bytes.length,
              createdBy: me.id,
            })
            .onConflictDoNothing({ target: assets.sha256 })
            .returning();
          // Corrida: outro upload igual gravou entre a consulta e aqui.
          const final = row ?? (await tx.select().from(assets).where(eq(assets.sha256, sha256)))[0];
          if (!final) throw new Error("Falha ao gravar a imagem.");
          const view = toAsset(final);
          await audit({
            action: "enviar_imagem",
            entity: "asset",
            entityId: final.id,
            after: view,
          });
          return view;
        });
        return reply.status(201).send(created);
      },
    );

    /** Imagem para o painel (capa na lista de jogos): mesma regra da rota do tablet. */
    app.get(
      "/admin/assets/:sha256",
      {
        preHandler: requireUser(...ANY_ROLE),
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
        if (!asset || !exists)
          throw new HttpError(404, "imagem_nao_encontrada", "Imagem não encontrada.");
        return reply
          .header("content-type", asset.mime)
          .header("cache-control", "private, max-age=31536000, immutable")
          .send(createReadStream(path));
      },
    );
  };
}
