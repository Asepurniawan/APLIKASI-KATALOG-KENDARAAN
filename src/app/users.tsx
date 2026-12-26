import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { supabase } from "@/lib/supabase";

interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: "admin" | "user";
}

const fetchUsers = async (): Promise<User[]> => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,name,email,role")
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
  };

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

      {isLoading ? (
        <ActivityIndicator color="#0f766e" size="large" style={styles.loading} />
      ) : errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(user) => user.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.email}>{item.email}</Text>
              <Text style={styles.email}>Role: {item.role}</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <Pressable onPress={() => setRole(item, "user")} style={styles.backButton}>
                  <Text style={styles.backButtonText}>User</Text>
                </Pressable>
                <Pressable onPress={() => setRole(item, "admin")} style={styles.backButton}>
                  <Text style={styles.backButtonText}>Admin</Text>
                </Pressable>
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
  },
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
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
    marginTop: 24,
  },
});
