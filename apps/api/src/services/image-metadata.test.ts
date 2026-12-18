import { describe, expect, it } from "vitest";

import { stripImageMetadata } from "./image-metadata";

const GPS = "GPS -20.3155 -40.3128 Moto G";

const pngChunk = (type: string, data: Buffer | string) => {
  const d = Buffer.from(data);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(d.length);
  return Buffer.concat([len, Buffer.from(type, "latin1"), d, Buffer.alloc(4)]);
};
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const jpegSeg = (marker: number, data: Buffer | string) => {
  const d = Buffer.from(data);
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(d.length + 2, 2);
  return Buffer.concat([head, d]);
};

const webpChunk = (type: string, data: Buffer | string) => {
  const d = Buffer.from(data);
  const head = Buffer.alloc(8);
  head.write(type, 0, "ascii");
  head.writeUInt32LE(d.length, 4);
  return Buffer.concat([head, d, d.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};
const webp = (...chunks: Buffer[]) => {
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.write("RIFF", 0, "ascii");
  head.writeUInt32LE(4 + body.length, 4);
  head.write("WEBP", 8, "ascii");
  return Buffer.concat([head, body]);
};

describe("tirar metadados das imagens", () => {
  it("PNG: some eXIf/tEXt/iTXt/zTXt/tIME, ficam IHDR, IDAT e IEND", () => {
    const keep = [pngChunk("IHDR", Buffer.alloc(13)), pngChunk("IDAT", "pixels")];
    const png = Buffer.concat([
      PNG_SIG,
      keep[0]!,
      pngChunk("eXIf", GPS),
      pngChunk("tEXt", `Author\0${GPS}`),
      pngChunk("iTXt", GPS),
      keep[1]!,
      pngChunk("tIME", Buffer.alloc(7)),
      pngChunk("IEND", ""),
    ]);
    const out = stripImageMetadata(png, "image/png")!;
    expect(out.toString("latin1")).not.toContain("GPS");
    expect(out.equals(Buffer.concat([PNG_SIG, ...keep, pngChunk("IEND", "")]))).toBe(true);
  });

  it("JPEG: some APP1 (EXIF/XMP), APP13 e comentário; fica JFIF, ICC e os dados da imagem", () => {
    const jfif = jpegSeg(0xe0, "JFIF\0");
    const icc = jpegSeg(0xe2, "ICC_PROFILE\0");
    const sos = Buffer.concat([
      jpegSeg(0xda, Buffer.alloc(10)),
      Buffer.from("dados"),
      Buffer.from([0xff, 0xd9]),
    ]);
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      jfif,
      jpegSeg(0xe1, `Exif\0\0${GPS}`),
      jpegSeg(0xe1, `http://ns.adobe.com/xap/1.0/\0${GPS}`),
      icc,
      jpegSeg(0xed, GPS),
      jpegSeg(0xfe, GPS),
      sos,
    ]);
    const out = stripImageMetadata(jpeg, "image/jpeg")!;
    expect(out.toString("latin1")).not.toContain("GPS");
    expect(out.equals(Buffer.concat([Buffer.from([0xff, 0xd8]), jfif, icc, sos]))).toBe(true);
  });

  it("WebP: some EXIF e XMP, ajusta o tamanho RIFF e desliga os avisos no VP8X", () => {
    const vp8x = Buffer.alloc(10);
    vp8x[0] = 0x08 | 0x04 | 0x10; // EXIF + XMP + alfa
    const img = webpChunk("VP8L", "pixels!");
    const out = stripImageMetadata(
      webp(webpChunk("VP8X", vp8x), img, webpChunk("EXIF", GPS), webpChunk("XMP ", GPS)),
      "image/webp",
    )!;
    expect(out.toString("latin1")).not.toContain("GPS");
    const cleanVp8x = Buffer.from(vp8x);
    cleanVp8x[0] = 0x10;
    expect(out.equals(webp(webpChunk("VP8X", cleanVp8x), img))).toBe(true);
  });

  it("estrutura quebrada é recusada (null), em vez de guardada sem conferir", () => {
    expect(
      stripImageMetadata(Buffer.concat([PNG_SIG, Buffer.from("lixo")]), "image/png"),
    ).toBeNull();
    expect(
      stripImageMetadata(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]), "image/jpeg"),
    ).toBeNull();
    expect(stripImageMetadata(webp(Buffer.from("VP8L")), "image/webp")).toBeNull();
  });
});
