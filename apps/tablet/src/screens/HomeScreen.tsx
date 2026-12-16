import { colors, spacing, textStyles } from "@hub/ui";
import { StyleSheet, Text, View } from "react-native";

/** Hub provisório (a grade de jogos chega na etapa 7). */
export function HomeScreen({ deviceName, status }: { deviceName: string; status: string }) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={[textStyles.screenTitle, styles.onPrimary]}>Hub Procon-ES</Text>
        <Text style={[textStyles.label, styles.onPrimary]}>{deviceName}</Text>
      </View>
      <View style={styles.body}>
        <Text style={[textStyles.sectionTitle, styles.title]}>Em construção</Text>
        <View style={styles.underline} />
        <Text style={[textStyles.body, styles.text]}>
          Os jogos sobre direito do consumidor chegam em breve.
        </Text>
        <Text style={[textStyles.caption, styles.muted]}>{status}</Text>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg },
  title: { color: colors.textTitle },
  underline: { width: 56, height: 3, backgroundColor: colors.decoration, marginTop: -spacing.sm },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  onPrimary: { color: colors.onPrimary },
});
