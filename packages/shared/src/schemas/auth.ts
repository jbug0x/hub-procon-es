import { z } from "zod";

import { idSchema, userRoleSchema } from "./common";

/** Login do painel: só servidores do Procon. Sem e-mail, sem CPF. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9._-]{3,32}$/,
    "Use de 3 a 32 letras minúsculas, números, ponto, hífen ou sublinhado",
  );

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 200;

/** Senha nova (criação ou troca). */
export const newPasswordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

/** No login não se revela a regra de senha: só limita o tamanho. */
export const loginRequestSchema = z.object({
  username: z.string().trim().toLowerCase().max(32),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const sessionUserSchema = z.object({
  id: idSchema,
  username: z.string(),
  role: userRoleSchema,
});
export type SessionUser = z.infer<typeof sessionUserSchema>;
