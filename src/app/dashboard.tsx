import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { authStorage } from "@/lib/secureStorage";
import { supabase } from "@/lib/supabase";

export default function DashboardScreen() {
  const { palette, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [vehicleCount, setVehicleCount] = useState<number | null>(null);
  const [favoriteCount, setFavoriteCount] = useState(0);

  useEffect(() => {
    const loadStats = async () => {
      const { count } = await supabase
        .from("vehicles")
        .select("id", { count: "planned", head: true });
      setVehicleCount(count ?? 0);
      const favorites = await authStorage.getItem("vehicle-favorites");
      try {
        setFavoriteCount(favorites ? JSON.parse(favorites).length : 0);
      } catch {
        setFavoriteCount(0);
      }
    };
    void loadStats();
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      Alert.alert("Berhasil", "Anda berhasil keluar.");
      router.replace("/login");
    } catch (error) {
      Alert.alert(
        "Gagal keluar",
        error instanceof Error ? error.message : "Terjadi kesalahan.",
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/")} accessibilityRole="button">
          <Text style={styles.backText}>‹ Katalog</Text>
        </Pressable>
        <Text style={styles.topBarTitle}>Dashboard</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={toggleTheme}
        style={styles.themeButton}
      >
        <Text style={styles.themeButtonLabel}>Tampilan aplikasi</Text>
        <Text style={styles.themeButtonValue}>
          {mode === "dark" ? "Gelap · Ubah ke terang" : "Terang · Ubah ke gelap"}
        </Text>
      </Pressable>
      <Text style={styles.eyebrow}>AREA PRIVAT</Text>
      <Text style={styles.title}>Ringkasan akun</Text>
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{vehicleCount?.toLocaleString("id-ID") ?? "-"}</Text>
          <Text style={styles.statLabel}>Kendaraan</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{favoriteCount}</Text>
          <Text style={styles.statLabel}>Favorit tersimpan</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{user?.email ?? "-"}</Text>
        <Text style={styles.label}>Status</Text>
        <Text style={styles.status}>Aktif</Text>
        <Text style={styles.label}>Role</Text>
        <Text style={styles.value}>{role === "admin" ? "Administrator" : "Pengguna"}</Text>
      </View>

      {role !== "admin" ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/showroom-application")}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>
            Ajukan atau kelola showroom
          </Text>
        </Pressable>
      ) : null}

      {role !== "admin" ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/seller")}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Kelola kendaraan jualan</Text>
        </Pressable>
      ) : null}

      {role === "admin" ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/admin")}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Buka panel admin</Text>
        </Pressable>
      ) : null}

      {role === "admin" ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/users")}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Lihat daftar pengguna</Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/notifications")}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Menu pemberitahuan</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/")}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Ke katalog</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={isSigningOut}
        onPress={handleSignOut}
        style={styles.signOutButton}
      >
        {isSigningOut ? (
          <BrandActivityIndicator color="#b91c1c" />
        ) : (
          <Text style={styles.signOutText}>Keluar</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: { flex: 1, alignSelf: "center", backgroundColor: palette.cream, width: "100%", maxWidth: 760 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32 },
  topBar: { alignItems: "center", flexDirection: "row", marginBottom: 24 },
  backText: { color: palette.goldDeep, fontSize: 14, fontWeight: "800" },
  topBarTitle: { color: palette.text, flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },
  themeButton: { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 14, borderWidth: 1, marginBottom: 18, padding: 13 },
  themeButtonLabel: { color: palette.muted, fontSize: 12, fontWeight: "700" },
  themeButtonValue: { color: palette.goldDeep, fontSize: 14, fontWeight: "900", marginTop: 4 },
  eyebrow: { color: palette.goldDeep, fontSize: 12, fontWeight: "800", letterSpacing: 1.4 },
  title: { color: palette.text, fontSize: 30, fontWeight: "800", marginBottom: 18, marginTop: 6 },
  card: { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 16, borderWidth: 1, padding: 16 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: { backgroundColor: palette.ink, borderRadius: 14, flex: 1, padding: 16 },
  statValue: { color: palette.onInk, fontSize: 24, fontWeight: "800" },
  statLabel: { color: palette.onInkMuted, fontSize: 12, marginTop: 3 },
  label: { color: palette.muted, fontSize: 12, fontWeight: "700", marginTop: 8 },
  value: { color: palette.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  status: { alignSelf: "flex-start", backgroundColor: palette.successSoft, borderRadius: 6, color: palette.success, fontSize: 13, fontWeight: "800", marginTop: 4, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 },
  primaryButton: { alignItems: "center", backgroundColor: palette.gold, borderRadius: 10, marginTop: 16, paddingVertical: 12 },
  primaryButtonText: { color: palette.ink, fontSize: 14, fontWeight: "800" },
  secondaryButton: { alignItems: "center", backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 10, borderWidth: 1, marginTop: 10, paddingVertical: 12 },
  secondaryButtonText: { color: palette.text, fontSize: 14, fontWeight: "800" },
  signOutButton: { alignItems: "center", borderColor: "#fecaca", borderRadius: 10, borderWidth: 1, marginTop: 10, paddingVertical: 12 },
  signOutText: { color: palette.danger, fontSize: 14, fontWeight: "800" },
});
