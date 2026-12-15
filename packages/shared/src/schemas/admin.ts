import { z } from "zod";

import { dateTimeSchema, idSchema, sha256Schema, userRoleSchema } from "./common";
import { newPasswordSchema, usernameSchema } from "./auth";
import { deviceNameSchema } from "./devices";

// ───────────── Usuários do painel (só admin) ─────────────

export const adminUserSchema = z.object({
  id: idSchema,
  username: z.string(),
  role: userRoleSchema,
  active: z.boolean(),
  createdAt: dateTimeSchema,
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const createUserRequestSchema = z.object({
  username: usernameSchema,
  password: newPasswordSchema,
  role: userRoleSchema,
});
export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;

/** Só os campos enviados mudam. Desativar ou trocar a senha derruba as sessões do usuário. */
export const updateUserRequestSchema = z
  .object({
    role: userRoleSchema.optional(),
    active: z.boolean().optional(),
    password: newPasswordSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Nada para alterar.");
export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>;

/** Troca da própria senha (qualquer perfil). */
export const changeOwnPasswordRequestSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: newPasswordSchema,
});

// ───────────── Tablets (só admin) ─────────────

export const adminDeviceSchema = z.object({
  id: idSchema,
  name: z.string(),
  active: z.boolean(),
  registeredAt: dateTimeSchema,
  lastSyncAt: dateTimeSchema.nullable(),
});
export type AdminDevice = z.infer<typeof adminDeviceSchema>;

export const createRegistrationCodeRequestSchema = z.object({ deviceName: deviceNameSchema });

export const registrationCodeResponseSchema = z.object({
  code: z.string(),
  deviceName: z.string(),
  expiresAt: dateTimeSchema,
});
export type RegistrationCodeResponse = z.infer<typeof registrationCodeResponseSchema>;

export const updateDeviceRequestSchema = z
  .object({ name: deviceNameSchema.optional(), active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Nada para alterar.");

// ───────────── Auditoria (só admin) ─────────────

export const auditEntrySchema = z.object({
  id: z.int(),
  username: z.string(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string().nullable(),
  before: z.unknown(),
  after: z.unknown(),
  at: dateTimeSchema,
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Paginação: traz entradas com id menor que este. */
  before: z.coerce.number().int().min(1).optional(),
});

// ───────────── Imagens (admin e editor) ─────────────

/** Formatos aceitos. SVG fica de fora: pode carregar script. */
export const ASSET_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const ASSET_MAX_BYTES = 5 * 1024 * 1024;

export const assetSchema = z.object({
  id: idSchema,
  sha256: sha256Schema,
  filename: z.string(),
  mime: z.enum(ASSET_MIME_TYPES),
  size: z.int().min(1),
  createdAt: dateTimeSchema,
});
export type Asset = z.infer<typeof assetSchema>;
