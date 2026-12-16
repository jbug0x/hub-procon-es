import type { ExpoConfig } from "expo/config";

const FONTS = "../../packages/ui/fonts";

/**
 * Configuração do app do tablet. A pasta android/ é gerada a partir daqui
 * (`pnpm --filter @hub/tablet prebuild`) e não vai para o git: mudança nativa
 * se faz aqui ou num config plugin, nunca editando android/ à mão.
 */
const config: ExpoConfig = {
  name: "Hub Procon-ES",
  slug: "hub-procon-es",
  version: "0.1.0",
  orientation: "landscape",
  icon: "./assets/icon.png",
  backgroundColor: "#f7fafe",
  platforms: ["android"],
  android: {
    package: "br.gov.es.procon.hub",
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: "#004890",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // Sem backup automático do Android: ele copiaria os dados do app para a nuvem do Google.
    allowBackup: false,
    // Só rede (para a API interna). Nada de câmera, microfone, localização, contatos
    // ou identificadores do aparelho (ADR 0004, .claude/rules/tablet.md).
    permissions: ["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE"],
    blockedPermissions: [
      "android.permission.READ_PHONE_STATE",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_CONTACTS",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "com.google.android.gms.permission.AD_ID",
      // Vem do modelo do Expo; o app não vibra. Se um jogo precisar, tirar daqui.
      "android.permission.VIBRATE",
      // Vêm do expo-secure-store (opção de proteger com digital, que não usamos).
      "android.permission.USE_FINGERPRINT",
      "android.permission.USE_BIOMETRIC",
    ],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    // Barra de tarefas/navegação escondida desde a abertura (no Android 15 ela fica por
    // cima do app). Deslizar da borda mostra por um instante. Ver src/device/system-bars.ts.
    ["expo-navigation-bar", { hidden: true }],
    // Tira do manifesto o que não usamos e que poderia falar com serviço do Google.
    "./plugins/with-privacy-manifest",
    [
      "expo-font",
      {
        // Fontes embutidas no APK (nunca baixadas). Uma família por peso, ver @hub/ui.
        fonts: [
          `${FONTS}/static/Nunito-SemiBold.ttf`,
          `${FONTS}/static/Nunito-Bold.ttf`,
          `${FONTS}/static/Nunito-ExtraBold.ttf`,
          `${FONTS}/static/Nunito-Black.ttf`,
          `${FONTS}/static/OpenSans-Regular.ttf`,
          `${FONTS}/static/OpenSans-SemiBold.ttf`,
          `${FONTS}/static/OpenSans-Bold.ttf`,
          `${FONTS}/PressStart2P-Regular.ttf`,
        ],
      },
    ],
    [
      "expo-build-properties",
      {
        // HTTP sem criptografia só até a Prodest ter HTTPS (ADR 0009). Depois, remover.
        android: { usesCleartextTraffic: true },
      },
    ],
  ],
};

export default config;
