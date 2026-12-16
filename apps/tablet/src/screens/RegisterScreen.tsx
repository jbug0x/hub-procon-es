import { colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import type {
  RegistrationField,
  RegistrationInput,
  RegistrationResult,
} from "../device/registration";

interface Props {
  onSubmit: (input: RegistrationInput) => Promise<RegistrationResult>;
}

/**
 * Primeira abertura do tablet. Quem preenche é um servidor do Procon, com o código
 * gerado no painel; por isso aqui usamos o teclado do Android.
 */
export function RegisterScreen({ onSubmit }: Props) {
  const [form, setForm] = useState<RegistrationInput>({
    apiUrl: "",
    code: "",
    pin: "",
    pinConfirm: "",
  });
  const [error, setError] = useState<{ field: RegistrationField; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (field: keyof RegistrationInput) => (value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (error?.field === field) setError(null);
  };

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const result = await onSubmit(form);
      if (!result.ok) setError({ field: result.field, message: result.message });
    } catch {
      setError({ field: "form", message: "Algo deu errado ao registrar. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (field: RegistrationField) =>
    error?.field === field ? (
      <Text style={[textStyles.caption, styles.error]}>{error.message}</Text>
    ) : null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="height">
      <View style={styles.header}>
        <Text style={[textStyles.screenTitle, styles.onPrimary]}>Registrar este tablet</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={[textStyles.body, styles.text]}>
            Gere um código no painel (Tablets → Gerar código) e preencha abaixo. O PIN serve para
            sair do modo quiosque; anote num lugar seguro.
          </Text>

          <Field label="Endereço da API" error={fieldError("apiUrl")}>
            <Input
              value={form.apiUrl}
              onChangeText={set("apiUrl")}
              placeholder="http://10.0.0.10:3000"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Field>

          <Field label="Código de registro" error={fieldError("code")}>
            <Input
              value={form.code}
              onChangeText={set("code")}
              placeholder="ABCD2345"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={9}
            />
          </Field>

          <View style={styles.row}>
            <View style={styles.half}>
              <Field label="PIN do quiosque (4 a 8 números)" error={fieldError("pin")}>
                <Input
                  value={form.pin}
                  onChangeText={set("pin")}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={8}
                />
              </Field>
            </View>
            <View style={styles.half}>
              <Field label="Repita o PIN" error={fieldError("pinConfirm")}>
                <Input
                  value={form.pinConfirm}
                  onChangeText={set("pinConfirm")}
                  keyboardType="number-pad"
                  secureTextEntry
                  maxLength={8}
                />
              </Field>
            </View>
          </View>

          {fieldError("form")}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={submit}
            style={({ pressed }) => [styles.button, (pressed || busy) && styles.buttonPressed]}
          >
            {busy ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={[textStyles.button, styles.onPrimary]}>Registrar tablet</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={[textStyles.label, styles.label]}>{label}</Text>
      {children}
      {error}
    </View>
  );
}

function Input(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      style={[textStyles.body, styles.input]}
      placeholderTextColor={colors.textMuted}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
  body: { alignItems: "center", padding: spacing.xl },
  card: {
    width: "100%",
    maxWidth: 760,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  row: { flexDirection: "row", gap: spacing.lg },
  half: { flex: 1 },
  field: { gap: spacing.xs },
  label: { color: colors.textTitle },
  input: {
    minHeight: touch.minTarget + 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    color: colors.text,
    backgroundColor: colors.card,
  },
  text: { color: colors.text },
  error: { color: colors.error },
  onPrimary: { color: colors.onPrimary },
  button: {
    minHeight: touch.buttonHeight,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: { backgroundColor: colors.primaryPressed },
});
