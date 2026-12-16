import { colors, spacing, textStyles } from "@hub/ui";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { GameCard } from "../components/GameCard";
import { HubHeader } from "../components/HubHeader";
import { SyncPill } from "../components/SyncPill";
import type { Store } from "../db/client";
import { downloadedAssets, type LocalGame, visibleGames } from "../db/content";
import { assetUri } from "../device/native";
import type { SyncState } from "../sync/useSync";

const COLUMNS = 4;
const GAP = spacing.xl;

interface Props {
  store: Store;
  sync: SyncState;
  onOpenGame: (game: LocalGame) => void;
}

/** Tela inicial: grade de jogos lida do banco local (nunca espera a rede). */
export function HubScreen({ store, sync, onOpenGame }: Props) {
  const [data, setData] = useState<{ games: LocalGame[]; covers: Set<string> } | null>(null);
  const [width, setWidth] = useState(0);

  // Relê o banco local a cada rodada de sincronização.
  useEffect(() => {
    let alive = true;
    void store
      .read(async (db) => ({ games: await visibleGames(db), covers: await downloadedAssets(db) }))
      .then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [store, sync.at]);

  const cardWidth = width > 0 ? Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS) : 0;

  return (
    <View style={styles.screen}>
      <HubHeader title="Jogos do consumidor">
        <SyncPill sync={sync} />
      </HubHeader>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[textStyles.sectionTitle, styles.sectionTitle]}>Escolha um jogo</Text>
        <View style={styles.underline} />
        <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {data?.games.length === 0 && (
            <Text style={[textStyles.body, styles.empty]}>
              Nenhum jogo por aqui ainda. Os jogos aparecem quando o tablet sincronizar na rede do
              Procon-ES.
            </Text>
          )}
          {cardWidth > 0 &&
            data?.games.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                width={cardWidth}
                coverUri={
                  g.coverSha256 && data.covers.has(g.coverSha256) ? assetUri(g.coverSha256) : null
                }
                onPress={() => onOpenGame(g)}
              />
            ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Text style={[textStyles.caption, styles.footerText]}>
          Instituto Estadual de Proteção e Defesa do Consumidor · Procon-ES
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { paddingHorizontal: spacing.xxl, paddingTop: spacing.xl, paddingBottom: spacing.xxl },
  sectionTitle: { color: colors.textTitle },
  underline: {
    width: 56,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.decoration,
    marginTop: spacing.sm,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: spacing.xl },
  empty: { color: colors.textMuted },
  footer: {
    backgroundColor: colors.supportStrong,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  footerText: { color: colors.onSupport },
});
