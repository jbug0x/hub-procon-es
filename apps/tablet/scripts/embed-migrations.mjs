// Embute as migrations do drizzle-kit (drizzle/*.sql) num módulo TypeScript, para
// irem dentro do APK sem precisar de plugin de bundler para arquivos .sql.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const journal = JSON.parse(readFileSync(join(root, "drizzle/meta/_journal.json"), "utf8"));
const migrations = journal.entries.map((e) => ({
  tag: e.tag,
  statements: readFileSync(join(root, "drizzle", `${e.tag}.sql`), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean),
}));
const out = `// Gerado por scripts/embed-migrations.mjs a partir de drizzle/. Não edite à mão.
export const MIGRATIONS: readonly { tag: string; statements: readonly string[] }[] = ${JSON.stringify(migrations, null, 2)};
`;
writeFileSync(join(root, "src/db/migrations.generated.ts"), out);
console.warn(`${migrations.length} migration(s) embutida(s).`);
