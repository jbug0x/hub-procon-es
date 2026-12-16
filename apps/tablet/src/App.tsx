import { colors, textStyles } from "@hub/ui";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, Text, View } from "react-native";

import type { Store } from "./db/client";
import { openLocalStore } from "./db/open";
import { pinCrypto, secureStore } from "./device/native";
import { hideSystemBars } from "./device/system-bars";
import { currentRegistration, type RegistrationInput, registerTablet } from "./device/registration";
import type { LocalGame } from "./db/content";
import { GameSoonScreen } from "./screens/GameSoonScreen";
import { RankingScreen } from "./screens/RankingScreen";
import { fetchGlobalRanking } from "./ranking/global";
import { createApiClient } from "./api/client";
import { HubScreen } from "./screens/HubScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { useSync } from "./sync/useSync";

type State =
  | { screen: "loading" }
  | { screen: "error"; message: string }
  | { screen: "register"; store: Store }
  | {
      screen: "home";
      store: Store;
      apiUrl: string;
      deviceName: string;
      game?: LocalGame | undefined;
      ranking?: { games: LocalGame[]; gameId: string } | undefined;
    };

export function App() {
  const [state, setState] = useState<State>({ screen: "loading" });

  // Sincronização vive aqui (o App nunca desmonta), não em uma tela.
  const registered = state.screen === "home" ? state : null;
  const sync = useSync(registered?.store ?? null, registered?.apiUrl ?? null);

  useEffect(() => {
    hideSystemBars();
    const sub = AppState.addEventListener("change", (s) => s === "active" && hideSystemBars());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    (async () => {
      const store = await openLocalStore();
      const registration = await currentRegistration({ store, secrets: secureStore });
      setState(
        registration ? { screen: "home", store, ...registration } : { screen: "register", store },
      );
    })().catch((err: unknown) => setState({ screen: "error", message: String(err) }));
  }, []);

  // Aba "Geral": consulta ao vivo com o token do tablet (lido do armazenamento seguro).
  const apiUrl = registered?.apiUrl ?? null;
  const loadGlobal = useCallback(
    async (gameId: string) => {
      const token = apiUrl ? await secureStore.get("hub.deviceToken") : null;
      const api = apiUrl && token ? createApiClient({ baseUrl: apiUrl, token }) : null;
      return fetchGlobalRanking(api, gameId);
    },
    [apiUrl],
  );

  const register = useCallback(
    async (input: RegistrationInput) => {
      if (state.screen !== "register") throw new Error("estado inesperado");
      const result = await registerTablet(input, {
        store: state.store,
        secrets: secureStore,
        ...pinCrypto,
      });
      if (result.ok) {
        setState({
          screen: "home",
          store: state.store,
          apiUrl: result.apiUrl,
          deviceName: result.deviceName,
        });
      }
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
      {state.screen === "home" &&
        (state.ranking ? (
          <RankingScreen
            store={state.store}
            sync={sync}
            games={state.ranking.games}
            gameId={state.ranking.gameId}
            loadGlobal={loadGlobal}
            onBack={() => setState({ ...state, ranking: undefined })}
          />
        ) : state.game ? (
          <GameSoonScreen
            game={state.game}
            onBack={() => setState({ ...state, game: undefined })}
          />
        ) : (
          <HubScreen
            store={state.store}
            sync={sync}
            onOpenGame={(game) => setState({ ...state, game })}
            onOpenRanking={(games) =>
              games[0] && setState({ ...state, ranking: { games, gameId: games[0].id } })
            }
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  error: { color: colors.error },
});
