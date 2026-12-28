import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";
import { useRouter } from "expo-router";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/lib/supabase";

interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: "admin" | "user";
  readonly is_active: boolean;
  readonly showroom_name: string | null;
  readonly showroom_status:
    | "pending"
    | "approved"
    | "rejected"
    | "suspended"
    | "none"
    | "unknown";
}

export default function UsersScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [syncMessage, setSyncMessage] = useState("");
  const [syncWarning, setSyncWarning] = useState("");
  const requestIdRef = useRef(0);

  const loadUsers = useCallback(async (showLoader = true) => {
    const requestId = ++requestIdRef.current;
    if (showLoader) setIsLoading(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id,name,email,role,is_active,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;

      const profileRows = data ?? [];
      const profileIds = profileRows.map((profile) => profile.id);
      const showroomResult = profileIds.length
        ? await supabase
            .from("showrooms")
            .select("owner_id,name,status")
            .in("owner_id", profileIds)
        : { data: [], error: null };
      if (requestId !== requestIdRef.current) return;

      const showroomsByOwner = new Map<
        string,
        { name: string; status: User["showroom_status"] }
      >();
      if (!showroomResult.error) {
        for (const showroom of showroomResult.data ?? []) {
          showroomsByOwner.set(showroom.owner_id, {
            name: showroom.name,
            status: showroom.status,
          });
        }
      }

      setUsers(
        profileRows.map((profile) => {
          const showroom = showroomsByOwner.get(profile.id);
          return {
            ...profile,
            showroom_name: showroom?.name ?? null,
            showroom_status: showroomResult.error
              ? "unknown"
              : showroom?.status ?? "none",
          };
        }) as User[],
      );
      setSyncWarning(
        showroomResult.error
          ? `Status showroom belum dapat dimuat: ${showroomResult.error.message}`
          : "",
      );
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengambil data pengguna.",
      );
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = setTimeout(() => void loadUsers(), 0);
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void loadUsers(false), 250);
    };
    const channel = supabase
      .channel("admin-users-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "showrooms" },
        scheduleRefresh,
      )
      .subscribe((status) => {
        setSyncMessage(
          status === "SUBSCRIBED"
            ? "Sinkronisasi langsung aktif"
            : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
              ? "Sinkronisasi terputus. Tekan Perbarui untuk memuat ulang."
              : "Menghubungkan sinkronisasi...",
        );
      });

    return () => {
      clearTimeout(initialLoad);
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [loadUsers]);

  const setRole = async (user: User, role: "admin" | "user") => {
    if (user.role === role) return;
    Alert.alert(
      "Ubah role pengguna?",
      `${user.name || user.email} akan menjadi ${role === "admin" ? "Administrator" : "Pengguna"}.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Ubah",
          onPress: async () => {
    const { error } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", user.id);
    if (error) {
      Alert.alert("Gagal mengubah role", error.message);
      return;
    }
    setUsers((current) =>
      current.map((item) => (item.id === user.id ? { ...item, role } : item)),
    );
          },
        },
      ],
    );
  };

  const setActive = async (user: User, isActive: boolean) => {
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: isActive })
      .eq("id", user.id);
    if (error) {
      Alert.alert("Gagal mengubah status", error.message);
      return;
    }
    setUsers((current) =>
      current.map((item) =>
        item.id === user.id ? { ...item, is_active: isActive } : item,
      ),
    );
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const accountTypeLabel = (user: User) => {
    if (user.role === "admin") return "Administrator";
    if (user.showroom_status === "approved") {
      return `Penjual showroom${user.showroom_name ? ` · ${user.showroom_name}` : ""}`;
    }
    if (user.showroom_status === "pending") return "Pengajuan showroom menunggu";
    if (user.showroom_status === "rejected") return "Pengajuan showroom ditolak";
    if (user.showroom_status === "suspended") return "Showroom dinonaktifkan";
    if (user.showroom_status === "unknown") return "Status showroom belum tersinkron";
    return "Pengguna biasa";
  };
  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      !normalizedQuery ||
      user.name.toLowerCase().includes(normalizedQuery) ||
      user.email.toLowerCase().includes(normalizedQuery) ||
      user.showroom_name?.toLowerCase().includes(normalizedQuery);
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Kembali ke katalog</Text>
      </Pressable>
      <Text style={styles.eyebrow}>DATA PENGGUNA</Text>
      <Text style={styles.title}>Daftar Pengguna</Text>
      <Text style={styles.subtitle}>Pengguna dan role dari Supabase</Text>
      <View style={styles.syncRow}>
        <Text style={styles.syncText}>{syncMessage || "Memeriksa sinkronisasi..."}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={isLoading}
          onPress={() => void loadUsers()}
          style={styles.refreshButton}
        >
          <Text style={styles.refreshText}>{isLoading ? "Memuat..." : "Perbarui"}</Text>
        </Pressable>
      </View>
      <TextInput
        accessibilityLabel="Cari pengguna"
        autoCapitalize="none"
        onChangeText={setSearchQuery}
        placeholder="Cari nama atau email"
        placeholderTextColor={palette.muted}
        style={styles.searchInput}
        value={searchQuery}
      />
      <View style={styles.filters}>
        {(["all", "user", "admin"] as const).map((filter) => (
          <Pressable
            accessibilityRole="button"
            key={filter}
            onPress={() => setRoleFilter(filter)}
            style={[styles.filterButton, roleFilter === filter && styles.filterActive]}
          >
            <Text style={[styles.filterText, roleFilter === filter && styles.filterTextActive]}>
              {filter === "all" ? "Semua" : filter === "admin" ? "Admin" : "User"}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <BrandActivityIndicator color={palette.goldDeep} size="large" style={styles.loading} />
      ) : errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(user) => user.id}
          contentContainerStyle={styles.list}
          onRefresh={() => void loadUsers()}
          refreshing={isLoading}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Tidak ada pengguna yang cocok.</Text>
          }
          ListHeaderComponent={
            syncWarning ? (
              <Text accessibilityRole="alert" style={styles.syncWarning}>
                {syncWarning}
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.identity}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.email}>{item.email}</Text>
                <Text style={styles.accountType}>{accountTypeLabel(item)}</Text>
                </View>
                <Text style={[styles.statusBadge, item.is_active ? styles.statusActive : styles.statusInactive]}>
                  {item.is_active ? "Aktif" : "Nonaktif"}
                </Text>
              </View>
              <Text style={styles.roleLabel}>Role</Text>
              <View style={styles.roleChoices}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setRole(item, "user")}
                  style={[styles.roleButton, item.role === "user" && styles.roleActive]}
                >
                  <Text style={[styles.roleButtonText, item.role === "user" && styles.roleTextActive]}>User</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setRole(item, "admin")}
                  style={[styles.roleButton, item.role === "admin" && styles.roleActive]}
                >
                  <Text style={[styles.roleButtonText, item.role === "admin" && styles.roleTextActive]}>Admin</Text>
                </Pressable>
              </View>
              <View style={styles.statusRow}>
                <Text style={styles.statusText}>Akun aktif</Text>
                <Switch
                  onValueChange={(isActive) => setActive(item, isActive)}
                  trackColor={{ false: palette.line, true: palette.goldSoft }}
                  thumbColor={item.is_active ? palette.gold : palette.surface}
                  value={item.is_active}
                />
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    backgroundColor: palette.cream,
    flex: 1,
    padding: 20,
    paddingTop: 16,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 24,
  },
  backButtonText: {
    color: palette.goldDeep,
    fontSize: 15,
    fontWeight: "700",
  },
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    fontWeight: "800",
    marginTop: 6,
  },
  accountType: { color: palette.goldDeep, fontSize: 12, fontWeight: "800", marginTop: 5 },
  subtitle: {
    color: palette.muted,
    fontSize: 15,
    marginTop: 6,
    marginBottom: 16,
  },
  syncRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  syncText: { color: palette.muted, flex: 1, fontSize: 11, paddingRight: 8 },
  refreshButton: {
    backgroundColor: palette.ink,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshText: { color: palette.onInk, fontSize: 12, fontWeight: "800" },
  searchInput: { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 10, borderWidth: 1, color: palette.text, marginTop: 8, paddingHorizontal: 12, paddingVertical: 10 },
  filters: { flexDirection: "row", gap: 8, marginTop: 12 },
  filterButton: { borderColor: palette.line, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  filterActive: { backgroundColor: palette.gold, borderColor: palette.gold },
  filterText: { color: palette.muted, fontSize: 13, fontWeight: "700" },
  filterTextActive: { color: palette.ink },
  loading: {
    marginTop: 40,
  },
  list: {
    gap: 12,
    paddingVertical: 24,
  },
  card: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: { alignItems: "flex-start", flexDirection: "row", justifyContent: "space-between" },
  identity: { flex: 1, paddingRight: 8 },
  statusBadge: { borderRadius: 999, fontSize: 11, fontWeight: "800", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 },
  statusActive: { backgroundColor: palette.successSoft, color: palette.success },
  statusInactive: { backgroundColor: palette.dangerSoft, color: palette.danger },
  name: {
    color: palette.text,
    fontSize: 17,
    fontWeight: "700",
  },
  email: {
    color: palette.goldDeep,
    fontSize: 14,
    marginTop: 6,
  },
  roleLabel: { color: palette.muted, fontSize: 12, fontWeight: "700", marginTop: 14 },
  roleChoices: { flexDirection: "row", gap: 8, marginTop: 6 },
  roleButton: { alignItems: "center", borderColor: palette.line, borderRadius: 8, borderWidth: 1, flex: 1, paddingVertical: 9 },
  roleActive: { backgroundColor: palette.gold, borderColor: palette.gold },
  roleButtonText: { color: palette.text, fontSize: 13, fontWeight: "800" },
  roleTextActive: { color: palette.ink },
  statusRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  statusText: { color: palette.text, fontSize: 13, fontWeight: "700" },
  emptyText: { color: palette.muted, paddingVertical: 24, textAlign: "center" },
  errorText: {
    color: palette.danger,
    fontSize: 14,
    marginTop: 24,
  },
  syncWarning: { color: palette.warning, fontSize: 12, lineHeight: 18, paddingVertical: 8 },
});
