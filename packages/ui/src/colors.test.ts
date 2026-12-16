import { describe, expect, it } from "vitest";

import { audienceColors, colors } from "./colors";
import { contrastRatio } from "./contrast";
import { cssVariables } from "./css";
import { palette } from "./palette";
import { ARCADE_MIN_FONT_SIZE, fontFamilies, textStyles } from "./typography";

/** Pares texto/fundo usados nas telas, com o mínimo WCAG exigido (AA = 4,5). */
const PAIRS: [string, keyof typeof colors, keyof typeof colors, number][] = [
  ["branco sobre primária", "onPrimary", "primary", 7],
  ["texto sobre acento", "onAccent", "accent", 4.5],
  ["branco sobre apoio forte", "onSupport", "supportStrong", 4.5],
  ["branco sobre sucesso", "onSuccess", "success", 4.5],
  ["branco sobre erro", "onError", "error", 4.5],
  ["texto sobre fundo", "text", "background", 7],
  ["texto sobre card", "text", "card", 7],
  ["título sobre fundo", "textTitle", "background", 4.5],
  ["texto suave sobre card", "textMuted", "card", 4.5],
  ["texto suave sobre fundo", "textMuted", "background", 4.5],
];

describe("contraste dos papéis de cor", () => {
  it.each(PAIRS)("%s", (_name, fg, bg, min) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(min);
  });

  it("confere os valores do documento (branco sobre azul-700 ≈ 9,0; rosa reprovado)", () => {
    expect(contrastRatio(palette.white, palette.blue[700])).toBeCloseTo(9.0, 1);
    expect(contrastRatio(palette.white, colors.decoration)).toBeLessThan(4.5);
  });
});

describe("tipografia", () => {
  it("Press Start 2P nunca abaixo de 13", () => {
    for (const style of Object.values(textStyles)) {
      if (style.fontFamily === fontFamilies.arcade) {
        expect(style.fontSize).toBeGreaterThanOrEqual(ARCADE_MIN_FONT_SIZE);
      }
    }
  });
});

describe("cssVariables", () => {
  it("gera a paleta com os nomes da página e os papéis como --cor-*", () => {
    const css = cssVariables();
    expect(css).toContain("--azul-700: #004890;");
    expect(css).toContain("--petroleo-500: #0080a5;");
    expect(css).toContain("--cor-primary: #004890;");
    expect(css).toContain("--cor-on-accent: #002550;");
    expect(css).toContain("--raio-card: 12px;");
    expect(css).not.toMatch(/https?:/);
  });
});

describe("etiquetas de público e cartão bloqueado", () => {
  it.each(Object.entries(audienceColors))("%s: texto legível (AA) sobre o fundo", (_, c) => {
    expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(4.5);
  });

  it("selo Bloqueado: branco sobre neutro-700 (AA)", () => {
    expect(contrastRatio(colors.card, colors.blockedBadge)).toBeGreaterThanOrEqual(4.5);
  });
});
