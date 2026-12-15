import { colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { gameCount } from "./db/content";
import { contentVersion } from "./db/meta";
import { openLocalStore } from "./db/open";

/** Tela provisória: prova que o APK abre, na horizontal, com as fontes e cores certas. */
export function App() {
  const [dbStatus, setDbStatus] = useState("Abrindo banco local…");
  useEffect(() => {
    openLocalStore()
      .then(async (store) => {
        const [version, games] = await Promise.all([contentVersion(store.db), gameCount(store.db)]);
        setDbStatus(`Banco local pronto · conteúdo v${version} · ${games} jogo(s)`);
      })
      .catch((err: unknown) => setDbStatus(`Erro no banco local: ${String(err)}`));
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar hidden />
      <View style={styles.header}>
        <Text style={[textStyles.screenTitle, styles.onPrimary]}>Hub Procon-ES</Text>
      </View>
      <View style={styles.body}>
        <Text style={[textStyles.sectionTitle, styles.title]}>Em construção</Text>
        <View style={styles.underline} />
        <Text style={[textStyles.body, styles.text]}>
          Os jogos sobre direito do consumidor chegam em breve.
        </Text>
        <Text style={[textStyles.score, styles.score]}>1250</Text>
        <Text style={[textStyles.nicknameLarge, styles.text]}>PROCON</Text>
        <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
          <Text style={[textStyles.button, styles.onPrimary]}>Jogar</Text>
        </Pressable>
        <Text style={[textStyles.caption, styles.muted]}>{dbStatus}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg },
  title: { color: colors.textTitle },
  underline: { width: 56, height: 3, backgroundColor: colors.decoration, marginTop: -spacing.sm },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  score: { color: colors.primary },
  onPrimary: { color: colors.onPrimary },
  button: {
    minHeight: touch.buttonHeight,
    minWidth: 200,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  buttonPressed: { backgroundColor: colors.primaryPressed },
});
