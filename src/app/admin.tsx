import { useCallback, useEffect, useState, useMemo } from "react";
import {
  Alert,
  AppState,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";
import { useLocalSearchParams, useRouter } from "expo-router";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

type AdminTab =
  | "overview"
  | "showrooms"
  | "vehicles"
  | "users"
  | "orders"
  | "reports";

interface VehicleRow {
  id: string;
  name: string;
  brand: string;
  vehicle_type: "Motor" | "Mobil";
  price: number;
  description: string;
  image_url: string | null;
  showroom_id: string | null;
  listing_status: "pending" | "approved" | "rejected" | "hidden" | "sold";
}

interface ProfileRow {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  is_active: boolean;
  created_at: string;
  showroom_name: string | null;
  showroom_status: "pending" | "approved" | "rejected" | "suspended" | "none" | "unknown";
}

interface ShowroomRow {
  id: string;
  owner_id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  description: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  review_note: string | null;
  created_at: string;
}

interface OrderRow {
  id: string;
  user_id: string;
  vehicle_id: string;
  delivery_address: string;
  status: "pending" | "processing" | "completed" | "cancelled";
  created_at: string;
  payment_method: "bank_transfer" | "qris" | "cod";
  payment_status: "pending" | "simulated_paid";
  purchase_price: number;
  showroom_id: string | null;
}

interface AdminStats {
  vehicles: number;
  users: number;
  showrooms: number;
  pendingShowrooms: number;
  orders: number;
  pending: number;
  processing: number;
  completed: number;
  cancelled: number;
}

const formatRupiah = (value: number) =>
  `Rp ${Number(value || 0).toLocaleString("id-ID")}`;

const isAdminTab = (value: string | undefined): value is AdminTab =>
  value === "overview" ||
  value === "showrooms" ||
  value === "vehicles" ||
  value === "users" ||
  value === "orders" ||
  value === "reports";

export default function AdminScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: string }>();
  const { role, user } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [isLoading, setIsLoading] = useState(true);
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [showrooms, setShowrooms] = useState<ShowroomRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [syncMessage, setSyncMessage] = useState("");
  const [loadWarning, setLoadWarning] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [isSavingVehicle, setIsSavingVehicle] = useState(false);
  const [vehicleSaveMessage, setVehicleSaveMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [stats, setStats] = useState<AdminStats>({
    vehicles: 0,
    users: 0,
    showrooms: 0,
    pendingShowrooms: 0,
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

  useEffect(() => {
    const timer = setTimeout(() => {
      if (isAdminTab(requestedTab)) setTab(requestedTab);
    }, 0);
    return () => clearTimeout(timer);
  }, [requestedTab]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadWarning("");
    try {
      const [
        vehicleResult,
        profileResult,
        showroomResult,
        orderResult,
        vehicleCountResult,
        profileCountResult,
        showroomCountResult,
        pendingShowroomCountResult,
        orderCountResult,
        pendingCountResult,
        processingCountResult,
        completedCountResult,
        cancelledCountResult,
      ] = await Promise.all([
        supabase
          .from("vehicles")
          .select(
            "id,name,brand,vehicle_type,price,description,image_url,showroom_id,listing_status",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("profiles")
          .select("id,name,email,role,is_active,created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("showrooms")
          .select(
            "id,owner_id,name,phone,address,city,description,status,review_note,created_at",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("delivery_orders")
          .select(
            "id,user_id,vehicle_id,showroom_id,delivery_address,status,created_at,payment_method,payment_status,purchase_price",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("vehicles").select("id", { count: "planned", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("showrooms").select("id", { count: "exact", head: true }),
        supabase
          .from("showrooms")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase
          .from("delivery_orders")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("delivery_orders")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase
          .from("delivery_orders")
          .select("id", { count: "exact", head: true })
          .eq("status", "processing"),
        supabase
          .from("delivery_orders")
          .select("id", { count: "exact", head: true })
          .eq("status", "completed"),
        supabase
          .from("delivery_orders")
          .select("id", { count: "exact", head: true })
          .eq("status", "cancelled"),
      ]);

      const profileIds = (profileResult.data ?? []).map((profile) => profile.id);
      const profileShowroomResult = profileIds.length
        ? await supabase
            .from("showrooms")
            .select("owner_id,name,status")
            .in("owner_id", profileIds)
        : { data: [], error: null };
      const showroomByOwner = new Map<
        string,
        { name: string; status: ShowroomRow["status"] }
      >();
      if (!profileShowroomResult.error) {
        for (const showroom of profileShowroomResult.data ?? []) {
          showroomByOwner.set(showroom.owner_id, {
            name: showroom.name,
            status: showroom.status,
          });
        }
      }
      const profileRows = (profileResult.data ?? []).map((profile) => {
        const showroom = showroomByOwner.get(profile.id);
        return {
          ...profile,
          showroom_name: showroom?.name ?? null,
          showroom_status: profileShowroomResult.error
            ? "unknown"
            : showroom?.status ?? "none",
        };
      });

      const failedDataResult = [
        vehicleResult,
        profileResult,
        showroomResult,
        orderResult,
      ].find((result) => result.error);
      const failedCountResult = [
        vehicleCountResult,
        profileCountResult,
        showroomCountResult,
        pendingShowroomCountResult,
        orderCountResult,
        pendingCountResult,
        processingCountResult,
        completedCountResult,
        cancelledCountResult,
      ].find((result) => result.error);
      setVehicles((vehicleResult.data ?? []) as VehicleRow[]);
      setProfiles(profileRows as ProfileRow[]);
      setShowrooms((showroomResult.data ?? []) as ShowroomRow[]);
      setOrders((orderResult.data ?? []) as OrderRow[]);
      if (failedDataResult?.error) {
        throw new Error(failedDataResult.error.message);
      }

      setStats({
        vehicles: vehicleCountResult.count ?? vehicleResult.data?.length ?? 0,
        users: profileCountResult.count ?? profileResult.data?.length ?? 0,
        showrooms: showroomCountResult.count ?? showroomResult.data?.length ?? 0,
        pendingShowrooms:
          pendingShowroomCountResult.count ??
          showroomResult.data?.filter((showroom) => showroom.status === "pending")
            .length ??
          0,
        orders: orderCountResult.count ?? orderResult.data?.length ?? 0,
        pending:
          pendingCountResult.count ??
          orderResult.data?.filter((order) => order.status === "pending").length ??
          0,
        processing:
          processingCountResult.count ??
          orderResult.data?.filter((order) => order.status === "processing").length ??
          0,
        completed:
          completedCountResult.count ??
          orderResult.data?.filter((order) => order.status === "completed").length ??
          0,
        cancelled:
          cancelledCountResult.count ??
          orderResult.data?.filter((order) => order.status === "cancelled").length ??
          0,
      });
      const loadWarnings = [
        failedCountResult?.error
          ? `Sebagian angka ringkasan tidak tersedia: ${failedCountResult.error.message}`
          : "",
        profileShowroomResult.error
          ? `Status showroom akun belum dapat disinkronkan: ${profileShowroomResult.error.message}`
          : "",
      ].filter(Boolean);
      setLoadWarning(loadWarnings.join(" "));
    } catch (error) {
      Alert.alert(
        "Gagal memuat panel admin",
        error instanceof Error ? error.message : "Silakan coba lagi.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadProfiles = useCallback(async () => {
    try {
      const [profileResult, profileCountResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id,name,email,role,is_active,created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
      ]);
      if (profileResult.error) throw profileResult.error;

      const profileRows = profileResult.data ?? [];
      const profileIds = profileRows.map((profile) => profile.id);
      const showroomResult = profileIds.length
        ? await supabase
            .from("showrooms")
            .select("owner_id,name,status")
            .in("owner_id", profileIds)
        : { data: [], error: null };
      const showroomByOwner = new Map<
        string,
        { name: string; status: ShowroomRow["status"] }
      >();
      if (!showroomResult.error) {
        for (const showroom of showroomResult.data ?? []) {
          showroomByOwner.set(showroom.owner_id, {
            name: showroom.name,
            status: showroom.status,
          });
        }
      }

      setProfiles(
        profileRows.map((profile) => {
          const showroom = showroomByOwner.get(profile.id);
          return {
            ...profile,
            showroom_name: showroom?.name ?? null,
            showroom_status: showroomResult.error
              ? "unknown"
              : showroom?.status ?? "none",
          };
        }) as ProfileRow[],
      );
      setStats((current) => ({
        ...current,
        users: profileCountResult.count ?? profileRows.length,
      }));
      if (showroomResult.error) {
        setLoadWarning(
          `Status showroom akun belum dapat disinkronkan: ${showroomResult.error.message}`,
        );
      }
      if (profileCountResult.error) {
        setLoadWarning(
          `Daftar akun berhasil disinkronkan, tetapi jumlah total tidak tersedia: ${profileCountResult.error.message}`,
        );
      }
    } catch (error) {
      setLoadWarning(
        `Gagal menyinkronkan daftar akun: ${error instanceof Error ? error.message : "Silakan tekan Perbarui."}`,
      );
    }
  }, []);

  useEffect(() => {
    if (role !== "admin") return;
    let dataRefreshTimer: ReturnType<typeof setTimeout> | undefined;
    let profileRefreshTimer: ReturnType<typeof setTimeout> | undefined;
    let hasSubscribed = false;
    const scheduleDataRefresh = () => {
      if (dataRefreshTimer) clearTimeout(dataRefreshTimer);
      dataRefreshTimer = setTimeout(() => void loadData(), 350);
    };
    const scheduleProfileRefresh = () => {
      if (profileRefreshTimer) clearTimeout(profileRefreshTimer);
      profileRefreshTimer = setTimeout(() => void loadProfiles(), 350);
    };
    const initialLoad = setTimeout(() => {
      void loadData();
    }, 0);
    const channel = supabase
      .channel("admin-marketplace-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        scheduleProfileRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "showrooms" },
        scheduleDataRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vehicles" },
        scheduleDataRefresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_orders" },
        scheduleDataRefresh,
      )
      .subscribe((status) => {
        setSyncMessage(
          status === "SUBSCRIBED"
            ? "Sinkronisasi langsung aktif"
            : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
              ? "Sinkronisasi langsung terputus. Gunakan tombol Perbarui."
              : "Menghubungkan sinkronisasi...",
        );
        if (status === "SUBSCRIBED") {
          if (hasSubscribed) {
            scheduleDataRefresh();
          }
          hasSubscribed = true;
        }
      });
    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") scheduleDataRefresh();
      },
    );
    return () => {
      clearTimeout(initialLoad);
      if (dataRefreshTimer) clearTimeout(dataRefreshTimer);
      if (profileRefreshTimer) clearTimeout(profileRefreshTimer);
      appStateSubscription.remove();
      void supabase.removeChannel(channel);
    };
  }, [loadData, loadProfiles, role]);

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
      setVehicleSaveMessage({
        kind: "error",
        text: "Nama, brand, dan harga wajib diisi dengan benar.",
      });
      return;
    }

    setIsSavingVehicle(true);
    setVehicleSaveMessage(null);
    const payload = {
      name: vehicleForm.name.trim(),
      brand: vehicleForm.brand.trim(),
      vehicle_type: vehicleForm.vehicle_type,
      price,
      description: vehicleForm.description.trim(),
      image_url: vehicleForm.image_url.trim() || null,
    };

    try {
      const result = vehicleForm.id
        ? await supabase
            .from("vehicles")
            .update(payload)
            .eq("id", vehicleForm.id)
            .select(
              "id,name,brand,vehicle_type,price,description,image_url,showroom_id,listing_status",
            )
            .single()
        : await supabase
            .from("vehicles")
            .insert(payload)
            .select(
              "id,name,brand,vehicle_type,price,description,image_url,showroom_id,listing_status",
            )
            .single();

      if (result.error) {
        setVehicleSaveMessage({
          kind: "error",
          text: `Gagal menyimpan kendaraan: ${result.error.message}`,
        });
        return;
      }

      const savedVehicle = result.data as VehicleRow;
      if (vehicleForm.id) {
        setVehicles((current) =>
          current.map((vehicle) =>
            vehicle.id === savedVehicle.id ? savedVehicle : vehicle,
          ),
        );
      } else {
        setVehicles((current) => [savedVehicle, ...current].slice(0, 100));
        setStats((current) => ({
          ...current,
          vehicles: current.vehicles + 1,
        }));
      }
      resetVehicleForm();
      setVehicleSaveMessage({
        kind: "success",
        text: vehicleForm.id
          ? "Perubahan kendaraan berhasil disimpan."
          : "Kendaraan berhasil ditambahkan.",
      });
    } catch (error) {
      setVehicleSaveMessage({
        kind: "error",
        text: `Gagal menyimpan kendaraan: ${
          error instanceof Error ? error.message : "Terjadi kesalahan jaringan."
        }`,
      });
    } finally {
      setIsSavingVehicle(false);
    }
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
    if (profile.id === user?.id && nextRole !== "admin") {
      Alert.alert(
        "Perubahan tidak diizinkan",
        "Anda tidak dapat menghapus akses administrator dari akun sendiri.",
      );
      return;
    }
    const result = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", profile.id);
    if (result.error) Alert.alert("Gagal mengubah role", result.error.message);
    else await loadData();
  };

  const setUserActive = async (profile: ProfileRow, isActive: boolean) => {
    if (profile.id === user?.id && !isActive) {
      Alert.alert(
        "Perubahan tidak diizinkan",
        "Anda tidak dapat menonaktifkan akun sendiri.",
      );
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: isActive })
      .eq("id", profile.id);
    if (error) {
      Alert.alert("Gagal mengubah status akun", error.message);
      return;
    }
    await loadData();
  };

  const setShowroomStatus = async (
    showroom: ShowroomRow,
    status: ShowroomRow["status"],
  ) => {
    if (status === "rejected" && !reviewNotes[showroom.id]?.trim()) {
      Alert.alert(
        "Alasan penolakan diperlukan",
        "Tambahkan catatan agar pemohon tahu data yang perlu diperbaiki.",
      );
      return;
    }
    const { error } = await supabase
      .from("showrooms")
      .update({
        status,
        review_note: reviewNotes[showroom.id]?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", showroom.id);
    if (error) {
      Alert.alert("Gagal memperbarui showroom", error.message);
      return;
    }
    setReviewNotes((current) => {
      const next = { ...current };
      delete next[showroom.id];
      return next;
    });
    await loadData();
  };

  const setListingStatus = async (
    vehicle: VehicleRow,
    listingStatus: VehicleRow["listing_status"],
  ) => {
    const { error } = await supabase.rpc("moderate_vehicle_listing", {
      p_vehicle_id: vehicle.id,
      p_listing_status: listingStatus,
    });
    if (error) {
      Alert.alert("Gagal memperbarui listing", error.message);
      return;
    }
    await loadData();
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
    { key: "showrooms", label: "Showroom" },
    { key: "vehicles", label: "Listing" },
    { key: "users", label: "Pengguna" },
    { key: "orders", label: "Pesanan" },
    { key: "reports", label: "Laporan" },
  ];
  const normalizedUserSearch = userSearch.trim().toLowerCase();
  const filteredProfiles = profiles.filter(
    (profile) =>
      !normalizedUserSearch ||
      profile.name.toLowerCase().includes(normalizedUserSearch) ||
      profile.email.toLowerCase().includes(normalizedUserSearch) ||
      profile.showroom_name?.toLowerCase().includes(normalizedUserSearch),
  );

  const accountTypeLabel = (profile: ProfileRow) => {
    if (profile.role === "admin") return "Administrator";
    if (profile.showroom_status === "approved") {
      return `Penjual showroom${profile.showroom_name ? ` · ${profile.showroom_name}` : ""}`;
    }
    if (profile.showroom_status === "pending") return "Pengajuan showroom menunggu";
    if (profile.showroom_status === "rejected") return "Pengajuan showroom ditolak";
    if (profile.showroom_status === "suspended") return "Showroom dinonaktifkan";
    if (profile.showroom_status === "unknown") return "Status showroom belum tersinkron";
    return "Pengguna biasa";
  };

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
        <View style={styles.headerTitleRow}>
          <Text style={styles.title}>Pusat kendali</Text>
          <Pressable
            accessibilityRole="button"
            disabled={isLoading}
            onPress={() => void loadData()}
            style={styles.refreshButton}
          >
            <Text style={styles.refreshButtonText}>
              {isLoading ? "Memuat..." : "Perbarui"}
            </Text>
          </Pressable>
        </View>
        <Text style={styles.syncMessage}>
          {syncMessage || "Memuat status sinkronisasi..."}
        </Text>
        {loadWarning ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {loadWarning}
          </Text>
        ) : null}
      </View>
      <View style={styles.tabsWrap}>
        <View style={styles.tabs}>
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
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingContent}>
          <BrandActivityIndicator color="#2563eb" size="large" />
        </View>
      ) : tab === "overview" ? (
        <ScrollView contentContainerStyle={styles.overview}>
          <Text style={styles.sectionTitle}>Ringkasan marketplace</Text>
          <View style={styles.statGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.vehicles.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Listing kendaraan</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.users.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Akun terdaftar</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setTab("showrooms")}
              style={styles.statCard}
            >
              <Text style={styles.statNumber}>
                {stats.pendingShowrooms.toLocaleString("id-ID")}
              </Text>
              <Text style={styles.statLabel}>Pengajuan showroom baru</Text>
            </Pressable>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {stats.showrooms.toLocaleString("id-ID")}
              </Text>
              <Text style={styles.statLabel}>Total showroom</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.orders.toLocaleString("id-ID")}</Text>
              <Text style={styles.statLabel}>Pesanan simulasi</Text>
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
            <Pressable style={styles.quickAction} onPress={() => setTab("showrooms")}>
              <Text style={styles.quickActionText}>Tinjau showroom</Text>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => setTab("vehicles")}>
              <Text style={styles.quickActionText}>Moderasi listing</Text>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => setTab("orders")}>
              <Text style={styles.quickActionText}>Lihat pesanan</Text>
            </Pressable>
            <Pressable style={styles.quickAction} onPress={() => setTab("users")}>
              <Text style={styles.quickActionText}>Kelola pengguna</Text>
            </Pressable>
            <Pressable
              style={styles.quickAction}
              onPress={() => router.push("/admin-announcements")}
            >
              <Text style={styles.quickActionText}>Kirim informasi</Text>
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
      ) : tab === "showrooms" ? (
        <FlatList
          contentContainerStyle={styles.list}
          data={showrooms}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <Text style={styles.mutedText}>Belum ada pengajuan showroom.</Text>
          }
          renderItem={({ item }) => {
            const owner = profiles.find(
              (profile) => profile.id === item.owner_id,
            );
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.identity}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.mutedText}>
                      {owner?.name ?? "Pemilik"} · {owner?.email ?? item.owner_id}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.statusBadge,
                      item.status === "approved" && styles.statusApproved,
                      item.status === "rejected" && styles.statusRejected,
                      item.status === "suspended" && styles.statusSuspended,
                    ]}
                  >
                    {item.status}
                  </Text>
                </View>
                <Text style={styles.detailText}>
                  {item.city} · {item.address}
                </Text>
                <Text style={styles.detailText}>WhatsApp: {item.phone}</Text>
                <Text style={styles.detailText}>{item.description}</Text>
                {item.review_note ? (
                  <Text style={styles.reviewNote}>
                    Catatan sebelumnya: {item.review_note}
                  </Text>
                ) : null}
                <TextInput
                  onChangeText={(value) =>
                    setReviewNotes((current) => ({
                      ...current,
                      [item.id]: value,
                    }))
                  }
                  placeholder="Catatan admin (wajib jika menolak)"
                  placeholderTextColor="#64748b"
                  style={styles.reviewInput}
                  value={reviewNotes[item.id] ?? ""}
                />
                <View style={styles.inlineButtons}>
                  {item.status !== "approved" ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void setShowroomStatus(item, "approved")}
                      style={styles.approveButton}
                    >
                      <Text style={styles.approveText}>Setujui</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void setShowroomStatus(item, "suspended")}
                      style={styles.dangerButton}
                    >
                      <Text style={styles.dangerText}>Nonaktifkan</Text>
                    </Pressable>
                  )}
                  {item.status === "pending" ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => void setShowroomStatus(item, "rejected")}
                      style={styles.dangerButton}
                    >
                      <Text style={styles.dangerText}>Tolak</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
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
              <Pressable
                disabled={isSavingVehicle}
                style={[
                  styles.primaryButton,
                  isSavingVehicle && styles.disabledButton,
                ]}
                onPress={() => void saveVehicle()}
              >
                <Text style={styles.primaryButtonText}>
                  {isSavingVehicle
                    ? "Menyimpan..."
                    : vehicleForm.id
                      ? "Simpan perubahan"
                      : "Tambah kendaraan"}
                </Text>
              </Pressable>
              {vehicleSaveMessage ? (
                <Text
                  accessibilityRole="alert"
                  style={
                    vehicleSaveMessage.kind === "error"
                      ? styles.vehicleSaveError
                      : styles.vehicleSaveSuccess
                  }
                >
                  {vehicleSaveMessage.text}
                </Text>
              ) : null}
              {vehicleForm.id ? (
                <Pressable style={styles.secondaryButton} onPress={resetVehicleForm}>
                  <Text style={styles.secondaryButtonText}>Batal edit</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text
                  style={[
                    styles.statusBadge,
                    item.listing_status === "approved" && styles.statusApproved,
                    item.listing_status === "rejected" && styles.statusRejected,
                  ]}
                >
                  {item.listing_status}
                </Text>
              </View>
              <Text style={styles.detailText}>
                {item.brand} · {item.vehicle_type}
                {item.showroom_id
                  ? ` · ${showrooms.find((store) => store.id === item.showroom_id)?.name ?? "Showroom"}`
                  : " · Garasi Prime"}
              </Text>
              <Text style={styles.amount}>{formatRupiah(item.price)}</Text>
              <View style={styles.inlineButtons}>
                <Pressable style={styles.smallButton} onPress={() => editVehicle(item)}><Text style={styles.smallButtonText}>Edit</Text></Pressable>
                <Pressable style={[styles.smallButton, styles.dangerButton]} onPress={() => deleteVehicle(item)}><Text style={styles.dangerText}>Hapus</Text></Pressable>
              </View>
              {item.listing_status === "pending" ||
              item.listing_status === "rejected" ||
              item.listing_status === "hidden" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void setListingStatus(item, "approved")}
                  style={styles.approveButton}
                >
                  <Text style={styles.approveText}>Setujui dan tampilkan</Text>
                </Pressable>
              ) : item.listing_status === "approved" && item.showroom_id ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void setListingStatus(item, "hidden")}
                  style={styles.dangerButton}
                >
                  <Text style={styles.dangerText}>Sembunyikan listing</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        />
      ) : tab === "users" ? (
        <FlatList
          contentContainerStyle={styles.list}
          data={filteredProfiles}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={styles.sectionTitle}>
                {stats.users.toLocaleString("id-ID")} akun terdaftar
              </Text>
              <Text style={styles.mutedText}>
                Akun baru dari pendaftaran akan muncul otomatis saat sinkronisasi aktif.
              </Text>
              <TextInput
                autoCapitalize="none"
                onChangeText={setUserSearch}
                placeholder="Cari nama atau email"
                placeholderTextColor="#64748b"
                style={styles.input}
                value={userSearch}
              />
            </View>
          }
          ListEmptyComponent={
            <Text style={styles.mutedText}>Tidak ada akun yang cocok.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.identity}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.mutedText}>{item.email}</Text>
                  <Text style={styles.detailText}>
                    Bergabung {new Date(item.created_at).toLocaleDateString("id-ID")}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.statusBadge,
                    item.is_active ? styles.statusApproved : styles.statusRejected,
                  ]}
                >
                  {item.is_active ? "Aktif" : "Nonaktif"}
                </Text>
              </View>
              <Text style={styles.roleText}>
                Peran akses: {item.role === "admin" ? "Administrator" : "Pengguna"}
              </Text>
              <Text style={styles.accountTypeText}>
                Jenis akun: {accountTypeLabel(item)}
              </Text>
              <View style={styles.inlineButtons}>
                <Pressable style={[styles.smallButton, item.role === "user" && styles.choiceActive]} onPress={() => setUserRole(item, "user")}><Text style={styles.smallButtonText}>User</Text></Pressable>
                <Pressable style={[styles.smallButton, item.role === "admin" && styles.choiceActive]} onPress={() => setUserRole(item, "admin")}><Text style={styles.smallButtonText}>Admin</Text></Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void setUserActive(item, !item.is_active)}
                  style={[
                    styles.smallButton,
                    item.is_active && styles.dangerButton,
                  ]}
                >
                  <Text
                    style={
                      item.is_active
                        ? styles.dangerText
                        : styles.smallButtonText
                    }
                  >
                    {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                  </Text>
                </Pressable>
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
              <Text style={styles.cardTitle}>
                {vehicles.find((vehicle) => vehicle.id === item.vehicle_id)?.name ??
                  "Pesanan kendaraan"}
              </Text>
              <Text style={styles.detailText}>
                Pembeli:{" "}
                {profiles.find((profile) => profile.id === item.user_id)?.name ??
                  item.user_id}
              </Text>
              <Text style={styles.detailText}>
                Showroom:{" "}
                {showrooms.find((store) => store.id === item.showroom_id)?.name ??
                  "Garasi Prime"}
              </Text>
              <Text style={styles.detailText}>{item.delivery_address}</Text>
              <Text style={styles.amount}>{formatRupiah(item.purchase_price)}</Text>
              <Text style={styles.paymentText}>
                Pembayaran simulasi:{" "}
                {item.payment_method === "bank_transfer"
                  ? "Transfer bank"
                  : item.payment_method.toUpperCase()}{" "}
                · {item.payment_status === "simulated_paid" ? "Simulasi dibayar" : "Menunggu"}
              </Text>
              <Text style={styles.detailText}>Status pesanan: {item.status}</Text>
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
          <Text style={styles.sectionTitle}>Kinerja marketplace</Text>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.vehicles.toLocaleString("id-ID")}</Text><Text>Total listing</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.showrooms.toLocaleString("id-ID")}</Text><Text>Total showroom</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.pendingShowrooms.toLocaleString("id-ID")}</Text><Text>Pengajuan menunggu</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.users.toLocaleString("id-ID")}</Text><Text>Total akun</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.orders.toLocaleString("id-ID")}</Text><Text>Pesanan simulasi</Text></View>
          <View style={styles.reportCard}><Text style={styles.reportNumber}>{stats.completed.toLocaleString("id-ID")}</Text><Text>Pesanan selesai</Text></View>
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.cream, paddingTop: 16 },
  center: {
    alignItems: "center",
    backgroundColor: palette.cream,
    flex: 1,
    justifyContent: "center",
  },
  errorText: { color: palette.danger, fontWeight: "700" },
  loadingContent: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  header: { paddingHorizontal: 16 },
  back: { color: palette.goldDeep, fontWeight: "800" },
  headerTitleRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  title: {
    color: palette.text,
    flex: 1,
    fontSize: 27,
    fontWeight: "900",
    marginBottom: 8,
    marginTop: 8,
  },
  refreshButton: {
    backgroundColor: palette.ink,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshButtonText: { color: palette.gold, fontSize: 12, fontWeight: "900" },
  syncMessage: { color: palette.muted, fontSize: 11, marginBottom: 8 },
  tabsWrap: { paddingHorizontal: 16, paddingTop: 8 },
  tabs: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tab: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 999,
    borderWidth: 1,
    height: 38,
    flexBasis: "30%",
    flexGrow: 1,
    justifyContent: "center",
    minWidth: 90,
    paddingHorizontal: 8,
  },
  activeTab: { backgroundColor: palette.ink, borderColor: palette.ink },
  tabText: { color: palette.text, fontWeight: "700", textAlign: "center" },
  activeTabText: { color: palette.gold },
  form: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 16,
    borderWidth: 1,
    margin: 16,
    padding: 14,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 10,
  },
  input: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    color: palette.text,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  multiline: { minHeight: 72, textAlignVertical: "top" },
  inlineButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 },
  choice: { borderColor: palette.line, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  choiceActive: { backgroundColor: palette.goldSoft, borderColor: palette.gold },
  choiceText: { color: palette.text },
  choiceTextActive: { color: palette.goldDeep, fontWeight: "800" },
  primaryButton: { alignItems: "center", backgroundColor: palette.gold, borderRadius: 10, paddingVertical: 11 },
  disabledButton: { opacity: 0.6 },
  primaryButtonText: { color: palette.ink, fontWeight: "900" },
  vehicleSaveError: { color: palette.danger, fontSize: 13, fontWeight: "700", marginTop: 8 },
  vehicleSaveSuccess: { color: palette.success, fontSize: 13, fontWeight: "700", marginTop: 8 },
  secondaryButton: { alignItems: "center", borderColor: palette.line, borderRadius: 8, borderWidth: 1, marginTop: 8, paddingVertical: 10 },
  secondaryButtonText: { color: palette.text, fontWeight: "700" },
  card: { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 14, borderWidth: 1, marginHorizontal: 16, marginBottom: 10, padding: 14 },
  cardHeader: { alignItems: "flex-start", flexDirection: "row", gap: 8, justifyContent: "space-between" },
  identity: { flex: 1 },
  cardTitle: { color: palette.text, fontSize: 16, fontWeight: "900", marginBottom: 3 },
  detailText: { color: palette.text, fontSize: 13, lineHeight: 19, marginTop: 5 },
  mutedText: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  statusBadge: { backgroundColor: palette.goldSoft, borderRadius: 999, color: palette.goldDeep, fontSize: 10, fontWeight: "900", overflow: "hidden", paddingHorizontal: 9, paddingVertical: 5 },
  statusApproved: { backgroundColor: palette.successSoft, color: palette.success },
  statusRejected: { backgroundColor: palette.dangerSoft, color: palette.danger },
  statusSuspended: { backgroundColor: palette.cream, color: palette.muted },
  reviewInput: { backgroundColor: palette.cream, borderColor: palette.line, borderRadius: 9, borderWidth: 1, color: palette.text, marginTop: 10, paddingHorizontal: 10, paddingVertical: 9 },
  reviewNote: { color: palette.warning, fontSize: 12, lineHeight: 18, marginTop: 8 },
  approveButton: { alignItems: "center", backgroundColor: palette.gold, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  approveText: { color: palette.ink, fontSize: 12, fontWeight: "900" },
  amount: { color: palette.goldDeep, fontWeight: "900", marginTop: 6 },
  paymentText: { color: palette.goldDeep, fontSize: 12, fontWeight: "800", marginTop: 7 },
  roleText: { color: palette.text, fontWeight: "700", marginTop: 10 },
  accountTypeText: { color: palette.goldDeep, fontSize: 13, fontWeight: "800", marginTop: 6 },
  smallButton: { borderColor: palette.line, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7 },
  smallButtonText: { color: palette.text, fontWeight: "700" },
  dangerButton: { alignItems: "center", borderColor: "#fecaca", borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  dangerText: { color: palette.danger, fontWeight: "800" },
  statusGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  statusButton: { borderColor: palette.line, borderRadius: 7, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6 },
  statusActive: { backgroundColor: palette.successSoft, borderColor: palette.success },
  statusText: { fontSize: 12 },
  list: { gap: 10, paddingBottom: 28, paddingTop: 12 },
  listHeader: { paddingHorizontal: 16, paddingBottom: 10 },
  report: { padding: 16 },
  reportCard: { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: 12, borderWidth: 1, marginBottom: 10, padding: 16 },
  reportNumber: { color: palette.goldDeep, fontSize: 28, fontWeight: "900" },
  overview: { padding: 16, paddingBottom: 32 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  statCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    flexBasis: "48%",
    flexGrow: 1,
    padding: 14,
  },
  statCardAccent: { backgroundColor: palette.ink, borderColor: palette.ink },
  statNumber: { color: palette.goldDeep, fontSize: 26, fontWeight: "900" },
  statNumberAccent: { color: palette.gold },
  statLabel: { color: palette.muted, fontSize: 12, marginTop: 3 },
  statLabelAccent: { color: palette.onInkMuted },
  statusSummary: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 18,
    paddingHorizontal: 14,
  },
  statusSummaryRow: {
    alignItems: "center",
    borderBottomColor: palette.line,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
  statusSummaryLabel: { color: palette.muted, fontSize: 13 },
  statusSummaryValue: { color: palette.text, fontSize: 14, fontWeight: "800" },
  quickActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  quickAction: {
    backgroundColor: palette.goldSoft,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quickActionText: { color: palette.goldDeep, fontSize: 12, fontWeight: "900" },
  recentOrder: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: 8,
    padding: 12,
  },
  recentOrderText: { flex: 1, marginRight: 8 },
  recentOrderAddress: { color: palette.text, fontSize: 13, fontWeight: "700" },
  recentOrderDate: { color: palette.muted, fontSize: 11, marginTop: 3 },
  recentOrderStatus: {
    backgroundColor: palette.cream,
    borderRadius: 999,
    color: palette.text,
    fontSize: 11,
    fontWeight: "800",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
});
