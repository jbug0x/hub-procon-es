import { colors, textStyles } from "@hub/ui";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import type { Store } from "./db/client";
import { gameCount } from "./db/content";
import { contentVersion } from "./db/meta";
import { openLocalStore } from "./db/open";
import { pinCrypto, secureStore } from "./device/native";
import { currentRegistration, type RegistrationInput, registerTablet } from "./device/registration";
import { HomeScreen } from "./screens/HomeScreen";
import { RegisterScreen } from "./screens/RegisterScreen";

type State =
  | { screen: "loading" }
  | { screen: "error"; message: string }
  | { screen: "register"; store: Store }
  | { screen: "home"; store: Store; deviceName: string; status: string };

async function homeState(store: Store, deviceName: string): Promise<State> {
  const [version, games] = await Promise.all([contentVersion(store.db), gameCount(store.db)]);
  return { screen: "home", store, deviceName, status: `Conteúdo v${version} · ${games} jogo(s)` };
}

export function App() {
  const [state, setState] = useState<State>({ screen: "loading" });

  useEffect(() => {
    (async () => {
      const store = await openLocalStore();
      const registration = await currentRegistration({ store, secrets: secureStore });
      setState(
        registration
          ? await homeState(store, registration.deviceName)
          : { screen: "register", store },
      );
    })().catch((err: unknown) => setState({ screen: "error", message: String(err) }));
  }, []);

  const register = useCallback(
    async (input: RegistrationInput) => {
      if (state.screen !== "register") throw new Error("estado inesperado");
      const result = await registerTablet(input, {
        store: state.store,
        secrets: secureStore,
        ...pinCrypto,
      });
      if (result.ok) setState(await homeState(state.store, result.deviceName));
      return result;
    },
    [state],
  );

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {state.screen === "loading" && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}
      {state.screen === "error" && (
        <View style={styles.center}>
          <Text style={[textStyles.body, styles.error]}>Erro ao abrir o app: {state.message}</Text>
        </View>
      )}
      {state.screen === "register" && <RegisterScreen onSubmit={register} />}
      {state.screen === "home" && (
        <HomeScreen deviceName={state.deviceName} status={state.status} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  error: { color: colors.error },
});
