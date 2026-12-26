import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { authStorage } from "@/lib/secureStorage";
import { supabase } from "@/lib/supabase";

export default function DashboardScreen() {
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [vehicleCount, setVehicleCount] = useState<number | null>(null);
  const [favoriteCount, setFavoriteCount] = useState(0);

  useEffect(() => {
    const loadStats = async () => {
      const { count } = await supabase
        .from("vehicles")
        .select("id", { count: "exact", head: true });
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
          <ActivityIndicator color="#b91c1c" />
        ) : (
          <Text style={styles.signOutText}>Keluar</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignSelf: "center", backgroundColor: "#f6f4ef", width: "100%", maxWidth: 760 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 48, paddingBottom: 32 },
  topBar: { alignItems: "center", flexDirection: "row", marginBottom: 24 },
  backText: { color: "#2563eb", fontSize: 14, fontWeight: "800" },
  topBarTitle: { color: "#0f172a", flex: 1, fontSize: 16, fontWeight: "800", textAlign: "center" },
  eyebrow: { color: "#2563eb", fontSize: 12, fontWeight: "800", letterSpacing: 1.4 },
  title: { color: "#0f172a", fontSize: 30, fontWeight: "800", marginBottom: 18, marginTop: 6 },
  card: { backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: 16, borderWidth: 1, padding: 16 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: { backgroundColor: "#111827", borderRadius: 14, flex: 1, padding: 16 },
  statValue: { color: "#ffffff", fontSize: 24, fontWeight: "800" },
  statLabel: { color: "#cbd5e1", fontSize: 12, marginTop: 3 },
  label: { color: "#64748b", fontSize: 12, fontWeight: "700", marginTop: 8 },
  value: { color: "#0f172a", fontSize: 16, fontWeight: "700", marginTop: 4 },
  status: { alignSelf: "flex-start", backgroundColor: "#dcfce7", borderRadius: 6, color: "#166534", fontSize: 13, fontWeight: "800", marginTop: 4, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 },
  primaryButton: { alignItems: "center", backgroundColor: "#2563eb", borderRadius: 10, marginTop: 16, paddingVertical: 12 },
  primaryButtonText: { color: "#ffffff", fontSize: 14, fontWeight: "800" },
  secondaryButton: { alignItems: "center", borderColor: "#cbd5e1", borderRadius: 10, borderWidth: 1, marginTop: 10, paddingVertical: 12 },
  secondaryButtonText: { color: "#334155", fontSize: 14, fontWeight: "800" },
  signOutButton: { alignItems: "center", borderColor: "#fecaca", borderRadius: 10, borderWidth: 1, marginTop: 10, paddingVertical: 12 },
  signOutText: { color: "#b91c1c", fontSize: 14, fontWeight: "800" },
});
