import { readFile } from "node:fs/promises";

import {
  type AdminServerStatus,
  type ServerAlert,
  type ServerStatusFile,
  serverStatusFileSchema,
} from "@hub/shared";
import { sql } from "drizzle-orm";

import type { Database } from "../db/client";

/** Sem coleta nova há mais que isso: o script (cron) provavelmente parou. */
export const STATUS_STALE_SECONDS = 15 * 60;
/** Backup mais velho que isso: o das 2h30 falhou. */
export const BACKUP_MAX_AGE_HOURS = 26;
const DISK_WARN = 0.85;
const DISK_CRITICAL = 0.95;
const MEMORY_WARN = 0.1;

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Alertas da página Servidor, do mais grave para o menos. */
export function serverAlerts(
  status: ServerStatusFile,
  ageSeconds: number,
  now: Date,
): ServerAlert[] {
  const alerts: ServerAlert[] = [];
  const grave = (message: string) => alerts.push({ level: "grave", message });
  const aviso = (message: string) => alerts.push({ level: "aviso", message });

  if (ageSeconds > STATUS_STALE_SECONDS) {
    grave(
      `Os dados do servidor não são atualizados há ${Math.round(ageSeconds / 60)} minutos. Confira o cron do status.py.`,
    );
  }

  for (const c of status.containers) {
    const done = c.service === "migrate";
    if (done) {
      if (c.state === "exited" && c.exitCode !== 0)
        grave(`As migrations falharam (código ${c.exitCode ?? "?"}).`);
      continue;
    }
    if (c.state !== "running") grave(`O serviço ${c.service} está parado (${c.state}).`);
    else if (c.health === "unhealthy") grave(`O serviço ${c.service} não está saudável.`);
  }
  for (const service of ["api", "postgres"]) {
    if (!status.containers.some((c) => c.service === service))
      grave(`O serviço ${service} não aparece no Docker.`);
  }

  const used = 1 - status.disk.freeBytes / Math.max(status.disk.totalBytes, 1);
  if (used >= DISK_CRITICAL) grave(`Disco quase cheio: ${pct(used)} usado.`);
  else if (used >= DISK_WARN) aviso(`Disco com ${pct(used)} usado.`);

  const free = status.memory.availableBytes / Math.max(status.memory.totalBytes, 1);
  if (free < MEMORY_WARN) aviso(`Pouca memória livre: ${pct(free)}.`);

  const latest = status.backups.latest;
  if (!latest) grave("Nenhum backup encontrado no servidor.");
  else {
    const hours = (now.getTime() - new Date(latest.at).getTime()) / 3_600_000;
    if (hours > BACKUP_MAX_AGE_HOURS)
      grave(`O último backup tem ${Math.floor(hours)} horas. O backup diário pode ter falhado.`);
  }

  if (status.updates.security > 0)
    aviso(
      `${status.updates.security} ${status.updates.security === 1 ? "atualização de segurança pendente" : "atualizações de segurança pendentes"}.`,
    );
  if (status.updates.rebootRequired) aviso("O servidor pede reinício para concluir atualizações.");

  return alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === "grave" ? -1 : 1));
}

async function databaseSize(db: Database): Promise<number> {
  const res = await db.execute<{ size: string }>(
    sql`select pg_database_size(current_database())::text as size`,
  );
  return Number(res.rows[0]?.size ?? 0);
}

/** Lê o resumo gravado pelo `status.py` e junta o tamanho do banco e os alertas. */
export async function serverStatus(
  db: Database,
  file: string | undefined,
  now = new Date(),
): Promise<AdminServerStatus> {
  const database = { sizeBytes: await databaseSize(db) };
  if (!file)
    return {
      available: false,
      reason: "Este ambiente não tem o coletor do servidor (só no servidor da Prodest).",
      database,
    };

  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    return {
      available: false,
      reason: "O arquivo de situação ainda não existe. Confira o cron do status.py no servidor.",
      database,
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const status = serverStatusFileSchema.safeParse(parsed);
  if (!status.success)
    return {
      available: false,
      reason: "O arquivo de situação está num formato que esta versão não entende.",
      database,
    };

  const ageSeconds = Math.max(
    0,
    Math.round((now.getTime() - new Date(status.data.collectedAt).getTime()) / 1000),
  );
  return {
    available: true,
    ageSeconds,
    status: status.data,
    database,
    alerts: serverAlerts(status.data, ageSeconds, now),
  };
}
