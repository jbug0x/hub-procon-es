import { colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from "react-native";

import type { Store } from "./db/client";
import { openLocalStore } from "./db/open";
import { pinCrypto, secureStore } from "./device/native";
import { hideSystemBars } from "./device/system-bars";
import { kiosk } from "./device/kiosk";
import { verifyPin } from "./device/pin";
import { type PinCheck, PinPad } from "./components/PinPad";
import { createIdleTimer, createPinGuard, createSecretTap, IDLE_MS } from "./kiosk/rules";
import { currentRegistration, type RegistrationInput, registerTablet } from "./device/registration";
import type { LocalGame } from "./db/content";
import { GameSoonScreen } from "./screens/GameSoonScreen";
import { RankingScreen } from "./screens/RankingScreen";
import { fetchGlobalRanking } from "./ranking/global";
import { createApiClient } from "./api/client";
import { HubScreen } from "./screens/HubScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { useSync } from "./sync/useSync";

/** Aba "Geral" do ranking: espera curta pela API. */
const GLOBAL_TIMEOUT_MS = 4000;
/** Intervalo mínimo entre dois pedidos de fixação ao Android. */
const PIN_ASK_GAP_MS = 30_000;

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
      try {
        const token = apiUrl ? await secureStore.get("hub.deviceToken") : null;
        // Tempo curto: fora da rede, o público não deve esperar 8 s pela mensagem.
        const api =
          apiUrl && token
            ? createApiClient({ baseUrl: apiUrl, token, timeoutMs: GLOBAL_TIMEOUT_MS })
            : null;
        return await fetchGlobalRanking(api, gameId);
      } catch {
        return { kind: "error" } as const;
      }
    },
    [apiUrl],
  );

  // --- Quiosque (ADR 0009) ---
  const isHome = state.screen === "home";
  const [maintenance, setMaintenance] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const guard = useRef(createPinGuard()).current;
  const secret = useRef(createSecretTap()).current;
  const idle = useRef<ReturnType<typeof createIdleTimer> | null>(null);
  const lastPinAsk = useRef(0);

  // Fixa o app na tela (o Android pede confirmação), menos em manutenção.
  useEffect(() => {
    if (!isHome || maintenance) return;
    // Se a pessoa recusar o aviso do Android, não pergunta de novo na mesma hora
    // (o próprio aviso pode fazer o app "voltar ao primeiro plano").
    const pin = () => {
      const now = Date.now();
      if (kiosk.isPinned() || now - lastPinAsk.current < PIN_ASK_GAP_MS) return;
      lastPinAsk.current = now;
      kiosk.start();
    };
    pin();
    const sub = AppState.addEventListener("change", (s) => s === "active" && pin());
    return () => sub.remove();
  }, [isHome, maintenance]);

  // Sem toque por IDLE_MS: volta ao hub, fecha o PIN e, se em manutenção, volta a fixar.
  useEffect(() => {
    if (!isHome) return;
    const timer = createIdleTimer(IDLE_MS, () => {
      setPinOpen(false);
      setMaintenance(false);
      setState((s) => (s.screen === "home" ? { ...s, game: undefined, ranking: undefined } : s));
    });
    idle.current = timer;
    const sub = AppState.addEventListener("change", (s) => s === "active" && timer.poke());
    return () => {
      timer.stop();
      sub.remove();
      idle.current = null;
    };
  }, [isHome]);

  const checkPin = useCallback(
    async (pin: string): Promise<PinCheck> => {
      const wait = guard.waitMs();
      if (wait > 0) return { ok: false, waitMs: wait };
      const stored = await secureStore.get("hub.pinHash");
      if (stored && (await verifyPin(pin, stored, pinCrypto))) {
        guard.succeed();
        kiosk.stop();
        setPinOpen(false);
        setMaintenance(true);
        return { ok: true };
      }
      guard.fail();
      return { ok: false, waitMs: guard.waitMs() };
    },
    [guard],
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
    <View
      style={styles.root}
      onStartShouldSetResponderCapture={() => {
        idle.current?.poke();
        return false;
      }}
    >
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
      {state.screen === "home" && maintenance && (
        <View style={styles.maintenance}>
          <Text style={[textStyles.bodyStrong, styles.maintenanceText]}>
            Modo manutenção: o app não está fixado na tela. Volta sozinho após 2 minutos sem toque.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setMaintenance(false)}
            style={styles.maintenanceButton}
          >
            <Text style={[textStyles.button, styles.maintenanceButtonText]}>
              Voltar ao modo quiosque
            </Text>
          </Pressable>
        </View>
      )}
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
            onBrandPress={() => !maintenance && secret.tap() && setPinOpen(true)}
            onOpenRanking={(games) =>
              games[0] && setState({ ...state, ranking: { games, gameId: games[0].id } })
            }
          />
        ))}
      {state.screen === "home" && pinOpen && (
        <PinPad onSubmit={checkPin} onCancel={() => setPinOpen(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  error: { color: colors.error },
  maintenance: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.sm,
    backgroundColor: colors.accent,
  },
  maintenanceText: { flex: 1, color: colors.onAccent },
  maintenanceButton: {
    minHeight: touch.minTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
    backgroundColor: colors.onAccent,
  },
  maintenanceButtonText: { color: colors.accent },
});
