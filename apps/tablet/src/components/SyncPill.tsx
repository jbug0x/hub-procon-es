import { colors, palette, radius, spacing, textStyles, touch } from "@hub/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type PillTone, syncPill } from "../sync/pill";
import { syncStatusText } from "../sync/status";
import type { SyncState } from "../sync/useSync";

const DOT: Record<PillTone, string> = {
  ok: palette.success[500],
  warn: colors.accent,
  off: palette.neutral[400],
  bad: palette.error[500],
};

/** Selo "Sincronizado" na faixa do hub. Tocar mostra o detalhe por alguns segundos. */
export function SyncPill({ sync }: { sync: SyncState }) {
  const [open, setOpen] = useState(false);
  const pill = syncPill(sync.outcome);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(false), 6000);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={syncStatusText(sync.outcome, sync.at)}
        onPress={() => setOpen((o) => !o)}
        style={styles.pill}
      >
        <View style={[styles.dot, { backgroundColor: DOT[pill.tone] }]} />
        <Text style={[textStyles.label, styles.text]}>{pill.label}</Text>
      </Pressable>
      {open && (
        <View style={styles.detail}>
          <Text style={[textStyles.caption, styles.detailText]}>
            {syncStatusText(sync.outcome, sync.at)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: touch.minTarget,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  text: { color: colors.onPrimary },
  detail: {
    position: "absolute",
    top: touch.minTarget + spacing.sm,
    right: 0,
    width: 420,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    zIndex: 10,
    elevation: 6,
  },
  detailText: { color: colors.text },
});
