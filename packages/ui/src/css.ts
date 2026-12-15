import { colors } from "./colors";
import { cardShadow, radius } from "./layout";
import { palette, type PaletteScale } from "./palette";
import { webFontFamilies } from "./typography";

const SCALE_NAMES: Record<PaletteScale, string> = {
  blue: "azul",
  gold: "dourado",
  teal: "petroleo",
  pink: "rosa",
  success: "sucesso",
  error: "erro",
  neutral: "neutro",
};

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * Variáveis CSS para o painel web (`:root { ... }`), com os mesmos nomes da página
 * de identidade visual para a paleta (`--azul-700`) e `--cor-<papel>` para os papéis.
 */
export function cssVariables(): string {
  const lines: string[] = [];
  for (const [scale, name] of Object.entries(SCALE_NAMES) as [PaletteScale, string][]) {
    for (const [step, hex] of Object.entries(palette[scale]))
      lines.push(`--${name}-${step}: ${hex};`);
  }
  lines.push(`--branco: ${palette.white};`);
  for (const [token, hex] of Object.entries(colors)) lines.push(`--cor-${kebab(token)}: ${hex};`);
  lines.push(`--raio-card: ${radius.card}px;`, `--raio-botao: ${radius.button}px;`);
  lines.push(`--sombra-card: ${cardShadow.css};`);
  for (const [role, stack] of Object.entries(webFontFamilies))
    lines.push(`--fonte-${role}: ${stack};`);
  return `:root {\n${lines.map((l) => `  ${l}`).join("\n")}\n}\n`;
}
