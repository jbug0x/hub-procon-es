import { GAME_AUDIENCE_LABELS } from "@hub/shared";
import { audienceColors, cardShadow, colors, radius, spacing, textStyles } from "@hub/ui";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { LocalGame } from "../db/content";

interface Props {
  game: LocalGame;
  /** Endereço local da capa, se já baixada. */
  coverUri: string | null;
  width: number;
  onPress: () => void;
}

/** Cartão do hub: capa, etiqueta de público, título e descrição. Bloqueado = cadeado. */
export function GameCard({ game, coverUri, width, onPress }: Props) {
  const blocked = game.status === "blocked";
  const tag = audienceColors[game.audience];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked }}
      accessibilityLabel={blocked ? `${game.title}, bloqueado` : game.title}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { width },
        blocked ? styles.blocked : cardShadow.native,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.tag, { backgroundColor: tag.background }]}>
        <Text style={[styles.tagText, { color: tag.text }]}>
          {GAME_AUDIENCE_LABELS[game.audience]}
        </Text>
      </View>
      <View style={[styles.content, blocked && styles.faded]}>
        {coverUri ? (
          <Image source={{ uri: coverUri }} style={styles.icon} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.icon, styles.iconPlaceholder]}>
            <Text style={[textStyles.screenTitle, styles.initial]}>{game.title.slice(0, 1)}</Text>
          </View>
        )}
        <Text style={styles.title} numberOfLines={2}>
          {game.title}
        </Text>
        <Text style={styles.description} numberOfLines={3}>
          {game.description}
        </Text>
      </View>
      {blocked && (
        <View style={styles.lockLayer} pointerEvents="none">
          <View style={styles.lock}>
            <Text style={[textStyles.label, styles.lockText]}>🔒 Bloqueado</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const ICON = 84;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    minHeight: 250,
  },
  blocked: {
    backgroundColor: colors.blockedBackground,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.blockedBorder,
  },
  pressed: { transform: [{ scale: 0.98 }] },
  content: { alignItems: "center", gap: spacing.md },
  faded: { opacity: 0.45 },
  tag: {
    position: "absolute",
    top: spacing.md,
    right: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    zIndex: 1,
  },
  tagText: { ...textStyles.label, fontSize: 14, textTransform: "uppercase", letterSpacing: 0.5 },
  icon: { width: ICON, height: ICON, borderRadius: 22 },
  iconPlaceholder: {
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { color: colors.primary },
  title: {
    ...textStyles.button,
    fontSize: 21,
    lineHeight: 27,
    color: colors.text,
    textAlign: "center",
  },
  description: {
    ...textStyles.caption,
    fontSize: 17,
    lineHeight: 23,
    color: colors.textMuted,
    textAlign: "center",
  },
  // Selo sobre a parte de baixo do ícone, sem cobrir o título (como no mockup).
  lockLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: spacing.xl + ICON - 22,
    alignItems: "center",
  },
  lock: {
    backgroundColor: colors.blockedBadge,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  lockText: { color: colors.onPrimary },
});
