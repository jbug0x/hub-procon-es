import { colors, radius, spacing, textStyles, touch } from "@hub/ui";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from "react-native";

import type { Store } from "./db/client";
import { openLocalStore } from "./db/open";
import { newId, pinCrypto, secureStore } from "./device/native";
import { hideSystemBars } from "./device/system-bars";
import { kiosk } from "./device/kiosk";
import { verifyPin } from "./device/pin";
import { type PinCheck, PinPad } from "./components/PinPad";
import { createIdleTimer, createPinGuard, createSecretTap, IDLE_MS } from "./kiosk/rules";
import {
  changeApiUrl,
  currentRegistration,
  type RegistrationInput,
  otherSavedServers,
  registerTablet,
  returnToServer,
  switchServer,
} from "./device/registration";
import { ApiUrlDialog } from "./components/ApiUrlDialog";
import { ServerSwitchDialog } from "./components/ServerSwitchDialog";
import type { LocalGame } from "./db/content";
import { GameSoonScreen } from "./screens/GameSoonScreen";
import { EndScreen } from "./screens/EndScreen";
import { PlayScreen } from "./screens/PlayScreen";
import { gameTypeOf } from "./games/registry";
import { pendingCounts, recordEvent, recordScore } from "./db/queue";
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
      /** Trocas de servidor nesta abertura do app (recria a sincronização e o hub). */
      generation?: number;
      /** Partida aberta. `points` definido = fim de jogo; `round` recria a partida. */
      play?:
        | { game: LocalGame; games: LocalGame[]; round: number; points?: number | undefined }
        | undefined;
      ranking?: { games: LocalGame[]; gameId: string } | undefined;
    };

export function App() {
  const [state, setState] = useState<State>({ screen: "loading" });

  // Sincronização vive aqui (o App nunca desmonta), não em uma tela.
  const registered = state.screen === "home" ? state : null;
  const sync = useSync(
    registered?.store ?? null,
    registered?.apiUrl ?? null,
    registered?.generation ?? 0,
  );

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
  const [apiDialog, setApiDialog] = useState(false);
  const [serverDialog, setServerDialog] = useState(false);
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

  const homeStore = registered?.store ?? null;
  const loadPending = useCallback(
    () => (homeStore ? pendingCounts(homeStore.db) : Promise.resolve({ scores: 0, events: 0 })),
    [homeStore],
  );
  const loadSaved = useCallback(
    () =>
      homeStore
        ? otherSavedServers({ store: homeStore, secrets: secureStore })
        : Promise.resolve([]),
    [homeStore],
  );

  // Sem toque por IDLE_MS: volta ao hub, fecha o PIN e, se em manutenção, volta a fixar.
  useEffect(() => {
    if (!isHome) return;
    const timer = createIdleTimer(IDLE_MS, () => {
      setPinOpen(false);
      setMaintenance(false);
      setApiDialog(false);
      setServerDialog(false);
      setState((s) => (s.screen === "home" ? { ...s, play: undefined, ranking: undefined } : s));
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

  // Trocou de servidor: volta ao hub (vazio até a sincronização baixar o conteúdo novo).
  const afterSwitch = (result: { apiUrl: string; deviceName: string }) =>
    setState((s) =>
      s.screen === "home"
        ? {
            ...s,
            apiUrl: result.apiUrl,
            deviceName: result.deviceName,
            generation: (s.generation ?? 0) + 1,
            play: undefined,
            ranking: undefined,
          }
        : s,
    );

  type Home = Extract<State, { screen: "home" }>;
  type Play = NonNullable<Home["play"]>;

  // Partida: tela do módulo do jogo, depois o fim de jogo (apelido) e o ranking.
  function renderPlay(home: Home, play: Play) {
    const toHub = () => setState({ ...home, play: undefined });
    const type = gameTypeOf(play.game.typeId);
    if (!type) return <GameSoonScreen game={play.game} onBack={toHub} />;
    const deps = { newId, now: () => new Date() };
    if (play.points === undefined) {
      return (
        <PlayScreen
          key={play.round}
          store={home.store}
          game={play.game}
          type={type}
          onStart={() =>
            void recordEvent(home.store, { gameId: play.game.id, kind: "started" }, deps).catch(
              () => undefined,
            )
          }
          onFinish={(points) => {
            // A partida conta nas estatísticas ao terminar, com ou sem apelido depois.
            void recordEvent(home.store, { gameId: play.game.id, kind: "finished" }, deps).catch(
              () => undefined,
            );
            setState({ ...home, play: { ...play, points } });
          }}
          onExit={toHub}
        />
      );
    }
    const points = play.points;
    return (
      <EndScreen
        store={home.store}
        gameId={play.game.id}
        points={points}
        onSave={async (nickname) => {
          const result = await recordScore(
            home.store,
            { gameId: play.game.id, nickname, points },
            deps,
          );
          if (result.ok) {
            setState({
              ...home,
              play: undefined,
              ranking: { games: play.games, gameId: play.game.id },
            });
            return { ok: true };
          }
          return result;
        }}
        onPlayAgain={() =>
          setState({ ...home, play: { ...play, points: undefined, round: play.round + 1 } })
        }
        onExit={toHub}
      />
    );
  }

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
            onPress={() => setApiDialog(true)}
            style={styles.maintenanceButton}
          >
            <Text style={[textStyles.button, styles.maintenanceButtonText]}>
              Trocar endereço da API
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setServerDialog(true)}
            style={styles.maintenanceButton}
          >
            <Text style={[textStyles.button, styles.maintenanceButtonText]}>
              Registrar em outro servidor
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setApiDialog(false);
              setServerDialog(false);
              setMaintenance(false);
            }}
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
        ) : state.play ? (
          renderPlay(state, state.play)
        ) : (
          <HubScreen
            // Trocou de servidor: remonta e relê o banco local (já sem os jogos do antigo).
            key={state.generation ?? 0}
            store={state.store}
            sync={sync}
            onOpenGame={(game, games) => setState({ ...state, play: { game, games, round: 0 } })}
            onBrandPress={() => !maintenance && secret.tap() && setPinOpen(true)}
            onOpenRanking={(games) =>
              games[0] && setState({ ...state, ranking: { games, gameId: games[0].id } })
            }
          />
        ))}
      {state.screen === "home" && maintenance && apiDialog && (
        <ApiUrlDialog
          current={state.apiUrl}
          onClose={() => setApiDialog(false)}
          onSubmit={async (raw) => {
            const result = await changeApiUrl(raw, { store: state.store, secrets: secureStore });
            if (result.ok)
              setState((s) =>
                s.screen === "home"
                  ? { ...s, apiUrl: result.apiUrl, deviceName: result.deviceName }
                  : s,
              );
            return result;
          }}
        />
      )}
      {state.screen === "home" && maintenance && serverDialog && (
        <ServerSwitchDialog
          current={state.apiUrl}
          loadPending={loadPending}
          onClose={() => setServerDialog(false)}
          loadSaved={loadSaved}
          onSubmit={async (input) => {
            const result = await switchServer(input, { store: state.store, secrets: secureStore });
            if (result.ok) afterSwitch(result);
            return result;
          }}
          onReturn={async (apiUrl) => {
            const result = await returnToServer(apiUrl, {
              store: state.store,
              secrets: secureStore,
            });
            if (result.ok) afterSwitch(result);
            return result;
          }}
        />
      )}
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
