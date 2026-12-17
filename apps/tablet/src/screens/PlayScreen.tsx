import { colors } from "@hub/ui";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { Store } from "../db/client";
import { contentOf, type LocalGame } from "../db/content";
import type { GameType } from "../games/registry";

interface Props {
  store: Store;
  game: LocalGame;
  type: GameType;
  /** Partida começou (conteúdo carregado): o hub grava o evento `started`. */
  onStart: () => void;
  onFinish: (points: number) => void;
  onExit: () => void;
}

/** Carrega o conteúdo do jogo do banco local e entrega ao módulo do tipo. */
export function PlayScreen({ store, game, type, onStart, onFinish, onExit }: Props) {
  const [content, setContent] = useState<unknown[] | null>(null);

  useEffect(() => {
    let alive = true;
    store
      .read((db) => contentOf(db, game.id))
      .then((rows) => alive && setContent(rows.map((r) => r.data)))
      .catch(() => alive && setContent([]));
    return () => {
      alive = false;
    };
  }, [store, game.id]);

  // `started` uma vez por partida (a tela é recriada a cada partida).
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !content || content.length === 0) return;
    started.current = true;
    onStart();
  }, [content, onStart]);

  if (!content) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  const { Play } = type;
  return (
    <Play
      title={game.title}
      content={content}
      config={game.config}
      onFinish={({ points }) => onFinish(points)}
      onExit={onExit}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
