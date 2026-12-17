import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

import fastifyStatic from "@fastify/static";
import type { FastifyPluginAsync } from "fastify";

/**
 * Política de conteúdo do painel: só arquivos do próprio servidor (sem CDN, fonte remota
 * nem script de terceiro, ADR 0004). O `<style>` com as cores é gerado pelo próprio painel,
 * por isso `style-src 'unsafe-inline'`. Não pode ser aberto dentro de outro site.
 */
export const PANEL_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/**
 * Painel web servido pela própria API em /painel (decisão de 2026-12-17). Arquivos com
 * hash no nome ficam em cache; qualquer outro caminho abre o index.html (as rotas do
 * painel são do navegador). Sem build do painel, responde 503 com a instrução.
 */
export function panelRoutes(dir: string | undefined): FastifyPluginAsync {
  return async (app) => {
    app.addHook("onSend", async (_request, reply) => {
      reply.header("content-security-policy", PANEL_CSP);
      reply.header("x-content-type-options", "nosniff");
      reply.header("referrer-policy", "no-referrer");
    });
    app.get("/painel", (_request, reply) => reply.redirect("/painel/", 301));

    const root = dir ? resolve(dir) : null;
    if (!root || !existsSync(join(root, "index.html"))) {
      app.get("/painel/*", (_request, reply) =>
        reply
          .status(503)
          .type("text/plain; charset=utf-8")
          .send("Painel não compilado. Rode: pnpm --filter @hub/admin build"),
      );
      return;
    }

    await app.register(fastifyStatic, {
      root,
      prefix: "/painel/",
      wildcard: false,
      index: false,
      cacheControl: false,
      setHeaders: (reply, path) => {
        reply.header(
          "cache-control",
          /[\\/]assets[\\/]/.test(path.slice(root.length))
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        );
      },
    });
    app.get("/painel/*", (request, reply) => {
      // Arquivo de build que não existe: 404 de verdade, não a página do painel.
      if (request.url.startsWith("/painel/assets/"))
        return reply.status(404).type("text/plain; charset=utf-8").send("Arquivo não encontrado.");
      return reply.header("cache-control", "no-cache").sendFile("index.html");
    });
  };
}
