import {
  type AdminContentItem,
  adminContentItemSchema,
  type AdminGame,
  adminGameDetailSchema,
  adminGameSchema,
  adminGameTypeSchema,
  contentItemRequestSchema,
  createGameRequestSchema,
  idSchema,
  updateGameRequestSchema,
} from "@hub/shared";
import { and, asc, count, eq, isNull, max, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

import type { Database } from "../../db/client";
import type { Transaction } from "../../db/content-version";
import { assets, gameContent, games, gameTypes } from "../../db/schema";
import { HttpError } from "../../errors";
import { serverGameType, serverGameTypes } from "../../games/registry";
import { ANY_ROLE, currentUser, requireUser } from "../../plugins/user-auth";
import { withAuditedContent } from "../../services/audit";
import { freeSlug, slugify } from "../../services/slug";

type Db = Database | Transaction;

const gameNotFound = () => new HttpError(404, "jogo_nao_encontrado", "Jogo não encontrado.");
const itemNotFound = () => new HttpError(404, "item_nao_encontrado", "Item não encontrado.");

async function loadGames(db: Db, where?: ReturnType<typeof eq>): Promise<AdminGame[]> {
  const active = db
    .select({ gameId: gameContent.gameId, n: count().as("n") })
    .from(gameContent)
    .where(isNull(gameContent.archivedAt))
    .groupBy(gameContent.gameId)
    .as("active");
  const rows = await db
    .select({ game: games, coverSha256: assets.sha256, n: active.n })
    .from(games)
    .leftJoin(assets, eq(assets.id, games.coverAssetId))
    .leftJoin(active, eq(active.gameId, games.id))
    .where(where)
    .orderBy(asc(games.sortOrder), asc(games.title));
  return rows.map(({ game: g, coverSha256, n }) => ({
    id: g.id,
    slug: g.slug,
    typeId: g.typeId,
    title: g.title,
    description: g.description,
    audience: g.audience,
    status: g.status,
    coverAssetId: g.coverAssetId,
    coverSha256: coverSha256 ?? null,
    sortOrder: g.sortOrder,
    activeItems: Number(n ?? 0),
    updatedAt: g.updatedAt.toISOString(),
  }));
}

async function loadGame(db: Db, id: string) {
  const [game] = await loadGames(db, eq(games.id, id));
  if (!game) throw gameNotFound();
  return game;
}

const toItem = (row: typeof gameContent.$inferSelect): AdminContentItem => ({
  id: row.id,
  data: row.data,
  sortOrder: row.sortOrder,
  updatedAt: row.updatedAt.toISOString(),
});

/** Valida o conteúdo pelo schema do tipo do jogo (ex.: pergunta do quiz). */
function parseContent(typeId: string, data: unknown) {
  const type = serverGameType(typeId);
  if (!type)
    throw new HttpError(
      409,
      "tipo_sem_editor",
      "Este tipo de jogo não pode ter conteúdo editado nesta versão.",
    );
  const parsed = type.content.safeParse(data);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(".") || "item";
    throw new HttpError(400, "conteudo_invalido", `Conteúdo fora do formato do jogo (${where}).`);
  }
  return parsed.data as unknown;
}

/**
 * Jogos e conteúdo (fase 4, etapa 3). Ver e listar: todos os perfis. Editar textos, capa
 * e conteúdo: admin e editor. Criar jogo, mudar estado e ordem: só admin. Toda escrita
 * gera versão de conteúdo (chega aos tablets) e auditoria, na mesma transação.
 */
