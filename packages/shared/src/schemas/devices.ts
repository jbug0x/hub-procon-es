import { z } from "zod";

import { idSchema } from "./common";

/** Código de registro gerado pelo admin no painel: 8 caracteres fáceis de digitar. */
export const REGISTRATION_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REGISTRATION_CODE_LENGTH = 8;

export const registrationCodeSchema = z
  .string()
  .transform((code) => code.trim().toUpperCase().replace(/[\s-]/g, ""))
  .pipe(
    z
      .string()
      .regex(
        new RegExp(`^[${REGISTRATION_CODE_ALPHABET}]{${REGISTRATION_CODE_LENGTH}}$`),
        "Código inválido",
      ),
  );

/** `POST /devices/register`: o tablet troca o código pelo seu token. */
export const registerDeviceRequestSchema = z.object({
  code: registrationCodeSchema,
});
export type RegisterDeviceRequest = z.infer<typeof registerDeviceRequestSchema>;

export const registerDeviceResponseSchema = z.object({
  deviceId: idSchema,
  name: z.string(),
  token: z.string().min(32),
});
export type RegisterDeviceResponse = z.infer<typeof registerDeviceResponseSchema>;

/** `GET /devices/me`: o tablet confere se o token vale nesse servidor (e se é o mesmo registro). */
export const deviceMeResponseSchema = z.object({ deviceId: idSchema, name: z.string() });
export type DeviceMeResponse = z.infer<typeof deviceMeResponseSchema>;

/** Nome do tablet dado pelo admin (ex.: "Tablet 03 - Recepção"). Nunca dado de pessoa. */
export const deviceNameSchema = z.string().trim().min(1).max(60);
