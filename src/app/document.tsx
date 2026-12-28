import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";

export default function DocumentScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>GARASI PRIME</Text>
      <Text style={styles.title}>Dokumen belum tersedia</Text>
      <Text style={styles.description}>
        Dokumen untuk halaman ini belum ditambahkan.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/")}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Kembali ke katalog</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: palette.cream,
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  title: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
  description: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
  button: {
    backgroundColor: palette.gold,
    borderRadius: 12,
    marginTop: 20,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonText: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: "800",
  },
});