export const adminGameRoutes: FastifyPluginAsyncZod = async (app) => {
  const anyone = requireUser(...ANY_ROLE);
  const editors = requireUser("admin", "editor");
  const admin = requireUser("admin");
  const gameParams = z.object({ id: idSchema });
  const itemParams = z.object({ id: idSchema, itemId: idSchema });

  app.get(
    "/admin/game-types",
    { preHandler: anyone, schema: { response: { 200: z.array(adminGameTypeSchema) } } },
    async () => serverGameTypes.map((t) => ({ id: t.id, name: t.name })),
  );

  app.get(
    "/admin/games",
    {
      preHandler: anyone,
      schema: {
        querystring: z.object({ archived: z.enum(["true", "false"]).default("false") }),
        response: { 200: z.array(adminGameSchema) },
      },
    },
    async (request) => {
      const all = await loadGames(app.db);
      const archived = request.query.archived === "true";
      return all.filter((g) => (g.status === "archived") === archived);
    },
  );

  app.get(
    "/admin/games/:id",
    {
      preHandler: anyone,
      schema: { params: gameParams, response: { 200: adminGameDetailSchema } },
    },
    async (request) => {
      const game = await loadGame(app.db, request.params.id);
      const items = await app.db
        .select()
        .from(gameContent)
        .where(and(eq(gameContent.gameId, game.id), isNull(gameContent.archivedAt)))
        .orderBy(asc(gameContent.sortOrder), asc(gameContent.createdAt));
      return { ...game, items: items.map(toItem) };
    },
  );

  app.post(
    "/admin/games",
    {
      preHandler: admin,
      schema: { body: createGameRequestSchema, response: { 201: adminGameSchema } },
    },
    async (request, reply) => {
      const me = currentUser(request);
      const body = request.body;
      const type = serverGameType(body.typeId);
      if (!type) throw new HttpError(400, "tipo_desconhecido", "Tipo de jogo desconhecido.");
      const created = await withAuditedContent(app.db, me.id, async (tx, audit, version) => {
        await tx
          .insert(gameTypes)
          .values({ id: type.id, name: type.name, schemaVersion: type.schemaVersion })
          .onConflictDoNothing();
        const base = slugify(body.title);
        const taken = new Set(
          (
            await tx
              .select({ slug: games.slug })
              .from(games)
              .where(sql`${games.slug} = ${base} or ${games.slug} like ${`${base}-%`}`)
          ).map((r) => r.slug),
        );
        const [{ last } = { last: null }] = await tx
          .select({ last: max(games.sortOrder) })
          .from(games);
        const [row] = await tx
          .insert(games)
          .values({
            slug: freeSlug(base, taken),
            typeId: type.id,
            title: body.title,
            description: body.description,
            audience: body.audience,
            status: "hidden",
            sortOrder: (last ?? 0) + 1,
            version,
          })
          .returning({ id: games.id });
        if (!row) throw new Error("Falha ao criar jogo.");
        const game = await loadGame(tx, row.id);
        await audit({ action: "criar_jogo", entity: "game", entityId: row.id, after: game });
        return game;
      });
      return reply.status(201).send(created);
    },
  );

  app.patch(
    "/admin/games/:id",
    {
      preHandler: editors,
      schema: {
        params: gameParams,
        body: updateGameRequestSchema,
        response: { 200: adminGameSchema },
      },
    },
    async (request) => {
      const me = currentUser(request);
      const body = request.body;
      if ((body.status !== undefined || body.sortOrder !== undefined) && me.role !== "admin")
        throw new HttpError(403, "sem_permissao", "Só o administrador muda o estado e a ordem.");
      return withAuditedContent(app.db, me.id, async (tx, audit, version) => {
        const [locked] = await tx
          .select({ id: games.id })
          .from(games)
          .where(eq(games.id, request.params.id))
          .for("update");
        if (!locked) throw gameNotFound();
        const before = await loadGame(tx, locked.id);
        if (body.coverAssetId) {
          const [asset] = await tx
            .select({ id: assets.id })
            .from(assets)
            .where(eq(assets.id, body.coverAssetId));
          if (!asset) throw new HttpError(400, "imagem_nao_encontrada", "Imagem não encontrada.");
        }
        await tx
          .update(games)
          .set({
            ...(body.title !== undefined ? { title: body.title } : {}),
            ...(body.description !== undefined ? { description: body.description } : {}),
            ...(body.audience !== undefined ? { audience: body.audience } : {}),
            ...(body.coverAssetId !== undefined ? { coverAssetId: body.coverAssetId } : {}),
            ...(body.status !== undefined ? { status: body.status } : {}),
            ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
            version,
          })
          .where(eq(games.id, locked.id));
        const after = await loadGame(tx, locked.id);
        const action =
          body.status !== undefined && body.status !== before.status
            ? "mudar_estado_jogo"
            : "alterar_jogo";
        await audit({ action, entity: "game", entityId: locked.id, before, after });
        return after;
      });
    },
  );

  app.post(
    "/admin/games/:id/content",
    {
      preHandler: editors,
      schema: {
        params: gameParams,
        body: contentItemRequestSchema,
        response: { 201: adminContentItemSchema },
      },
    },
    async (request, reply) => {
      const me = currentUser(request);
      const item = await withAuditedContent(app.db, me.id, async (tx, audit, version) => {
        const [game] = await tx
          .select()
          .from(games)
          .where(eq(games.id, request.params.id))
          .for("update");
        if (!game) throw gameNotFound();
        const data = parseContent(game.typeId, request.body.data);
        const [{ last } = { last: null }] = await tx
          .select({ last: max(gameContent.sortOrder) })
          .from(gameContent)
          .where(and(eq(gameContent.gameId, game.id), isNull(gameContent.archivedAt)));
        const [row] = await tx
          .insert(gameContent)
          .values({ gameId: game.id, data, sortOrder: (last ?? 0) + 1, version })
          .returning();
        if (!row) throw new Error("Falha ao criar item.");
        await audit({
          action: "criar_conteudo",
          entity: "game_content",
          entityId: row.id,
          after: { gameId: game.id, data },
        });
        return toItem(row);
      });
      return reply.status(201).send(item);
    },
  );

  app.put(
    "/admin/games/:id/content/:itemId",
    {
      preHandler: editors,
      schema: {
        params: itemParams,
        body: contentItemRequestSchema,
        response: { 200: adminContentItemSchema },
      },
    },
    async (request) => {
      const me = currentUser(request);
      const { id, itemId } = request.params;
      return withAuditedContent(app.db, me.id, async (tx, audit, version) => {
        const [game] = await tx.select().from(games).where(eq(games.id, id));
        if (!game) throw gameNotFound();
        const [current] = await tx
          .select()
          .from(gameContent)
          .where(
            and(
              eq(gameContent.id, itemId),
              eq(gameContent.gameId, id),
              isNull(gameContent.archivedAt),
            ),
          )
          .for("update");
        if (!current) throw itemNotFound();
        const data = parseContent(game.typeId, request.body.data);
        const [row] = await tx
          .update(gameContent)
          .set({ data, version })
          .where(eq(gameContent.id, itemId))
          .returning();
        if (!row) throw new Error("Falha ao alterar item.");
        await audit({
          action: "alterar_conteudo",
          entity: "game_content",
          entityId: itemId,
          before: { data: current.data },
          after: { data },
        });
        return toItem(row);
      });
    },
  );

  /** "Excluir" pergunta: arquiva (some dos tablets, o registro fica). */
  app.post(
    "/admin/games/:id/content/:itemId/archive",
    { preHandler: editors, schema: { params: itemParams, response: { 204: z.null() } } },
    async (request, reply) => {
      const me = currentUser(request);
      const { id, itemId } = request.params;
      await withAuditedContent(app.db, me.id, async (tx, audit, version) => {
        const [row] = await tx
          .update(gameContent)
          .set({ archivedAt: new Date(), version })
          .where(
            and(
              eq(gameContent.id, itemId),
              eq(gameContent.gameId, id),
              isNull(gameContent.archivedAt),
            ),
          )
          .returning();
        if (!row) throw itemNotFound();
        await audit({
          action: "arquivar_conteudo",
          entity: "game_content",
          entityId: itemId,
          before: { gameId: id, data: row.data },
        });
      });
      return reply.status(204).send(null);
    },
  );
};
