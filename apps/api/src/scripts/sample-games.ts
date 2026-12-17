// Cadastra jogos de EXEMPLO no banco (para ver o hub do tablet enquanto o painel não existe):
//   pnpm --filter @hub/api sample-games <usuario-admin> [--atualizar]
// `--atualizar` republica os que já existem (título, público, estado) com versão nova e
// troca as perguntas (as antigas são arquivadas, nunca apagadas).
// Rodar de novo não duplica (pula o que já existe). Fica na auditoria em nome do admin.
// Não use em produção: as perguntas são exemplos para revisão (sample-games/questions.ts).
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { type GameAudience, type GameStatus, usernameSchema } from "@hub/shared";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { loadConfig } from "../config";
import { createDatabase } from "../db/client";
import { withContentVersion } from "../db/content-version";
import { loadLocalEnv } from "../db/env";
import { assets, auditLog, gameContent, games, gameTypes, users } from "../db/schema";
import { SAMPLE_QUESTIONS } from "./sample-games/questions";

interface Sample {
  slug: string;
  typeId: "quiz" | "memoria";
  title: string;
  description: string;
  audience: GameAudience;
  status: GameStatus;
  icon: string;
}

const SAMPLES: Sample[] = [
  {
    slug: "exemplo-golpes-digitais",
    typeId: "quiz",
    title: "Quiz dos Golpes Digitais",
    description: "Descubra os golpes antes que eles te peguem",
    audience: "todos",
    status: "active",
    icon: "golpes.png",
  },
  {
    slug: "exemplo-turminha",
    typeId: "quiz",
    title: "Quiz da Turminha",
    description: "Direitos do consumidor para crianças",
    audience: "criancas",
    status: "active",
    icon: "turminha.png",
  },
  {
    slug: "exemplo-melhor-idade",
    typeId: "quiz",
    title: "Quiz da Melhor Idade",
    description: "Proteja-se em compras e contratos",
    audience: "idosos",
    status: "active",
    icon: "melhor-idade.png",
  },
  {
    slug: "exemplo-consumidor",
    typeId: "quiz",
    title: "Quiz do Consumidor",
    description: "Teste o que você sabe sobre o CDC",
    audience: "adultos",
    status: "active",
    icon: "consumidor.png",
  },
  {
    slug: "exemplo-memoria",
    typeId: "memoria",
    title: "Jogo da Memória",
    description: "Em breve",
    audience: "todos",
    status: "blocked",
    icon: "memoria.png",
  },
];

const GAME_TYPES = [
  { id: "quiz", name: "Quiz", schemaVersion: 1 },
  { id: "memoria", name: "Jogo da memória", schemaVersion: 1 },
];

const parsed = usernameSchema.safeParse(process.argv[2] ?? "");
if (!parsed.success) {
  console.error("Uso: pnpm --filter @hub/api sample-games <usuario-admin> [--atualizar]");
  process.exit(1);
}

const refresh = process.argv.includes("--atualizar");

