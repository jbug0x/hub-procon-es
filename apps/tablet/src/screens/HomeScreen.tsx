import { colors, spacing, textStyles } from "@hub/ui";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { Store } from "../db/client";
import { gameCount } from "../db/content";
import { contentVersion } from "../db/meta";
import { syncStatusText } from "../sync/status";
import type { SyncState } from "../sync/useSync";

/** Hub provisório (a grade de jogos chega na etapa 7). */
export function HomeScreen({
  store,
  deviceName,
  sync,
}: {
  store: Store;
  deviceName: string;
  sync: SyncState;
}) {
  const [content, setContent] = useState("");

  // Recarrega do banco local a cada rodada de sincronização.
  useEffect(() => {
    let alive = true;
    void store
      .read(async (db) => Promise.all([contentVersion(db), gameCount(db)]))
      .then(([v, n]) => alive && setContent(`Conteúdo v${v} · ${n} jogo(s)`));
    return () => {
      alive = false;
    };
  }, [store, sync.at]);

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
        <Text style={[textStyles.caption, styles.muted]}>{content}</Text>
      </View>
      <Text style={[textStyles.caption, styles.muted, styles.footer]}>
        {syncStatusText(sync.outcome, sync.at)}
      </Text>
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
  footer: { textAlign: "center", padding: spacing.md },
  onPrimary: { color: colors.onPrimary },
});
