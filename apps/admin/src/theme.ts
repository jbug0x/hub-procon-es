import nunito from "@hub/ui/fonts/Nunito[wght].ttf?url";
import openSans from "@hub/ui/fonts/OpenSans[wdth,wght].ttf?url";
import pressStart from "@hub/ui/fonts/PressStart2P-Regular.ttf?url";
import { cssVariables } from "@hub/ui";

/**
 * Cores e fontes do painel vêm de `@hub/ui` (identidade visual). Fontes empacotadas no
 * build, nunca carregadas de fora (ADR 0004).
 */
export function themeCss(): string {
  return [
    face("Nunito", nunito, "200 1000"),
    face("Open Sans", openSans, "300 800"),
    face("Press Start 2P", pressStart, "400"),
    cssVariables(),
  ].join("\n");
}

function face(family: string, url: string, weight: string) {
  return `@font-face { font-family: "${family}"; src: url("${url}") format("truetype"); font-weight: ${weight}; font-display: swap; }`;
}
