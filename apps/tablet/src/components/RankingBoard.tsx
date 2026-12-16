import { colors, palette, radius, spacing, textStyles } from "@hub/ui";
import { ScrollView, StyleSheet, Text, View } from "react-native";

export interface BoardEntry {
  position: number;
  nickname: string;
  points: number;
  /** Ainda na fila do tablet: mostra "aguardando envio". */
  pending?: boolean | undefined;
}

const MEDALS = [colors.medalGold, colors.medalSilver, colors.medalBronze];

/** Pódio (3 primeiros) à esquerda e lista do 4º em diante à direita, como no mockup. */
export function RankingBoard({ title, entries }: { title: string; entries: BoardEntry[] }) {
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);
  return (
    <View style={styles.board}>
      <View style={styles.podium}>
        <Text style={[textStyles.label, styles.podiumTitle]}>{title}</Text>
        {podium.map((e, i) => (
          <View key={e.position} style={styles.podiumRow}>
            <View style={[styles.medal, { backgroundColor: MEDALS[i] }]}>
              <Text style={[textStyles.nickname, styles.medalText]}>{e.position}</Text>
            </View>
            <View style={styles.podiumName}>
              <Text style={[textStyles.nickname, styles.podiumNick]}>{e.nickname}</Text>
              {e.pending && <PendingBadge />}
            </View>
            <Text style={[textStyles.nicknameLarge, styles.podiumPoints]}>{e.points}</Text>
            <Text style={[textStyles.caption, styles.pts]}>pts</Text>
          </View>
        ))}
      </View>
      {rest.length > 0 && (
        <ScrollView style={styles.list}>
          {rest.map((e) => (
            <View key={e.position} style={styles.listRow}>
              <Text style={[textStyles.bodyStrong, styles.position]}>{e.position}º</Text>
              <Text style={[textStyles.nickname, styles.listNick]}>{e.nickname}</Text>
              {e.pending && <PendingBadge />}
              <Text style={[textStyles.nickname, styles.listPoints]}>{e.points}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function PendingBadge() {
  return (
    <View style={styles.pending}>
      <Text style={[textStyles.caption, styles.pendingText]}>aguardando envio</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, flexDirection: "row", gap: spacing.xl, alignItems: "flex-start" },
  podium: {
    width: 420,
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.primaryPressed,
  },
  podiumTitle: { color: palette.blue[100], textTransform: "uppercase", letterSpacing: 1 },
  podiumRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.primary,
  },
  medal: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  medalText: { color: palette.blue[900], fontSize: 18 },
  podiumName: { flex: 1, gap: spacing.xs, alignItems: "flex-start" },
  podiumNick: { color: colors.onPrimary, fontSize: 18 },
  podiumPoints: { color: colors.onPrimary, fontSize: 24 },
  pts: { color: palette.blue[100] },
  list: {
    flex: 1,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  listRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  position: { width: 48, color: colors.textMuted },
  listNick: { color: colors.text },
  listPoints: { marginLeft: "auto", color: colors.primary, fontSize: 20 },
  pending: {
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.gold[300],
    backgroundColor: palette.gold[50],
  },
  pendingText: { color: palette.gold[700] },
});
