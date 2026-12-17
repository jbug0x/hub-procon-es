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
  {
    group: ["expo-device", "expo-application", "react-native-device-info"],
    message: "Proibido ler identificadores do aparelho (ADR 0004).",
  },
  {
    group: [
      "expo-location",
      "expo-camera",
      "expo-image-picker",
      "expo-av",
      "expo-audio",
      "expo-contacts",
      "expo-notifications",
    ],
    message:
      "Permissão sensível ou serviço do Google (push via FCM) proibido no tablet (ADR 0004).",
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
      // Identificadores do aparelho expostos pelo próprio React Native (ADR 0004).
      "no-restricted-syntax": [
        "error",
        {
          selector: "Identifier[name=/^(getAndroidID|getAndroidId)$/]",
          message: "Proibido ler o Android ID (ADR 0004).",
        },
        {
          selector: "MemberExpression[property.name='Serial']",
          message: "Proibido ler o número de série do aparelho (ADR 0004).",
        },
      ],
    },
  },
  {
    files: ["**/*.config.{js,mjs,cjs,ts}", "apps/api/**", "**/scripts/**"],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Painel web (e o editor de cada jogo, que roda nele).
    files: ["apps/admin/src/**", "packages/games/*/src/admin/**"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Config plugins do Expo: o CLI carrega em CommonJS.
    files: ["apps/tablet/plugins/**/*.js"],
    languageOptions: { sourceType: "commonjs", globals: { ...globals.node } },
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  prettier,
);