loadLocalEnv();
const config = loadConfig();
const iconsDir = join(dirname(fileURLToPath(import.meta.url)), "sample-games");
const { db, close } = createDatabase(config.DATABASE_URL);
try {
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, parsed.data), eq(users.role, "admin"), eq(users.active, true)));
  if (!admin) {
    console.error(`Não há admin ativo chamado "${parsed.data}". Crie com create-admin.`);
    process.exitCode = 1;
  } else {
    const existing = new Set(
      (
        await db
          .select({ slug: games.slug })
          .from(games)
          .where(
            inArray(
              games.slug,
              SAMPLES.map((s) => s.slug),
            ),
          )
      ).map((r) => r.slug),
    );
    const todo = SAMPLES.filter((s) => !existing.has(s.slug));
    const again = refresh ? SAMPLES.filter((s) => existing.has(s.slug)) : [];

    // Imagens primeiro, em disco (nome = hash); o banco só aponta para elas.
    await mkdir(config.ASSETS_DIR, { recursive: true });
    const files = new Map<string, { sha256: string; size: number }>();
    for (const s of todo) {
      const bytes = await readFile(join(iconsDir, s.icon));
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      await copyFile(join(iconsDir, s.icon), join(config.ASSETS_DIR, sha256));
      files.set(s.slug, { sha256, size: bytes.length });
    }

    // Sem nada novo, não abre versão de conteúdo (os tablets não teriam o que baixar).
    const created =
      todo.length + again.length === 0
        ? []
        : await withContentVersion(db, async (tx, version) => {
            await tx.insert(gameTypes).values(GAME_TYPES).onConflictDoNothing();
            let order = 0;
            const names: string[] = [];
            for (const s of SAMPLES) {
              order++;
              const file = files.get(s.slug);
              if (!file) continue;
              const [asset] = await tx
                .insert(assets)
                .values({
                  sha256: file.sha256,
                  filename: s.icon,
                  mime: "image/png",
                  size: file.size,
                  createdBy: admin.id,
                })
                .onConflictDoUpdate({ target: assets.sha256, set: { filename: s.icon } })
                .returning({ id: assets.id });
              const [game] = await tx
                .insert(games)
                .values({
                  slug: s.slug,
                  typeId: s.typeId,
                  title: s.title,
                  description: s.description,
                  audience: s.audience,
                  status: s.status,
                  coverAssetId: asset?.id,
                  sortOrder: order,
                  version,
                })
                .returning({ id: games.id });
              await tx.insert(auditLog).values({
                userId: admin.id,
                action: "criar_jogo_exemplo_pelo_terminal",
                entity: "game",
                entityId: game?.id,
                after: { slug: s.slug, title: s.title, status: s.status, audience: s.audience },
              });
              names.push(s.title);
            }
            for (const s of again) {
              const [before] = await tx
                .select({
                  slug: games.slug,
                  title: games.title,
                  status: games.status,
                  audience: games.audience,
                })
                .from(games)
                .where(eq(games.slug, s.slug));
              const [game] = await tx
                .update(games)
                .set({
                  title: s.title,
                  description: s.description,
                  audience: s.audience,
                  status: s.status,
                  version,
                })
                .where(eq(games.slug, s.slug))
                .returning({ id: games.id });
              await tx.insert(auditLog).values({
                userId: admin.id,
                action: "atualizar_jogo_exemplo_pelo_terminal",
                entity: "game",
                entityId: game?.id,
                before,
                after: { slug: s.slug, title: s.title, status: s.status, audience: s.audience },
              });
              names.push(`${s.title} (atualizado)`);
            }
            return names;
          });

    // Perguntas: só para jogo sem perguntas ativas (ou todos, com --atualizar).
    const quizGames = await db
      .select({ id: games.id, slug: games.slug })
      .from(games)
      .where(inArray(games.slug, Object.keys(SAMPLE_QUESTIONS)));
    const withQuestions = new Set(
      (
        await db
          .selectDistinct({ gameId: gameContent.gameId })
          .from(gameContent)
          .where(
            and(
              inArray(
                gameContent.gameId,
                quizGames.map((g) => g.id),
              ),
              isNull(gameContent.archivedAt),
            ),
          )
      ).map((r) => r.gameId),
    );
    const fill = quizGames.filter((g) => refresh || !withQuestions.has(g.id));
    const filled =
      fill.length === 0
        ? []
        : await withContentVersion(db, async (tx, version) => {
            const names: string[] = [];
            for (const g of fill) {
              const list = SAMPLE_QUESTIONS[g.slug] ?? [];
              const archived = await tx
                .update(gameContent)
                .set({ archivedAt: new Date(), version })
                .where(and(eq(gameContent.gameId, g.id), isNull(gameContent.archivedAt)))
                .returning({ id: gameContent.id });
              await tx
                .insert(gameContent)
                .values(list.map((data, i) => ({ gameId: g.id, data, sortOrder: i + 1, version })));
              await tx.insert(auditLog).values({
                userId: admin.id,
                action: "cadastrar_perguntas_exemplo_pelo_terminal",
                entity: "game",
                entityId: g.id,
                before: { perguntasAtivas: archived.length },
                after: { perguntasAtivas: list.length },
              });
              names.push(`${g.slug} (${list.length})`);
            }
            return names;
          });

    if (created.length + filled.length === 0)
      console.warn(
        "Os jogos e perguntas de exemplo já existem; nada a fazer (use --atualizar para republicar).",
      );
    else {
      if (created.length > 0) console.warn(`Jogos publicados: ${created.join(", ")}.`);
      if (filled.length > 0) console.warn(`Perguntas publicadas: ${filled.join(", ")}.`);
      console.warn("Os tablets recebem na próxima sincronização.");
    }
  }
} finally {
  await close();
}
