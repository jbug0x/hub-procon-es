import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { palette, type PaletteScale } from "./palette";

const DOC = fileURLToPath(new URL("../../../docs/design/identidade-visual.md", import.meta.url));
const DOC_NAMES: Record<string, PaletteScale> = {
  azul: "blue",
  dourado: "gold",
  petroleo: "teal",
  rosa: "pink",
  sucesso: "success",
  erro: "error",
  neutro: "neutral",
};
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

describe("paleta", () => {
  it("é a mesma da tabela de escalas em docs/design/identidade-visual.md", () => {
    const doc = readFileSync(DOC, "utf8");
    let rows = 0;
    for (const line of doc.split("\n")) {
      const cells = line.split("|").map((c) => c.trim());
      const scale = DOC_NAMES[cells[1] ?? ""];
      if (!scale) continue;
      rows++;
      const hexes = cells.slice(2, 12).map((c) => /#[0-9a-f]{6}/i.exec(c)?.[0]?.toLowerCase());
      expect(hexes, `escala ${cells[1]}`).toEqual(STEPS.map((s) => palette[scale][s]));
    }
    expect(rows).toBe(Object.keys(DOC_NAMES).length);
  });
});
