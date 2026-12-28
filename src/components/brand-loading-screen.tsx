import { Image } from "expo-image";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useMemo } from "react";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";

interface BrandLoadingScreenProps {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
}

interface BrandActivityIndicatorProps {
  accessibilityLabel?: string;
  color?: string;
  size?: "small" | "large";
  style?: StyleProp<ViewStyle>;
}

export function BrandActivityIndicator({
  accessibilityLabel = "Memuat",
  color,
  size = "small",
  style,
}: BrandActivityIndicatorProps) {
  const { palette } = useAppTheme();
  const diameter = size === "large" ? 44 : 24;
  const markSize = size === "large" ? 14 : 8;

  return (
    <View style={[spinnerStyles.container, { height: diameter, width: diameter }, style]}>
      <ActivityIndicator
        accessibilityLabel={accessibilityLabel}
        color={color ?? palette.goldDeep}
        size={size}
      />
      <View pointerEvents="none" style={spinnerStyles.markContainer}>
        <Image
          contentFit="contain"
          source={require("@/assets/images/garasi-prime-mark.png")}
          style={{ height: markSize, width: markSize }}
        />
      </View>
    </View>
  );
}

export function BrandLoadingScreen({
  message = "Menyiapkan pengalaman Garasi Prime",
  error,
  onRetry,
}: BrandLoadingScreenProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <View style={styles.container}>
      <View style={styles.backgroundGlow} />
      <View style={styles.card}>
        <View style={styles.logoGlow} />
        <View style={styles.markFrame}>
          <Image
            accessibilityLabel="Logo Garasi Prime"
            contentFit="contain"
            source={require("@/assets/images/garasi-prime-mark.png")}
            style={styles.mark}
          />
        </View>
        <Text style={styles.brandName}>
          GARASI <Text style={styles.brandAccent}>PRIME</Text>
        </Text>
        <Text style={styles.tagline}>MARKETPLACE KENDARAAN PILIHAN</Text>
        <View style={styles.divider} />
        <View style={styles.statusRow}>
          {error ? (
            <View style={styles.errorIcon}>
              <Text style={styles.errorIconText}>!</Text>
            </View>
          ) : (
            <BrandActivityIndicator
              accessibilityLabel="Memuat Garasi Prime"
              color={palette.gold}
              size="small"
            />
          )}
          <Text style={styles.statusText}>
            {error ? "Tidak dapat memuat akun" : message}
          </Text>
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        {error && onRetry ? (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={styles.retryButton}>
            <Text style={styles.retryButtonText}>COBA LAGI</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.footer}>EKSKLUSIF · TERPERCAYA · TERPILIH</Text>
    </View>
  );
}

const spinnerStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  markContainer: {
    alignItems: "center",
    justifyContent: "center",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
});

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: palette.cream,
    flex: 1,
    justifyContent: "center",
    overflow: "hidden",
    padding: 24,
  },
  backgroundGlow: {
    backgroundColor: palette.goldSoft,
    borderRadius: 180,
    height: 360,
    opacity: 0.6,
    position: "absolute",
    right: -180,
    top: -190,
    width: 360,
  },
  card: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderColor: "#2d2b26",
    borderRadius: 30,
    borderWidth: 1,
    maxWidth: 390,
    overflow: "hidden",
    paddingHorizontal: 28,
    paddingVertical: 34,
    shadowColor: palette.ink,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.16,
    shadowRadius: 30,
    width: "100%",
  },
  logoGlow: {
    backgroundColor: palette.gold,
    borderRadius: 70,
    height: 140,
    opacity: 0.08,
    position: "absolute",
    top: 8,
    width: 140,
  },
  markFrame: {
    alignItems: "center",
    backgroundColor: "#242321",
    borderColor: "#55411e",
    borderRadius: 28,
    borderWidth: 1,
    height: 94,
    justifyContent: "center",
    width: 94,
  },
  mark: {
    height: 68,
    width: 68,
  },
  brandName: {
    color: palette.onInk,
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: 1.7,
    marginTop: 22,
  },
  brandAccent: {
    color: palette.gold,
  },
  tagline: {
    color: palette.onInkMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    marginTop: 7,
  },
  divider: {
    backgroundColor: "#393630",
    height: 1,
    marginVertical: 25,
    width: "100%",
  },
  statusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 11,
    justifyContent: "center",
    minHeight: 22,
  },
  statusText: {
    color: palette.onInk,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
  },
  errorIcon: {
    alignItems: "center",
    backgroundColor: "#5a2e25",
    borderRadius: 12,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  errorIconText: {
    color: "#ffd2bf",
    fontSize: 14,
    fontWeight: "900",
  },
  errorText: {
    color: palette.onInkMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    textAlign: "center",
  },
  retryButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 12,
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    width: "100%",
  },
  retryButtonText: {
    color: palette.ink,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  footer: {
    color: palette.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 24,
    textAlign: "center",
  },
});
