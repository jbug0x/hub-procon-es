import { cardShadow, colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { ChangeApiUrlResult } from "../device/registration";

interface Props {
  current: string;
  onSubmit: (apiUrl: string) => Promise<ChangeApiUrlResult>;
  onClose: () => void;
}

/**
 * Modo manutenção: troca o endereço da API sem registrar de novo. Testa o endereço
 * antes de gravar; o token, a fila e o ranking local continuam.
 */
export function ApiUrlDialog({ current, onSubmit, onClose }: Props) {
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await onSubmit(value).catch(() => null);
    setBusy(false);
    if (result?.ok) return onClose();
    setError(result?.message ?? "Não foi possível trocar o endereço. Tente de novo.");
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={[textStyles.screenTitle, styles.title]}>Endereço da API</Text>
        <Text style={[textStyles.body, styles.muted]}>Atual: {current}</Text>
        <TextInput
          value={value}
          onChangeText={(t) => {
            setValue(t);
            setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://10.0.0.10:3000"
          placeholderTextColor={colors.textMuted}
          style={[textStyles.body, styles.input]}
          onSubmitEditing={() => void submit()}
        />
        <View style={styles.message}>
          {error && <Text style={[textStyles.body, styles.error]}>{error}</Text>}
        </View>
        <Text style={[textStyles.label, styles.muted]}>
          O tablet testa o endereço antes de salvar. Servidor com outro banco de dados exige
          registrar o tablet de novo.
        </Text>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={[styles.button, styles.plain]}
          >
            <Text style={[textStyles.button, styles.plainText]}>Cancelar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void submit()}
            style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}
          >
            <Text style={[textStyles.button, styles.primaryText]}>
              {busy ? "Testando…" : "Testar e salvar"}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
  },
  card: {
    width: 640,
    gap: spacing.md,
    padding: spacing.xxl,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.card,
    ...cardShadow.native,
  },
  title: { color: colors.primary },
  muted: { color: colors.textMuted },
  input: {
    minHeight: touch.minTarget + 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    color: colors.text,
  },
  message: { minHeight: 24 },
  error: { color: colors.error },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  button: {
    minHeight: touch.buttonHeight,
    minWidth: 160,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
  },
  primary: { backgroundColor: colors.primary },
  pressed: { backgroundColor: colors.primaryPressed },
  primaryText: { color: colors.onPrimary },
  plain: { backgroundColor: colors.background },
  plainText: { color: colors.text },
});
