/** Medidas comuns (dp no tablet, px no painel). */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { button: 10, card: 12, pill: 999 } as const;

/** Regras de quiosque: alvos de toque grandes. */
export const touch = {
  /** Mínimo para qualquer alvo de toque. */
  minTarget: 48,
  /** Altura de botão principal. */
  buttonHeight: 52,
} as const;

/** Sombra de card do site: `0 1px 6px 1px rgb(0 0 0 / .10)`. */
export const cardShadow = {
  css: "0 1px 6px 1px rgb(0 0 0 / 0.1)",
  /** Equivalente no Android (React Native). */
  native: {
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
  },
} as const;
