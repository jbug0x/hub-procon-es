import { describe, expect, it } from "vitest";

import { formatBytes, formatDuration } from "./ServerPage";

describe("formatos da página Servidor", () => {
  it("bytes em unidades legíveis, com vírgula", () => {
    expect(formatBytes(512)).toBe("512 bytes");
    expect(formatBytes(28_850)).toBe("28,2 KB");
    expect(formatBytes(3_512_717_312)).toBe("3,3 GB");
    expect(formatBytes(38_861_799_424)).toBe("36,2 GB");
    expect(formatBytes(200 * 1024 ** 3)).toBe("200 GB");
  });

  it("duração em dias, horas e minutos", () => {
    expect(formatDuration(30)).toBe("0 min");
    expect(formatDuration(7766)).toBe("2 h e 9 min");
    expect(formatDuration(3 * 86400 + 4 * 3600)).toBe("3 dias e 4 h");
    expect(formatDuration(86400)).toBe("1 dia e 0 h");
  });
});
