/**
 * Fontes (arquivos em packages/ui/fonts, licença SIL OFL, sempre empacotados).
 *
 * - display: Nunito, títulos, botões, abas, etiquetas.
 * - body: Open Sans, texto corrido (a fonte do site do Procon-ES).
 * - arcade: Press Start 2P, placar, apelidos e ranking. Só texto curto e grande.
 *
 * No Android cada peso é uma família própria (`fontFamilies`), porque o React Native
 * não usa os eixos das fontes variáveis. No navegador, o painel usa a fonte variável
 * com `font-weight` (`webFontFamilies`).
 */
export const fontFamilies = {
  display: {
    600: "Nunito-SemiBold",
    700: "Nunito-Bold",
    800: "Nunito-ExtraBold",
    900: "Nunito-Black",
  },
  body: {
    400: "OpenSans-Regular",
    600: "OpenSans-SemiBold",
    700: "OpenSans-Bold",
  },
  arcade: "PressStart2P-Regular",
} as const;

export const webFontFamilies = {
  display: '"Nunito", system-ui, sans-serif',
  body: '"Open Sans", system-ui, "Segoe UI", Roboto, Arial, sans-serif',
  arcade: '"Press Start 2P", monospace',
} as const;

interface TextStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  textTransform?: "uppercase";
}

/** Estilos de texto do tablet (tamanhos em dp). */
export const textStyles = {
  /** Título de tela: Nunito 900, 28–32. */
  screenTitle: { fontFamily: fontFamilies.display[900], fontSize: 30, lineHeight: 36 },
  /** Título de seção: Nunito 900, caixa alta, 16–20 (com traço `decoration` embaixo). */
  sectionTitle: {
    fontFamily: fontFamilies.display[900],
    fontSize: 18,
    lineHeight: 24,
    textTransform: "uppercase",
  },
  /** Texto corrido: Open Sans 400, 18. */
  body: { fontFamily: fontFamilies.body[400], fontSize: 18, lineHeight: 27 },
  bodyStrong: { fontFamily: fontFamilies.body[700], fontSize: 18, lineHeight: 27 },
  /** Descrições e legendas. */
  caption: { fontFamily: fontFamilies.body[400], fontSize: 15, lineHeight: 21 },
  /** Botão: Nunito 800, 17–18. */
  button: { fontFamily: fontFamilies.display[800], fontSize: 18, lineHeight: 22 },
  /** Etiquetas e abas. */
  label: { fontFamily: fontFamilies.display[700], fontSize: 15, lineHeight: 20 },
  /** Placar: Press Start 2P, 64. */
  score: { fontFamily: fontFamilies.arcade, fontSize: 64, lineHeight: 76 },
  /** Apelido em destaque (fim de jogo, pódio). */
  nicknameLarge: { fontFamily: fontFamilies.arcade, fontSize: 30, lineHeight: 40 },
  /** Linha do ranking: nunca abaixo de 13. */
  nickname: { fontFamily: fontFamilies.arcade, fontSize: 15, lineHeight: 22 },
} as const satisfies Record<string, TextStyle>;

/** Menor tamanho aceito para Press Start 2P. */
export const ARCADE_MIN_FONT_SIZE = 13;
