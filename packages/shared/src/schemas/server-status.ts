import { z } from "zod";

import { dateTimeSchema } from "./common";

/**
 * Situação do servidor (ADR 0012). Um script no próprio servidor
 * (`infra/producao/status.py`, cron do root) grava este resumo num arquivo; a API só lê
 * e acrescenta o tamanho do banco. A API não tem acesso ao Docker nem ao sistema.
 */

const bytes = z.number().int().min(0);

export const serverContainerSchema = z.object({
  /** Serviço do compose (postgres, api, migrate). */
  service: z.string(),
  /** running, exited, restarting… */
  state: z.string(),
  /** healthy, unhealthy, starting; nulo se o container não tem healthcheck. */
  health: z.string().nullable(),
  /** Código de saída (importa para o `migrate`, que termina depois de rodar). */
  exitCode: z.int().nullable(),
  /** Imagem em uso (ex.: hub-procon-api:58147f6). */
  image: z.string(),
});

export const serverBackupSchema = z.object({
  at: dateTimeSchema,
  dbBytes: bytes,
  imagesBytes: bytes,
});

/** O que `status.py` grava. Mudou o formato? Suba `version` e trate os dois aqui. */
export const serverStatusFileSchema = z.object({
  version: z.literal(1),
  collectedAt: dateTimeSchema,
  hostname: z.string(),
  os: z.string(),
  kernel: z.string(),
  uptimeSeconds: z.number().min(0),
  cpus: z.int().min(1),
  /** Carga média de 1, 5 e 15 minutos. */
  load: z.tuple([z.number(), z.number(), z.number()]),
  memory: z.object({ totalBytes: bytes, availableBytes: bytes }),
  disk: z.object({ totalBytes: bytes, freeBytes: bytes }),
  containers: z.array(serverContainerSchema),
  backups: z.object({
    count: z.int().min(0),
    totalBytes: bytes,
    latest: serverBackupSchema.nullable(),
  }),
  updates: z.object({
    /** Quando o apt foi consultado (o script faz isso de hora em hora). */
    checkedAt: dateTimeSchema.nullable(),
    security: z.int().min(0),
    total: z.int().min(0),
    rebootRequired: z.boolean(),
  }),
});
export type ServerStatusFile = z.infer<typeof serverStatusFileSchema>;

export const SERVER_ALERT_LEVELS = ["aviso", "grave"] as const;
export const serverAlertSchema = z.object({
  level: z.enum(SERVER_ALERT_LEVELS),
  message: z.string(),
});
export type ServerAlert = z.infer<typeof serverAlertSchema>;

/** Resposta de `GET /admin/server` (só administradores). */
export const adminServerStatusSchema = z.discriminatedUnion("available", [
  z.object({
    available: z.literal(false),
    /** Por que não há dados (ex.: ambiente de desenvolvimento, sem o script). */
    reason: z.string(),
    database: z.object({ sizeBytes: bytes }),
  }),
  z.object({
    available: z.literal(true),
    /** Segundos desde a última coleta. */
    ageSeconds: z.number().min(0),
    status: serverStatusFileSchema,
    database: z.object({ sizeBytes: bytes }),
    alerts: z.array(serverAlertSchema),
  }),
]);
export type AdminServerStatus = z.infer<typeof adminServerStatusSchema>;
