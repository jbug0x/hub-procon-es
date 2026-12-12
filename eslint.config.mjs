// @ts-check
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

// LGPD (ADR 0004): pacotes que enviam dados para serviços de terceiros.
// Liberar qualquer um deles exige uma nova decisão em docs/decisoes/.
const pacotesDeTerceirosProibidos = [
  {
    group: ["firebase", "firebase/*", "@firebase/*", "@react-native-firebase/*"],
    message: "Firebase é proibido (ADR 0004).",
  },
  { group: ["@sentry/*", "sentry-expo"], message: "Sentry em nuvem é proibido (ADR 0004)." },
  {
    group: ["expo-updates", "eas-*", "@expo/eas-*"],
    message: "EAS Update/Build é proibido; o APK é gerado localmente (ADR 0004).",
  },
  {
    group: ["expo-tracking-transparency", "expo-ads-*", "react-native-google-mobile-ads"],
    message: "Rastreamento e anúncios são proibidos (ADR 0004).",
  },
  {
    group: ["*analytics*", "*amplitude*", "*mixpanel*", "*segment*", "*posthog*", "*onesignal*"],
    message: "Analytics de terceiros é proibido (ADR 0004).",
  },
  {
    group: ["@expo-google-fonts/*"],
    message: "Fontes devem ser arquivos locais empacotados, não pacotes de fontes remotas.",
  },
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/.expo/**",
      "**/.turbo/**",
      "apps/tablet/android/**",
      "apps/tablet/ios/**",
      "**/drizzle/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.es2023 },
    },
    rules: {
      "no-restricted-imports": ["error", { patterns: pacotesDeTerceirosProibidos }],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  {
    files: ["**/*.config.{js,mjs,cjs,ts}", "apps/api/**"],
    languageOptions: { globals: { ...globals.node } },
  },
  prettier,
);
