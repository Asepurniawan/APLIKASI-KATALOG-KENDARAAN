import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { supabase } from "@/lib/supabase";

interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: "admin" | "user";
  readonly is_active: boolean;
}

const fetchUsers = async (): Promise<User[]> => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,name,email,role,is_active")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data || []) as User[];
};

export default function UsersScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");

  useEffect(() => {
    let isMounted = true;

    fetchUsers()
      .then((data) => {
        if (isMounted) {
          setUsers(data);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Terjadi kesalahan saat mengambil data pengguna.",
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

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
  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      !normalizedQuery ||
      user.name.toLowerCase().includes(normalizedQuery) ||
      user.email.toLowerCase().includes(normalizedQuery);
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
      <TextInput
        accessibilityLabel="Cari pengguna"
        autoCapitalize="none"
        onChangeText={setSearchQuery}
        placeholder="Cari nama atau email"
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
        <ActivityIndicator color="#0f766e" size="large" style={styles.loading} />
      ) : errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(user) => user.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Tidak ada pengguna yang cocok.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.identity}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.email}>{item.email}</Text>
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
                  trackColor={{ false: "#cbd5e1", true: "#93c5fd" }}
                  thumbColor={item.is_active ? "#2563eb" : "#f8fafc"}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 56,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 24,
  },
  backButtonText: {
    color: "#0f766e",
    fontSize: 15,
    fontWeight: "700",
  },
  eyebrow: {
    color: "#0f766e",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: {
    color: "#0f172a",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 6,
  },
  subtitle: {
    color: "#64748b",
    fontSize: 15,
    marginTop: 6,
    marginBottom: 16,
  },
  searchInput: { backgroundColor: "#ffffff", borderColor: "#cbd5e1", borderRadius: 10, borderWidth: 1, marginTop: 8, paddingHorizontal: 12, paddingVertical: 10 },
  filters: { flexDirection: "row", gap: 8, marginTop: 12 },
  filterButton: { borderColor: "#cbd5e1", borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 7 },
  filterActive: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  filterText: { color: "#475569", fontSize: 13, fontWeight: "700" },
  filterTextActive: { color: "#ffffff" },
  loading: {
    marginTop: 40,
  },
  list: {
    gap: 12,
    paddingVertical: 24,
  },
  card: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: { alignItems: "flex-start", flexDirection: "row", justifyContent: "space-between" },
  identity: { flex: 1, paddingRight: 8 },
  statusBadge: { borderRadius: 999, fontSize: 11, fontWeight: "800", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 },
  statusActive: { backgroundColor: "#dcfce7", color: "#166534" },
  statusInactive: { backgroundColor: "#fee2e2", color: "#991b1b" },
  name: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "700",
  },
  email: {
    color: "#0f766e",
    fontSize: 14,
    marginTop: 6,
  },
  roleLabel: { color: "#64748b", fontSize: 12, fontWeight: "700", marginTop: 14 },
  roleChoices: { flexDirection: "row", gap: 8, marginTop: 6 },
  roleButton: { alignItems: "center", borderColor: "#cbd5e1", borderRadius: 8, borderWidth: 1, flex: 1, paddingVertical: 9 },
  roleActive: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  roleButtonText: { color: "#334155", fontSize: 13, fontWeight: "800" },
  roleTextActive: { color: "#ffffff" },
  statusRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  statusText: { color: "#334155", fontSize: 13, fontWeight: "700" },
  emptyText: { color: "#64748b", paddingVertical: 24, textAlign: "center" },
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
    marginTop: 24,
  },
});
