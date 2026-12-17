import { colors, palette, spacing, textStyles } from "@hub/ui";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

/**
 * Cabeçalho do hub, como o do site do Procon-ES: fundo branco, marca à esquerda, formas
 * diagonais azuis à direita com o nome do governo. A faixa azul embaixo leva o título
 * e os controles (`children`).
 */
export function HubHeader({
  title,
  children,
  onBrandPress,
}: {
  title: string;
  children?: ReactNode;
  /** Gesto escondido do quiosque: toques na marca (sem dica visual nem leitura de tela). */
  onBrandPress?: (() => void) | undefined;
}) {
  return (
    <View>
      <View style={styles.top}>
        {/* Marca provisória até chegar o arquivo oficial da logo (ver PROGRESSO). */}
        <Pressable
          style={styles.brand}
          onPress={onBrandPress}
          accessible={false}
          android_disableSound
        >
          <Text style={[textStyles.screenTitle, styles.brandName]}>PROCON-ES</Text>
          <Text style={[textStyles.label, styles.brandSub]}>
            Instituto Estadual de Proteção e Defesa do Consumidor
          </Text>
        </Pressable>
        <View style={styles.shapes} pointerEvents="none">
          <View style={[styles.shape, styles.shapeA]} />
          <View style={[styles.shape, styles.shapeB]} />
          <View style={[styles.shape, styles.shapeC]} />
        </View>
        <View style={styles.gov}>
          <Text style={[textStyles.sectionTitle, styles.govName]}>GOVERNO DO ESTADO</Text>
          <Text style={[textStyles.sectionTitle, styles.govName]}>DO ESPÍRITO SANTO</Text>
          <Text style={[textStyles.caption, styles.govSub]}>Secretaria da Justiça</Text>
        </View>
      </View>
      <View style={styles.band}>
        <Text style={[textStyles.sectionTitle, styles.bandTitle]}>{title}</Text>
        <View style={styles.bandRight}>{children}</View>
      </View>
    </View>
  );
}

const HEIGHT = 112;

const styles = StyleSheet.create({
  top: {
    height: HEIGHT,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xxl,
    overflow: "hidden",
  },
  brand: { flex: 1, gap: 2 },
  brandName: { color: colors.primary, letterSpacing: 1 },
  brandSub: { color: colors.textMuted },
  shapes: { position: "absolute", top: 0, bottom: 0, right: 0, width: "52%" },
  shape: { position: "absolute", top: -20, bottom: -20, transform: [{ skewX: "-38deg" }] },
  shapeA: { left: 40, right: -200, backgroundColor: palette.blue[700] },
  shapeB: { left: 200, right: -200, backgroundColor: palette.blue[800] },
  shapeC: { left: 480, right: -200, backgroundColor: palette.blue[600] },
  gov: { alignItems: "flex-end" },
  govName: { color: colors.onPrimary, lineHeight: 24 },
  govSub: { color: colors.onPrimary },
  band: {
    backgroundColor: colors.primaryPressed,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bandTitle: { color: colors.onPrimary },
  bandRight: { flexDirection: "row", alignItems: "center", gap: spacing.md },
});
