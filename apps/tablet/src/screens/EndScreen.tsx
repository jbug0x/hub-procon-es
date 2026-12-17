import { NICKNAME_MAX_LENGTH } from "@hub/shared";
import { cardShadow, colors, palette, radius, spacing, textStyles, touch } from "@hub/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Store } from "../db/client";
import { localPositionFor } from "../db/ranking";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export type SaveResult =
  { ok: true } | { ok: false; reason: "apelido_invalido" | "apelido_bloqueado" };

interface Props {
  store: Store;
  gameId: string;
  points: number;
  /** Grava na fila (com o filtro de apelidos do `@hub/shared`). */
  onSave: (nickname: string) => Promise<SaveResult>;
  onPlayAgain: () => void;
  onExit: () => void;
}

/**
 * Fim de jogo (mockup docs/design/img/fim.png): placar e teclado próprio de apelido, só
 * A–Z. Sem apelido a pontuação não entra no ranking (a partida já foi contada como
 * terminada). Zero acertos não tem ranking: só jogar de novo ou voltar.
 */
export function EndScreen({ store, gameId, points, onSave, onPlayAgain, onExit }: Props) {
  const [nickname, setNickname] = useState("");
  const [position, setPosition] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (points === 0) return;
    let alive = true;
    store
      .read((db) => localPositionFor(db, gameId, points))
      .then((p) => alive && setPosition(p))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [store, gameId, points]);

  const type = (letter: string) => {
    setError(null);
    setNickname((n) => (n.length < NICKNAME_MAX_LENGTH ? n + letter : n));
  };
  const save = async () => {
    if (saving) return;
    if (nickname.length === 0) return setError("Toque nas letras para escrever seu apelido.");
    setSaving(true);
    const result = await onSave(nickname).catch(() => null);
    setSaving(false);
    if (result?.ok) return;
    setError(
      result?.reason === "apelido_bloqueado"
        ? "Esse apelido não pode ser usado. Tente outro."
        : "Não foi possível salvar. Tente de novo.",
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.band}>
        <Text style={[textStyles.sectionTitle, styles.bandText]}>Fim de jogo</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.scoreCard}>
          <Text style={[textStyles.body, styles.scoreLabel]}>Você acertou</Text>
          <Text style={[textStyles.score, styles.scoreValue]}>{points}</Text>
          <Text style={[textStyles.body, styles.scoreLabel]}>
            {points === 1 ? "pergunta seguida" : "perguntas seguidas"}
          </Text>
          {position !== null && (
            <View style={styles.place}>
              <Text style={[textStyles.button, styles.placeText]}>
                ★ {position}º lugar neste tablet
              </Text>
            </View>
          )}
        </View>

        {points === 0 ? (
          <View style={styles.side}>
            <Text style={[textStyles.screenTitle, styles.title]}>Não foi dessa vez!</Text>
            <Text style={[textStyles.body, styles.muted]}>
              Para entrar no ranking, acerte pelo menos uma pergunta. Que tal tentar de novo?
            </Text>
            <View style={styles.actions}>
              <Button label="Jogar de novo" onPress={onPlayAgain} primary />
              <Button label="Voltar aos jogos" onPress={onExit} />
            </View>
          </View>
        ) : (
          <View style={styles.side}>
            <Text style={[textStyles.screenTitle, styles.title]}>Deixe seu apelido no ranking</Text>
            <View style={styles.slots}>
              {Array.from({ length: NICKNAME_MAX_LENGTH }, (_, i) => (
                <View key={i} style={[styles.slot, i === nickname.length && styles.slotCurrent]}>
                  <Text style={[textStyles.nicknameLarge, styles.slotText]}>
                    {nickname[i] ?? ""}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.message}>
              {error && <Text style={[textStyles.body, styles.errorText]}>{error}</Text>}
            </View>
            <View style={styles.keys}>
              {LETTERS.map((l) => (
                <Pressable
                  key={l}
                  accessibilityRole="button"
                  onPress={() => type(l)}
                  style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
                >
                  <Text style={[textStyles.screenTitle, styles.keyText]}>{l}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.actions}>
              <Button
                label="← Apagar"
                onPress={() => {
                  setError(null);
                  setNickname((n) => n.slice(0, -1));
                }}
              />
              <Button label={saving ? "Salvando…" : "Salvar"} onPress={() => void save()} primary />
              <Pressable accessibilityRole="button" onPress={onExit} style={styles.skip}>
                <Text style={[textStyles.label, styles.skipText]}>Sair sem salvar</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function Button({
  label,
  onPress,
  primary,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonPlain,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text
        style={[textStyles.button, primary ? styles.buttonPrimaryText : styles.buttonPlainText]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const KEY = 76;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  band: {
    minHeight: 64,
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    backgroundColor: colors.primaryPressed,
  },
  bandText: { color: colors.onPrimary },
  body: { flex: 1, flexDirection: "row", gap: spacing.xxl, padding: spacing.xxl },
  scoreCard: {
    width: 380,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.primaryPressed,
  },
  scoreLabel: { color: palette.blue[100] },
  scoreValue: { color: colors.accent, fontSize: 96, lineHeight: 112 },
  place: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  placeText: { color: colors.onAccent },
  side: { flex: 1, gap: spacing.lg },
  title: { color: colors.primary },
  muted: { color: colors.textMuted },
  slots: { flexDirection: "row", gap: spacing.md },
  slot: {
    width: 84,
    height: 92,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.card,
    borderWidth: 3,
    borderColor: palette.blue[100],
    backgroundColor: colors.card,
  },
  slotCurrent: { borderColor: colors.primary },
  slotText: { color: colors.primary, fontSize: 34, lineHeight: 44 },
  message: { minHeight: 28, justifyContent: "center" },
  errorText: { color: colors.error },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  key: {
    width: KEY,
    height: KEY * 0.8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.card,
    backgroundColor: colors.card,
    ...cardShadow.native,
  },
  keyPressed: { backgroundColor: colors.primarySoft },
  keyText: { color: colors.text, fontSize: 26 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.md, flexWrap: "wrap" },
  button: {
    minHeight: touch.buttonHeight,
    minWidth: 180,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonPlain: { backgroundColor: colors.card, ...cardShadow.native },
  buttonPressed: { opacity: 0.85 },
  buttonPrimaryText: { color: colors.onPrimary },
  buttonPlainText: { color: colors.text },
  skip: { minHeight: touch.minTarget, justifyContent: "center", paddingHorizontal: spacing.lg },
  skipText: { color: colors.textMuted },
});
