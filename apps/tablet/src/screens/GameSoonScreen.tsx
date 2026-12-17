import { colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { HubHeader } from "../components/HubHeader";
import type { LocalGame } from "../db/content";

/** Jogo que este APK não sabe abrir (tipo novo, de uma versão mais nova do app). */
export function GameSoonScreen({ game, onBack }: { game: LocalGame; onBack: () => void }) {
  return (
    <View style={styles.screen}>
      <HubHeader title={game.title} />
      <View style={styles.body}>
        <Text style={[textStyles.screenTitle, styles.title]}>{game.title}</Text>
        <Text style={[textStyles.body, styles.text]}>{game.description}</Text>
        <Text style={[textStyles.body, styles.text]}>
          Este jogo precisa de uma versão mais nova do aplicativo. Avise a equipe do Procon-ES.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        >
          <Text style={[textStyles.button, styles.buttonText]}>Voltar aos jogos</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    padding: spacing.xxl,
  },
  title: { color: colors.textTitle, textAlign: "center" },
  text: { color: colors.text, textAlign: "center" },
  button: {
    marginTop: spacing.lg,
    minHeight: touch.buttonHeight,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: { backgroundColor: colors.primaryPressed },
  buttonText: { color: colors.onPrimary },
});
