// Config plugin: ajusta o AndroidManifest gerado pelo prebuild (ADR 0004).
// - Remove o inicializador de emojis do androidx (emoji2), que em aparelhos com Google
//   Play Services pode pedir uma fonte de emoji ao provedor de fontes do Google.
// - Remove os metadados do expo-updates (o pacote não é usado; evita confusão em auditoria).
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = function withPrivacyManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$["xmlns:tools"] ??= "http://schemas.android.com/tools";
    const app = manifest.application?.[0];
    if (!app) return cfg;

    app["meta-data"] = (app["meta-data"] ?? []).filter(
      (m) => !String(m.$["android:name"]).startsWith("expo.modules.updates."),
    );

    app.provider ??= [];
    app.provider.push({
      $: {
        "android:name": "androidx.startup.InitializationProvider",
        "android:authorities": "${applicationId}.androidx-startup",
        "android:exported": "false",
        "tools:node": "merge",
      },
      "meta-data": [
        {
          $: {
            "android:name": "androidx.emoji2.text.EmojiCompatInitializer",
            "tools:node": "remove",
          },
        },
      ],
    });
    return cfg;
  });
};
