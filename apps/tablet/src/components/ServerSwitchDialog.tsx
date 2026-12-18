import { cardShadow, colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type {
  RegistrationField,
  RegistrationResult,
  ReturnResult,
  SwitchServerInput,
} from "../device/registration";

interface Props {
  current: string;
  /** O que ainda não subiu para o servidor atual (será descartado). */
  loadPending: () => Promise<{ scores: number; events: number }>;
  onSubmit: (input: SwitchServerInput) => Promise<RegistrationResult>;
  /** Servidores por onde o tablet já passou (volta sem código). */
  loadSaved: () => Promise<{ apiUrl: string; deviceName: string }[]>;
  onReturn: (apiUrl: string) => Promise<ReturnResult>;
  onClose: () => void;
}

/**
 * Modo manutenção: registra o tablet em outro servidor (outro banco) sem limpar os dados
 * do app no Android. Pede o endereço e um código gerado no painel do servidor novo; o PIN
 * continua o mesmo. Servidores por onde o tablet já passou aparecem em lista e voltam sem
 * código. Avisa antes quantas pontuações ainda não enviadas serão descartadas.
 */
export function ServerSwitchDialog({
  current,
  loadPending,
  onSubmit,
  loadSaved,
  onReturn,
  onClose,
}: Props) {
  const [apiUrl, setApiUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: RegistrationField; message: string } | null>(null);
  /** null = contando; -1 = não deu para contar. */
  const [pending, setPending] = useState<number | null>(null);
  const [saved, setSaved] = useState<{ apiUrl: string; deviceName: string }[]>([]);
  const [returning, setReturning] = useState<string | null>(null);

  useEffect(() => {
    loadPending()
      .then((p) => setPending(p.scores))
      // Não deu para contar: avisa do descarte mesmo assim (do lado seguro).
      .catch(() => setPending(-1));
  }, [loadPending]);

  useEffect(() => {
    loadSaved()
      .then(setSaved)
      .catch(() => setSaved([]));
  }, [loadSaved]);

  const goBack = async (url: string) => {
    if (busy || pending === null) return;
    setBusy(true);
    setReturning(url);
    setError(null);
    const result = await onReturn(url).catch(() => null);
    setBusy(false);
    setReturning(null);
    if (result?.ok) return onClose();
    if (result && !result.ok && result.forgotten)
      setSaved((s) => s.filter((x) => x.apiUrl !== url));
    setError({
      field: "form",
      message: result && !result.ok ? result.message : "Não foi possível voltar. Tente de novo.",
    });
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await onSubmit({ apiUrl, code }).catch(() => null);
    setBusy(false);
    if (result?.ok) return onClose();
    setError(
      result && !result.ok
        ? { field: result.field, message: result.message }
        : { field: "form", message: "Não foi possível trocar de servidor. Tente de novo." },
    );
  };

  const discard = pending !== null && pending !== 0;
  const fieldError = (f: RegistrationField) => (error?.field === f ? error.message : null);

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={[textStyles.screenTitle, styles.title]}>Registrar em outro servidor</Text>
        <Text style={[textStyles.body, styles.muted]}>Atual: {current}</Text>
        <Text style={[textStyles.bodyStrong, discard ? styles.error : styles.muted]}>
          {pending === null
            ? " "
            : pending === -1
              ? "Pontuações ainda não enviadas ao servidor atual, se houver, serão descartadas. Os jogos e o ranking deste tablet serão trocados pelos do servidor novo."
              : discard
                ? `${pending} ${pending === 1 ? "pontuação ainda não foi enviada" : "pontuações ainda não foram enviadas"} ao servidor atual e ${pending === 1 ? "será descartada" : "serão descartadas"}. Os jogos e o ranking deste tablet serão trocados pelos do servidor novo.`
                : "Os jogos e o ranking deste tablet serão trocados pelos do servidor novo."}
        </Text>

        <Text style={[textStyles.label, styles.label]}>Voltar para um servidor já usado</Text>
        {saved.length === 0 && (
          <Text style={[textStyles.body, styles.muted]}>
            Nenhum outro servidor guardado ainda. Ao registrar num servidor novo, o atual fica
            guardado aqui para voltar sem código.
          </Text>
        )}
        {saved.map((s) => (
          <Pressable
            key={s.apiUrl}
            accessibilityRole="button"
            disabled={pending === null}
            onPress={() => void goBack(s.apiUrl)}
            style={({ pressed }) => [styles.savedButton, pressed && styles.pressed]}
          >
            <Text style={[textStyles.bodyStrong, styles.savedUrl]}>
              {returning === s.apiUrl ? "Conferindo…" : s.apiUrl}
            </Text>
            <Text style={[textStyles.body, styles.muted]}>{s.deviceName}</Text>
          </Pressable>
        ))}
        <Text style={[textStyles.label, styles.label]}>Ou registrar num servidor novo</Text>
        <Text style={[textStyles.body, styles.muted]}>
          Gere um código em Tablets, no painel do servidor novo. O PIN do quiosque continua o mesmo.
        </Text>

        <Text style={[textStyles.label, styles.label]}>Endereço do servidor novo</Text>
        <TextInput
          value={apiUrl}
          onChangeText={(t) => {
            setApiUrl(t);
            setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://10.0.0.10"
          placeholderTextColor={colors.textMuted}
          style={[textStyles.body, styles.input, fieldError("apiUrl") && styles.inputError]}
        />
        {fieldError("apiUrl") && (
          <Text style={[textStyles.body, styles.error]}>{fieldError("apiUrl")}</Text>
        )}

        <Text style={[textStyles.label, styles.label]}>Código de registro</Text>
        <TextInput
          value={code}
          onChangeText={(t) => {
            setCode(t);
            setError(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={9}
          placeholder="ABCD2345"
          placeholderTextColor={colors.textMuted}
          style={[textStyles.body, styles.input, fieldError("code") && styles.inputError]}
          onSubmitEditing={() => void submit()}
        />
        {fieldError("code") && (
          <Text style={[textStyles.body, styles.error]}>{fieldError("code")}</Text>
        )}

        {fieldError("form") && (
          <Text style={[textStyles.body, styles.error]}>{fieldError("form")}</Text>
        )}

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
            disabled={pending === null}
            onPress={() => void submit()}
            style={({ pressed }) => [
              styles.button,
              discard ? styles.danger : styles.primary,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[textStyles.button, discard ? styles.dangerText : styles.primaryText]}>
              {busy ? "Registrando…" : discard ? "Descartar e registrar" : "Registrar"}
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
    gap: spacing.sm,
    padding: spacing.xxl,
    borderRadius: radius.card * 1.5,
    backgroundColor: colors.card,
    ...cardShadow.native,
  },
  title: { color: colors.primary },
  muted: { color: colors.textMuted },
  label: { color: colors.textTitle, marginTop: spacing.sm },
  input: {
    minHeight: touch.minTarget + 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    color: colors.text,
  },
  inputError: { borderColor: colors.error },
  savedButton: {
    minHeight: touch.minTarget + 8,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    backgroundColor: colors.background,
  },
  savedUrl: { color: colors.primary },
  error: { color: colors.error },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.md,
    marginTop: spacing.md,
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
  danger: { backgroundColor: colors.error },
  pressed: { opacity: 0.85 },
  primaryText: { color: colors.onPrimary },
  dangerText: { color: colors.onError },
  plain: { backgroundColor: colors.background },
  plainText: { color: colors.text },
});
