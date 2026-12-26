import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

type AdminTab = "overview" | "vehicles" | "users" | "orders" | "reports";

interface VehicleRow {
  id: string;
  name: string;
  brand: string;
  vehicle_type: "Motor" | "Mobil";
  price: number;
  description: string;
  image_url: string | null;
}

interface ProfileRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  is_active: boolean;
}

interface OrderRow {
  id: string;
  user_id: string;
  vehicle_id: string;
  delivery_address: string;
  status: "pending" | "processing" | "completed" | "cancelled";
  created_at: string;
}

interface AdminStats {
  vehicles: number;
  users: number;
  orders: number;
  pending: number;
  processing: number;
  completed: number;
  cancelled: number;
}

const formatRupiah = (value: number) =>
  `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

export default function AdminScreen() {
  const router = useRouter();
  const { role } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [isLoading, setIsLoading] = useState(true);
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    vehicles: 0,
    users: 0,
    orders: 0,
    pending: 0,
    processing: 0,
    completed: 0,
    cancelled: 0,
  });
  const [vehicleForm, setVehicleForm] = useState({
    id: "",
    name: "",
    brand: "",
    vehicle_type: "Motor" as "Motor" | "Mobil",
    price: "",
    description: "",
    image_url: "",
  });

  const loadData = useCallback(async () => {
    setIsLoading(true);
    const [
      vehicleResult,
      profileResult,
      orderResult,
      vehicleCountResult,
      profileCountResult,
      orderCountResult,
      pendingCountResult,
      processingCountResult,
      completedCountResult,
      cancelledCountResult,
    ] = await Promise.all([
      supabase
        .from("vehicles")
        .select("id,name,brand,vehicle_type,price,description,image_url")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("profiles")
        .select("id,name,email,role,is_active")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("delivery_orders")
        .select("id,user_id,vehicle_id,delivery_address,status,created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("vehicles").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("delivery_orders").select("id", { count: "exact", head: true }),
      supabase.from("delivery_orders").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("delivery_orders").select("id", { count: "exact", head: true }).eq("status", "processing"),
      supabase.from("delivery_orders").select("id", { count: "exact", head: true }).eq("status", "completed"),
      supabase.from("delivery_orders").select("id", { count: "exact", head: true }).eq("status", "cancelled"),
    ]);

    setStats({
      vehicles: vehicleCountResult.count ?? 0,
      users: profileCountResult.count ?? 0,
      orders: orderCountResult.count ?? 0,
      pending: pendingCountResult.count ?? 0,
      processing: processingCountResult.count ?? 0,
      completed: completedCountResult.count ?? 0,
      cancelled: cancelledCountResult.count ?? 0,
    });

    if (vehicleResult.error) {
      Alert.alert("Gagal memuat kendaraan", vehicleResult.error.message);
    } else {
      setVehicles((vehicleResult.data || []) as VehicleRow[]);
    }
    if (profileResult.error) {
      Alert.alert("Gagal memuat pengguna", profileResult.error.message);
    } else {
      setProfiles((profileResult.data || []) as ProfileRow[]);
    }
    if (orderResult.error) {
      Alert.alert("Gagal memuat pesanan", orderResult.error.message);
    } else {
      setOrders((orderResult.data || []) as OrderRow[]);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (role !== "admin") return;
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData, role]);

  const resetVehicleForm = () =>
    setVehicleForm({
      id: "",
      name: "",
      brand: "",
      vehicle_type: "Motor",
      price: "",
      description: "",
      image_url: "",
    });

  const saveVehicle = async () => {
    const price = Number(vehicleForm.price);
    if (!vehicleForm.name.trim() || !vehicleForm.brand.trim() || !Number.isFinite(price) || price < 0) {
      Alert.alert("Data belum lengkap", "Nama, brand, dan harga wajib diisi.");
      return;
    }

    const payload = {
      name: vehicleForm.name.trim(),
      brand: vehicleForm.brand.trim(),
      vehicle_type: vehicleForm.vehicle_type,
      price,
      description: vehicleForm.description.trim(),
      image_url: vehicleForm.image_url.trim() || null,
    };

    const result = vehicleForm.id
      ? await supabase.from("vehicles").update(payload).eq("id", vehicleForm.id)
      : await supabase.from("vehicles").insert(payload);

    if (result.error) {
      Alert.alert("Gagal menyimpan kendaraan", result.error.message);
      return;
    }
    resetVehicleForm();
    await loadData();
  };

  const editVehicle = (vehicle: VehicleRow) => {
    setVehicleForm({
      id: vehicle.id,
      name: vehicle.name,
      brand: vehicle.brand,
      vehicle_type: vehicle.vehicle_type,
      price: String(vehicle.price),
      description: vehicle.description,
      image_url: vehicle.image_url || "",
    });
  };

  const deleteVehicle = (vehicle: VehicleRow) => {
    Alert.alert("Hapus kendaraan?", vehicle.name, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          const result = await supabase
            .from("vehicles")
            .delete()
            .eq("id", vehicle.id);
          if (result.error) Alert.alert("Gagal menghapus", result.error.message);
          else await loadData();
        },
      },
    ]);
  };

  const setUserRole = async (profile: ProfileRow, nextRole: "admin" | "user") => {
    const result = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", profile.id);
    if (result.error) Alert.alert("Gagal mengubah role", result.error.message);
    else await loadData();
  };

  const updateOrderStatus = async (
    order: OrderRow,
    status: OrderRow["status"],
  ) => {
    const result = await supabase
      .from("delivery_orders")
      .update({ status })
      .eq("id", order.id);
    if (result.error) Alert.alert("Gagal mengubah pesanan", result.error.message);
    else await loadData();
  };

  const statusOptions: OrderRow["status"][] = [
    "pending",
    "processing",
    "completed",
    "cancelled",
  ];

  const tabs: { key: AdminTab; label: string }[] = [
    { key: "overview", label: "Ringkasan" },
    { key: "vehicles", label: "Kendaraan" },
    { key: "users", label: "Pengguna" },
    { key: "orders", label: "Pesanan" },
    { key: "reports", label: "Laporan" },
  ];

  if (role !== "admin") {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Akses khusus administrator.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.replace("/")}>
          <Text style={styles.back}>‹ Katalog</Text>
        </Pressable>
        <Text style={styles.title}>Panel Admin</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
      >
        {tabs.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setTab(item.key)}
            style={[styles.tab, tab === item.key && styles.activeTab]}
          >
            <Text style={[styles.tabText, tab === item.key && styles.activeTabText]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {isLoading ? (
        <ActivityIndicator color="#2563eb" size="large" style={{ marginTop: 40 }} />
      ) : tab === "overview" ? (
        <ScrollView contentContainerStyle={styles.overview}>
          <Text style={styles.sectionTitle}>Ringkasan aplikasi</Text>
          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.vehicles.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Kendaraan</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.users.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Pengguna</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.orders.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Pesanan</Text>
            </View>
            <View style={[styles.statCard, styles.statCardAccent]}>
              <Text style={[styles.statNumber, styles.statNumberAccent]}>
                {stats.completed.toLocaleString("id-ID")}
              </Text>
              <Text style={[styles.statLabel, styles.statLabelAccent]}>Selesai</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Status pesanan</Text>
          <View style={styles.statusSummary}>
            {([
              ["Menunggu", stats.pending],
              ["Diproses", stats.processing],
              ["Selesai", stats.completed],
              ["Dibatalkan", stats.cancelled],
            ] as const).map(([label, value]) => (
              <View key={label} style={styles.statusSummaryRow}>
                <Text style={styles.statusSummaryLabel}>{label}</Text>
                <Text style={styles.statusSummaryValue}>{value}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Aksi cepat</Text>
          <View style={styles.quickActions}>
            <Pressable style={styles.quickAction} onPress={() => setTab("vehicles")}>
              <Text style={styles.quickActionText}>Kelola kendaraan</Text>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => setTab("orders")}>
              <Text style={styles.quickActionText}>Lihat pesanan</Text>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => setTab("users")}>
              <Text style={styles.quickActionText}>Kelola pengguna</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Pesanan terbaru</Text>
          {orders.slice(0, 5).map((order) => (
            <View key={order.id} style={styles.recentOrder}>
              <View style={styles.recentOrderText}>
                <Text style={styles.recentOrderAddress} numberOfLines={1}>
                  {order.delivery_address}
                </Text>
                <Text style={styles.recentOrderDate}>
                  {new Date(order.created_at).toLocaleDateString("id-ID")}
                </Text>
              </View>
              <Text style={styles.recentOrderStatus}>{order.status}</Text>
            </View>
          ))}
          {!orders.length ? (
            <Text style={styles.mutedText}>Belum ada pesanan.</Text>
          ) : null}
        </ScrollView>
      ) : tab === "vehicles" ? (
        <FlatList
          data={vehicles}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.form}>
              <Text style={styles.sectionTitle}>
                {vehicleForm.id ? "Edit kendaraan" : "Tambah kendaraan"}
              </Text>
              <TextInput style={styles.input} value={vehicleForm.name} onChangeText={(name) => setVehicleForm((v) => ({ ...v, name }))} placeholder="Nama" />
              <TextInput style={styles.input} value={vehicleForm.brand} onChangeText={(brand) => setVehicleForm((v) => ({ ...v, brand }))} placeholder="Brand" />
              <View style={styles.inlineButtons}>
                {(["Motor", "Mobil"] as const).map((type) => (
                  <Pressable key={type} onPress={() => setVehicleForm((v) => ({ ...v, vehicle_type: type }))} style={[styles.choice, vehicleForm.vehicle_type === type && styles.choiceActive]}>
                    <Text style={vehicleForm.vehicle_type === type ? styles.choiceTextActive : styles.choiceText}>{type}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={styles.input} value={vehicleForm.price} onChangeText={(price) => setVehicleForm((v) => ({ ...v, price }))} placeholder="Harga" keyboardType="numeric" />
              <TextInput style={[styles.input, styles.multiline]} value={vehicleForm.description} onChangeText={(description) => setVehicleForm((v) => ({ ...v, description }))} placeholder="Deskripsi" multiline />
              <TextInput style={styles.input} value={vehicleForm.image_url} onChangeText={(image_url) => setVehicleForm((v) => ({ ...v, image_url }))} placeholder="URL gambar" />
              <Pressable style={styles.primaryButton} onPress={saveVehicle}>
                <Text style={styles.primaryButtonText}>{vehicleForm.id ? "Simpan perubahan" : "Tambah kendaraan"}</Text>
              </Pressable>
              {vehicleForm.id ? (
                <Pressable style={styles.secondaryButton} onPress={resetVehicleForm}>
                  <Text style={styles.secondaryButtonText}>Batal edit</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text>{item.brand} • {item.vehicle_type}</Text>
              <Text style={styles.amount}>{formatRupiah(item.price)}</Text>
              <View style={styles.inlineButtons}>
                <Pressable style={styles.smallButton} onPress={() => editVehicle(item)}><Text style={styles.smallButtonText}>Edit</Text></Pressable>
                <Pressable style={[styles.smallButton, styles.dangerButton]} onPress={() => deleteVehicle(item)}><Text style={styles.dangerText}>Hapus</Text></Pressable>
              </View>
            </View>
          )}
        />
      ) : tab === "users" ? (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text>{item.email}</Text>
              <Text style={styles.roleText}>Role: {item.role}</Text>
              <View style={styles.inlineButtons}>
                <Pressable style={[styles.smallButton, item.role === "user" && styles.choiceActive]} onPress={() => setUserRole(item, "user")}><Text style={styles.smallButtonText}>User</Text></Pressable>
                <Pressable style={[styles.smallButton, item.role === "admin" && styles.choiceActive]} onPress={() => setUserRole(item, "admin")}><Text style={styles.smallButtonText}>Admin</Text></Pressable>
              </View>
            </View>
          )}
        />
      ) : tab === "orders" ? (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.delivery_address}</Text>
              <Text>Status: {item.status}</Text>
              <View style={styles.statusGrid}>
                {statusOptions.map((status) => (
                  <Pressable key={status} style={[styles.statusButton, item.status === status && styles.statusActive]} onPress={() => updateOrderStatus(item, status)}>
                    <Text style={styles.statusText}>{status}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.report}>
          <Text style={styles.sectionTitle}>Ringkasan</Text>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.vehicles}</Text><Text>Total kendaraan</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.users}</Text><Text>Total pengguna</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.orders}</Text><Text>Total pesanan</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.completed}</Text><Text>Pesanan selesai</Text></View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f6f4ef", paddingTop: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { color: "#b91c1c", fontWeight: "700" },
  header: { paddingHorizontal: 16 },
  back: { color: "#2563eb", fontWeight: "800" },
  title: { color: "#0f172a", fontSize: 28, fontWeight: "800", marginTop: 8, marginBottom: 12 },
  tabsScroll: { flexGrow: 0, height: 52 },
  tabs: {
    alignItems: "center",
    gap: 8,
    height: 52,
    paddingHorizontal: 16,
  },
  tab: {
    alignItems: "center",
    alignSelf: "center",
    borderColor: "#cbd5e1",
    borderRadius: 999,
    borderWidth: 1,
    height: 38,
    justifyContent: "center",
    minWidth: 96,
    paddingHorizontal: 14,
  },
  activeTab: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  tabText: { color: "#334155", fontWeight: "700", textAlign: "center" },
  activeTabText: { color: "#fff" },
  form: { backgroundColor: "#fff", borderRadius: 14, margin: 16, padding: 14 },
  sectionTitle: { color: "#0f172a", fontSize: 18, fontWeight: "800", marginBottom: 10 },
  input: { borderColor: "#cbd5e1", borderRadius: 8, borderWidth: 1, marginBottom: 8, paddingHorizontal: 10, paddingVertical: 9 },
  multiline: { minHeight: 72, textAlignVertical: "top" },
  inlineButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 },
  choice: { borderColor: "#cbd5e1", borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  choiceActive: { backgroundColor: "#dbeafe", borderColor: "#2563eb" },
  choiceText: { color: "#334155" },
  choiceTextActive: { color: "#1d4ed8", fontWeight: "800" },
  primaryButton: { alignItems: "center", backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 11 },
  primaryButtonText: { color: "#fff", fontWeight: "800" },
  secondaryButton: { alignItems: "center", borderColor: "#cbd5e1", borderRadius: 8, borderWidth: 1, marginTop: 8, paddingVertical: 10 },
  secondaryButtonText: { color: "#334155", fontWeight: "700" },
  card: { backgroundColor: "#fff", borderColor: "#e2e8f0", borderRadius: 12, borderWidth: 1, marginHorizontal: 16, marginBottom: 10, padding: 14 },
  cardTitle: { color: "#0f172a", fontSize: 16, fontWeight: "800", marginBottom: 3 },
  amount: { color: "#0f766e", fontWeight: "800", marginTop: 4 },
  roleText: { fontWeight: "700", marginTop: 5 },
  smallButton: { borderColor: "#93c5fd", borderRadius: 7, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  smallButtonText: { color: "#1d4ed8", fontWeight: "700" },
  dangerButton: { borderColor: "#fecaca" },
  dangerText: { color: "#b91c1c", fontWeight: "700" },
  statusGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  statusButton: { borderColor: "#cbd5e1", borderRadius: 7, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6 },
  statusActive: { backgroundColor: "#dcfce7", borderColor: "#16a34a" },
  statusText: { fontSize: 12 },
  report: { padding: 16 },
  reportCard: { backgroundColor: "#fff", borderRadius: 12, marginBottom: 10, padding: 16 },
  reportNumber: { color: "#2563eb", fontSize: 28, fontWeight: "800" },
  overview: { padding: 16, paddingBottom: 32 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  statCard: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderWidth: 1,
    flexBasis: "48%",
    flexGrow: 1,
    padding: 14,
  },
  statCardAccent: { backgroundColor: "#111827", borderColor: "#111827" },
  statNumber: { color: "#2563eb", fontSize: 26, fontWeight: "800" },
  statNumberAccent: { color: "#ffffff" },
  statLabel: { color: "#64748b", fontSize: 12, marginTop: 3 },
  statLabelAccent: { color: "#cbd5e1" },
  statusSummary: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 18,
    paddingHorizontal: 14,
  },
  statusSummaryRow: {
    alignItems: "center",
    borderBottomColor: "#e2e8f0",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  statusSummaryLabel: { color: "#475569", fontSize: 13 },
  statusSummaryValue: { color: "#0f172a", fontSize: 14, fontWeight: "800" },
  quickActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  quickAction: {
    backgroundColor: "#dbeafe",
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quickActionText: { color: "#1d4ed8", fontSize: 12, fontWeight: "800" },
  recentOrder: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: 8,
    padding: 12,
  },
  recentOrderText: { flex: 1, marginRight: 8 },
  recentOrderAddress: { color: "#0f172a", fontSize: 13, fontWeight: "700" },
  recentOrderDate: { color: "#64748b", fontSize: 11, marginTop: 3 },
  recentOrderStatus: {
    backgroundColor: "#f1f5f9",
    borderRadius: 999,
    color: "#334155",
    fontSize: 11,
    fontWeight: "800",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  mutedText: { color: "#64748b", fontSize: 13 },
});
