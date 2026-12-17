import { cardShadow, colors, palette, radius, spacing, textStyles, touch } from "@hub/ui";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { PIN_MAX, PIN_MIN } from "../device/pin";

export type PinCheck = { ok: true } | { ok: false; waitMs: number };

interface Props {
  /** Confere o PIN (hash no armazenamento seguro) e aplica o limite de tentativas. */
  onSubmit: (pin: string) => Promise<PinCheck>;
  onCancel: () => void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "apagar", "0", "ok"] as const;

/** Teclado próprio (sem teclado do Android) para o PIN da equipe sair do quiosque. */
export function PinPad({ onSubmit, onCancel }: Props) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const press = async (key: (typeof KEYS)[number]) => {
    if (busy) return;
    setError(null);
    if (key === "apagar") return setPin((p) => p.slice(0, -1));
    if (key !== "ok") return setPin((p) => (p.length < PIN_MAX ? p + key : p));
    if (pin.length < PIN_MIN) return setError(`O PIN tem de ${PIN_MIN} a ${PIN_MAX} números.`);
    setBusy(true);
    const result = await onSubmit(pin);
    setBusy(false);
    setPin("");
    if (!result.ok) {
      setError(
        result.waitMs > 0
          ? `Muitas tentativas. Tente de novo em ${Math.ceil(result.waitMs / 1000)} segundos.`
          : "PIN incorreto.",
      );
    }
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={[textStyles.screenTitle, styles.title]}>Área da equipe</Text>
        <Text style={[textStyles.body, styles.muted]}>Digite o PIN do quiosque deste tablet.</Text>
        <View style={styles.dots}>
          {Array.from({ length: Math.max(PIN_MIN, pin.length) }, (_, i) => (
            <View key={i} style={[styles.dot, i < pin.length && styles.dotFilled]} />
          ))}
        </View>
        <View style={styles.message}>
          {busy ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            error && <Text style={[textStyles.bodyStrong, styles.error]}>{error}</Text>
          )}
        </View>
        <View style={styles.keys}>
          {KEYS.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={key === "ok" ? "Confirmar" : key === "apagar" ? "Apagar" : key}
              onPress={() => void press(key)}
              style={({ pressed }) => [
                styles.key,
                key === "ok" && styles.keyOk,
                pressed && styles.keyPressed,
              ]}
            >
              <Text
                style={[textStyles.screenTitle, key === "ok" ? styles.keyOkText : styles.keyText]}
              >
                {key === "apagar" ? "⌫" : key === "ok" ? "OK" : key}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancel}>
          <Text style={[textStyles.button, styles.cancelText]}>Cancelar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const KEY = 88;

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
    zIndex: 100,
    elevation: 20,
  },
  card: {
    width: 480,
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xxl,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.card,
    ...cardShadow.native,
  },
  title: { color: colors.primary },
  muted: { color: colors.textMuted, textAlign: "center" },
  dots: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.primary },
  dotFilled: { backgroundColor: colors.primary },
  message: { minHeight: 28, justifyContent: "center" },
  error: { color: colors.error, textAlign: "center" },
  keys: {
    width: KEY * 3 + spacing.md * 2,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  key: {
    width: KEY,
    height: KEY * 0.8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
  },
  keyOk: { backgroundColor: colors.primary },
  keyPressed: { backgroundColor: palette.blue[100] },
  keyText: { color: colors.primary },
  keyOkText: { color: colors.onPrimary },
  cancel: { minHeight: touch.minTarget, justifyContent: "center", paddingHorizontal: spacing.xl },
  cancelText: { color: colors.textMuted },
});
