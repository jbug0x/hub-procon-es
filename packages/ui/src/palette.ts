/**
 * Escalas de cor da identidade visual (docs/design/identidade-visual.md).
 * Calculadas em OKLCH a partir das cores do site do Procon-ES. Não edite um valor
 * aqui sem mudar o documento: o teste `palette.test.ts` confere os dois.
 */
export const palette = {
  /** Azul Procon (#004890, degrau 700): cor principal. */
  blue: {
    50: "#f1f7ff",
    100: "#e2ecf9",
    200: "#c9d9ed",
    300: "#a9c0de",
    400: "#7d9ec9",
    500: "#517cb3",
    600: "#3164a3",
    700: "#004890",
    800: "#013974",
    900: "#002550",
  },
  /** Dourado da logo (#c09820, degrau 400): acento. */
  gold: {
    50: "#fff6e1",
    100: "#ffe9b6",
    200: "#f1d58e",
    300: "#dbba64",
    400: "#c09820",
    500: "#95761c",
    600: "#796018",
    700: "#5e4a14",
    800: "#473911",
    900: "#2f250c",
  },
  /** Petróleo da barra do Governo do ES (#0080a5, degrau 500): apoio. */
  teal: {
    50: "#edf9fe",
    100: "#d3f1fe",
    200: "#b4dff3",
    300: "#90c7df",
    400: "#5da6c4",
    500: "#0080a5",
    600: "#036d8d",
    700: "#03556f",
    800: "#034155",
    900: "#002b3a",
  },
  /** Rosa do menu do site (#c86673, degrau 500): só decorativo, nunca fundo de texto. */
  pink: {
    50: "#fff4f4",
    100: "#ffe3e5",
    200: "#ffc7cb",
    300: "#f2a6ad",
    400: "#d77d87",
    500: "#c86673",
    600: "#934953",
    700: "#733840",
    800: "#592a30",
    900: "#3c1a1f",
  },
  success: {
    50: "#e7feeb",
    100: "#d8f4dc",
    200: "#bfe2c5",
    300: "#9dcba6",
    400: "#6fac7c",
    500: "#3f8d54",
    600: "#1d7d3e",
    700: "#0d5d2a",
    800: "#02471e",
    900: "#003011",
  },
  error: {
    50: "#fff4f2",
    100: "#ffe4e1",
    200: "#ffc8c1",
    300: "#f4a79d",
    400: "#dd7b71",
    500: "#c54e46",
    600: "#b6322d",
    700: "#8a201d",
    800: "#6d1312",
    900: "#4d0606",
  },
  /** Neutros levemente azulados. */
  neutral: {
    50: "#f7fafe",
    100: "#eef4fc",
    200: "#e1e7ee",
    300: "#ccd1d9",
    400: "#a0a5ac",
    500: "#767b81",
    600: "#565b62",
    700: "#3e4349",
    800: "#272c31",
    900: "#15191e",
  },
  white: "#ffffff",
} as const;

export type PaletteScale = Exclude<keyof typeof palette, "white">;
export type PaletteStep = keyof (typeof palette)["blue"];
