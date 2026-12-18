import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { ASSET_MIME_TYPES } from "@hub/shared";

type AssetMime = (typeof ASSET_MIME_TYPES)[number];

/**
 * Descobre o formato pelos primeiros bytes do arquivo (não confia na extensão nem no
 * tipo que o navegador informou). Só PNG, JPEG e WebP; SVG fica de fora (pode ter script).
 */
export function detectImageMime(bytes: Buffer): AssetMime | null {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg";
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

const EXTENSIONS: Record<AssetMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Nome guardado da imagem. O nome original do arquivo não é guardado: algo como
 * "foto_maria.jpg" seria dado pessoal (revisão LGPD da fase 4).
 */
export function neutralFilename(sha256: string, mime: AssetMime): string {
  return `imagem-${sha256.slice(0, 8)}.${EXTENSIONS[mime]}`;
}

export function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Grava o arquivo com o nome igual ao hash. Escreve num temporário e renomeia, para
 * nunca existir arquivo pela metade com o nome final. Se já existe, não regrava.
 */
export async function storeAssetFile(dir: string, sha256: string, bytes: Buffer): Promise<void> {
  await mkdir(dir, { recursive: true });
  const finalPath = join(dir, sha256);
  const exists = await stat(finalPath).then(
    (s) => s.size === bytes.length,
    () => false,
  );
  if (exists) return;
  const tmp = join(dir, `.tmp-${randomUUID()}`);
  try {
    await writeFile(tmp, bytes);
    await rename(tmp, finalPath);
  } finally {
    await rm(tmp, { force: true });
  }
}
