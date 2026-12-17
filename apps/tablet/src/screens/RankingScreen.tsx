import { cardShadow, colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { RankingBoard } from "../components/RankingBoard";
import { SyncPill } from "../components/SyncPill";
import type { Store } from "../db/client";
import type { LocalGame } from "../db/content";
import { type LocalRankingEntry, localRanking } from "../db/ranking";
import type { GlobalRanking } from "../ranking/global";
import type { SyncState } from "../sync/useSync";

type Tab = "local" | "global";

const GLOBAL_MESSAGES = {
  offline: {
    title: "Ranking geral indisponível aqui",
    text: "O ranking com todos os tablets aparece quando este aparelho está na rede do Procon-ES. Suas pontuações estão guardadas e serão enviadas assim que ele voltar.",
  },
  not_found: {
    title: "Jogo fora do ranking geral",
    text: "Este jogo ainda não está no ranking geral. As pontuações deste tablet estão guardadas.",
  },
  // Tablet desativado, limite de pedidos ou resposta inesperada: na rede, mas sem resposta útil.
  error: {
    title: "Ranking geral indisponível no momento",
    text: "Não foi possível mostrar o ranking com todos os tablets agora. Tente de novo mais tarde. As pontuações deste tablet estão guardadas.",
  },
} as const satisfies Record<Exclude<GlobalRanking["kind"], "ok">, { title: string; text: string }>;

interface Props {
  store: Store;
  sync: SyncState;
  /** Jogos que aparecem para escolher (os ativos do hub). */
  games: LocalGame[];
  gameId: string;
  loadGlobal: (gameId: string) => Promise<GlobalRanking>;
  onBack: () => void;
}

/**
 * Ranking de um jogo. "Este tablet" vem do banco local (funciona sem rede); "Geral" é
 * consultado ao vivo na API, só quando a aba é aberta.
 */
export function RankingScreen({
  store,
  sync,
  games,
  gameId: firstGame,
  loadGlobal,
  onBack,
}: Props) {
  const [gameId, setGameId] = useState(firstGame);
  const [tab, setTab] = useState<Tab>("local");
  const [local, setLocal] = useState<LocalRankingEntry[] | null>(null);
  const [global, setGlobal] = useState<GlobalRanking | "loading">("loading");
  const game = games.find((g) => g.id === gameId);

  // Trocar de jogo mostra o carregando; a releitura a cada sincronização mantém a lista
  // na tela até chegar a nova (senão piscaria a cada minuto).
  useEffect(() => setLocal(null), [gameId]);
  useEffect(() => {
    let alive = true;
    store
      .read((db) => localRanking(db, gameId))
      .then((r) => alive && setLocal(r))
      .catch(() => alive && setLocal([]));
    return () => {
      alive = false;
    };
  }, [store, gameId, sync.at]);

  useEffect(() => {
    if (tab !== "global") return;
    let alive = true;
    setGlobal("loading");
    loadGlobal(gameId)
      .then((r) => alive && setGlobal(r))
      .catch(() => alive && setGlobal({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [tab, gameId, loadGlobal]);

  return (
    <View style={styles.screen}>
      <View style={styles.band}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voltar aos jogos"
          onPress={onBack}
          style={styles.back}
        >
          <Text style={[textStyles.sectionTitle, styles.bandText]}>
            ← Ranking{game ? ` · ${game.title}` : ""}
          </Text>
        </Pressable>
        <SyncPill sync={sync} />
      </View>

      <View style={styles.controls}>
        <View style={styles.tabs}>
          <TabButton label="Este tablet" active={tab === "local"} onPress={() => setTab("local")} />
          <TabButton label="Geral" active={tab === "global"} onPress={() => setTab("global")} />
        </View>
        {games.length > 1 && (
          <ScrollView horizontal contentContainerStyle={styles.chips}>
            {games.map((g) => (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityState={{ selected: g.id === gameId }}
                onPress={() => setGameId(g.id)}
                style={[styles.chip, g.id === gameId && styles.chipActive]}
              >
                <Text
                  style={[
                    textStyles.label,
                    g.id === gameId ? styles.chipTextActive : styles.chipText,
                  ]}
                >
                  {g.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.content}>
        {tab === "local" &&
          (local === null ? (
            <Loading />
          ) : local.length === 0 ? (
            <Message
              title="Ninguém jogou aqui ainda"
              text="Jogue uma partida e coloque seu apelido no ranking deste tablet!"
            />
          ) : (
            <RankingBoard title="Melhores deste tablet" entries={local} />
          ))}
        {tab === "global" &&
          (global === "loading" ? (
            <Loading />
          ) : global.kind === "ok" ? (
            global.entries.length === 0 ? (
              <Message
                title="Ranking geral vazio"
                text="Ainda não chegou nenhuma pontuação deste jogo de nenhum tablet."
              />
            ) : (
              <RankingBoard title="Melhores de todos os tablets" entries={global.entries} />
            )
          ) : (
            <Message
              {...GLOBAL_MESSAGES[global.kind]}
              action={{ label: "Ver ranking deste tablet", onPress: () => setTab("local") }}
            />
          ))}
      </View>
    </View>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && styles.tabActive]}
    >
      <Text style={[textStyles.button, active ? styles.tabTextActive : styles.tabText]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

function Message({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: { label: string; onPress: () => void } | undefined;
}) {
  return (
    <View style={styles.center}>
      <View style={styles.message}>
        <Text style={[textStyles.screenTitle, styles.messageTitle]}>{title}</Text>
        <Text style={[textStyles.body, styles.messageText]}>{text}</Text>
        {action && (
          <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.outline}>
            <Text style={[textStyles.button, styles.outlineText]}>{action.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  band: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    backgroundColor: colors.primaryPressed,
  },
  back: { minHeight: touch.minTarget, justifyContent: "center", flexShrink: 1 },
  bandText: { color: colors.onPrimary },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
  },
  tabs: {
    flexDirection: "row",
    padding: spacing.xs,
    gap: spacing.xs,
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
  },
  tab: {
    minHeight: touch.minTarget,
    paddingHorizontal: spacing.xl,
    justifyContent: "center",
    borderRadius: radius.button,
  },
  tabActive: { backgroundColor: colors.card, ...cardShadow.native },
  tabText: { color: colors.textMuted },
  tabTextActive: { color: colors.primary },
  chips: { gap: spacing.sm, alignItems: "center" },
  chip: {
    minHeight: touch.minTarget,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text },
  chipTextActive: { color: colors.onPrimary },
  content: { flex: 1, padding: spacing.xxl },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  message: {
    maxWidth: 760,
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.xxxl,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.card,
    ...cardShadow.native,
  },
  messageTitle: { color: colors.primary, textAlign: "center" },
  messageText: { color: colors.textMuted, textAlign: "center" },
  outline: {
    minHeight: touch.buttonHeight,
    paddingHorizontal: spacing.xxl,
    justifyContent: "center",
    borderRadius: radius.button,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  outlineText: { color: colors.primary },
});
