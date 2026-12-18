import type { ASSET_MIME_TYPES } from "@hub/shared";

type AssetMime = (typeof ASSET_MIME_TYPES)[number];

/**
 * Tira os metadados de uma imagem antes de guardar (LGPD, revisão da fase 4): foto de
 * celular traz GPS, modelo e número de série do aparelho e data e hora no EXIF/XMP, e a
 * imagem vai para todos os tablets. Só remove blocos inteiros; os pixels não mudam.
 *
 * Devolve `null` se o arquivo não tem a estrutura esperada: melhor recusar do que guardar
 * algo que não conseguimos conferir.
 */
export function stripImageMetadata(bytes: Buffer, mime: AssetMime): Buffer | null {
  try {
    if (mime === "image/jpeg") return stripJpeg(bytes);
    if (mime === "image/png") return stripPng(bytes);
    return stripWebp(bytes);
  } catch {
    return null;
  }
}

// ───────────── JPEG ─────────────
// Segmentos: FF + marcador + tamanho (2 bytes, inclui o próprio tamanho). Depois do SOS
// (FFDA) vêm os dados comprimidos até o fim: copiados como estão.

/** APP1 (EXIF/XMP), APP12 (Ducky), APP13 (Photoshop/IPTC) e COM (comentário). */
const JPEG_DROP = new Set([0xe1, 0xec, 0xed, 0xfe]);

function stripJpeg(b: Buffer): Buffer | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const parts: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    let marker = b[i + 1];
    // Bytes de preenchimento (FF FF …) antes do marcador.
    while (marker === 0xff) {
      i++;
      marker = b[i + 1];
    }
    if (marker === undefined) return null;
    // Marcadores sem tamanho.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(b.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (marker === 0xd9) {
      parts.push(b.subarray(i, i + 2));
      break;
    }
    if (i + 4 > b.length) return null;
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) return null;
    const end = i + 2 + len;
    if (marker === 0xda) {
      // Início dos dados da imagem: o resto vai inteiro.
      parts.push(b.subarray(i));
      return Buffer.concat(parts);
    }
    if (!JPEG_DROP.has(marker)) parts.push(b.subarray(i, end));
    i = end;
  }
  return Buffer.concat(parts);
}

// ───────────── PNG ─────────────
// Pedaços: tamanho (4, big-endian) + tipo (4) + dados + CRC (4).

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_DROP = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

function stripPng(b: Buffer): Buffer | null {
  if (!b.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const parts: Buffer[] = [PNG_SIGNATURE];
  let i = 8;
  let ended = false;
  while (i < b.length) {
    if (i + 12 > b.length) return null;
    const len = b.readUInt32BE(i);
    const type = b.toString("latin1", i + 4, i + 8);
    const end = i + 12 + len;
    if (end > b.length) return null;
    if (!PNG_DROP.has(type)) parts.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") {
      ended = true;
      break;
    }
  }
  return ended ? Buffer.concat(parts) : null;
}

// ───────────── WebP ─────────────
// RIFF (tamanho little-endian) + "WEBP" + pedaços: tipo (4) + tamanho (4, LE) + dados,
// com 1 byte de preenchimento se o tamanho for ímpar.

const WEBP_DROP = new Set(["EXIF", "XMP "]);
/** Bits do cabeçalho VP8X que avisam que há EXIF (0x08) ou XMP (0x04). */
const VP8X_META_FLAGS = 0x08 | 0x04;

function stripWebp(b: Buffer): Buffer | null {
  if (
    b.length < 12 ||
    b.toString("ascii", 0, 4) !== "RIFF" ||
    b.toString("ascii", 8, 12) !== "WEBP"
  )
    return null;
  const riffEnd = 8 + b.readUInt32LE(4);
  if (riffEnd > b.length) return null;
  const parts: Buffer[] = [];
  let i = 12;
  while (i < riffEnd) {
    if (i + 8 > riffEnd) return null;
    const type = b.toString("ascii", i, i + 4);
    const len = b.readUInt32LE(i + 4);
    const end = i + 8 + len + (len % 2);
    if (end > riffEnd + (len % 2)) return null;
    if (!WEBP_DROP.has(type)) {
      const chunk = Buffer.from(b.subarray(i, Math.min(end, b.length)));
      if (type === "VP8X" && len >= 1) chunk[8] = (chunk[8] ?? 0) & ~VP8X_META_FLAGS;
      parts.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(parts);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}
