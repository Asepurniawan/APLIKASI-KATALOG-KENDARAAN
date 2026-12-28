import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { playSelectionFeedback } from "@/lib/deviceFeedback";
import { supabase } from "@/lib/supabase";
import { authStorage } from "@/lib/secureStorage";
import { scheduleVehicleReminder } from "@/lib/vehicleReminders";

type VehicleType = "Motor" | "Mobil";
type VehiclePageRequest = {
  reset: boolean;
  offset: number;
  selectedType: VehicleType | "Semua";
  search: string;
};

interface Vehicle {
  readonly id: string;
  readonly name: string;
  readonly brand: string;
  readonly type: VehicleType;
  readonly price: number;
  readonly description: string;
  readonly imageUrl: string;
}

const PAGE_SIZE = 40;
const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

export default function DealerKatalog() {
  const router = useRouter();
  const { user, role, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { vehicleId, app } = useLocalSearchParams<{
    vehicleId?: string;
    app?: string;
  }>();
  const [catalogVehicles, setCatalogVehicles] = useState<Vehicle[]>([]);
  const [selectedType, setSelectedType] = useState<VehicleType | "Semua">(
    "Semua",
  );
  const [search, setSearch] = useState("");
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [apiError, setApiError] = useState("");
  const [totalVehicles, setTotalVehicles] = useState(0);
  const [isSchedulingReminder, setIsSchedulingReminder] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"recommended" | "priceAsc" | "priceDesc" | "name">("recommended");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const preferencesLoadedRef = useRef(false);
  const loadingVehiclesRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const latestRequestId = useRef(0);

  const selectedVehicleId =
    typeof vehicleId === "string"
      ? vehicleId
      : typeof app === "string"
        ? app
        : undefined;
  const selectedVehicle = selectedVehicleId
    ? catalogVehicles.find((vehicle) => vehicle.id === selectedVehicleId)
    : undefined;

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const [favorites, history] = await Promise.all([
          authStorage.getItem("vehicle-favorites"),
          authStorage.getItem("vehicle-search-history"),
        ]);
        setFavoriteIds(favorites ? JSON.parse(favorites) : []);
        setSearchHistory(history ? JSON.parse(history) : []);
      } catch {
        setFavoriteIds([]);
        setSearchHistory([]);
      } finally {
        preferencesLoadedRef.current = true;
      }
    };
    void loadPreferences();
  }, []);

  useEffect(() => {
    if (!preferencesLoadedRef.current) return;
    void authStorage.setItem("vehicle-favorites", JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    if (!preferencesLoadedRef.current) return;
    void authStorage.setItem("vehicle-search-history", JSON.stringify(searchHistory));
  }, [searchHistory]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 2) return [current[1], id];
      return [...current, id];
    });
  };

  const rememberSearch = () => {
    const term = search.trim();
    if (!term) return;
    setSearchHistory((current) => [
      term,
      ...current.filter((item) => item.toLowerCase() !== term.toLowerCase()),
    ].slice(0, 5));
  };

  const displayedVehicles = useMemo(() => {
    const source = showFavoritesOnly
      ? catalogVehicles.filter((item) => favoriteIds.includes(item.id))
      : catalogVehicles;
    return [...source].sort((a, b) => {
      if (sortBy === "priceAsc") return a.price - b.price;
      if (sortBy === "priceDesc") return b.price - a.price;
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return 0;
    });
  }, [catalogVehicles, favoriteIds, showFavoritesOnly, sortBy]);

  const comparedVehicles = compareIds
    .map((id) => catalogVehicles.find((item) => item.id === id))
    .filter((item): item is Vehicle => Boolean(item));

  const loadVehicles = useCallback(
    async ({ reset, offset, selectedType, search }: VehiclePageRequest) => {
      if (
        !reset &&
        (loadingVehiclesRef.current || loadingMoreRef.current)
      ) {
        return;
      }

      const requestId = ++latestRequestId.current;
      if (reset) {
        loadingVehiclesRef.current = true;
        loadingMoreRef.current = false;
        setIsLoadingVehicles(true);
        setIsLoadingMore(false);
      } else {
        loadingMoreRef.current = true;
        setIsLoadingMore(true);
      }
      setApiError("");

      try {
        let query = supabase
          .from("vehicles")
          .select(
            "id,name,brand,vehicle_type,price,description,image_url",
            { count: "exact" },
          )
          .order("external_id", { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);

        if (selectedType !== "Semua") {
          query = query.eq("vehicle_type", selectedType);
        }

        const normalizedSearch = search.trim();
        if (normalizedSearch) {
          query = query.or(
            `name.ilike.%${normalizedSearch}%,brand.ilike.%${normalizedSearch}%`,
          );
        }

        const { data, error, count } = await query;
        if (error) throw error;
        if (requestId !== latestRequestId.current) return;

        const rows = (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          brand: row.brand,
          type: row.vehicle_type as VehicleType,
          price: Number(row.price),
          description: row.description,
          imageUrl: row.image_url || "",
        }));
        

        setCatalogVehicles((current) =>
          reset ? rows : [...current, ...rows],
        );
        setTotalVehicles(count ?? 0);
      } catch (error) {
        if (requestId !== latestRequestId.current) return;

        const detail =
          error && typeof error === "object" && "message" in error
            ? String((error as { message: unknown }).message)
            : "";
        setApiError(
          detail
            ? `Gagal mengambil data: ${detail}`
            : "Terjadi kesalahan saat mengambil data kendaraan.",
        );
      } finally {
        if (requestId === latestRequestId.current) {
          if (reset) {
            loadingVehiclesRef.current = false;
            setIsLoadingVehicles(false);
          } else {
            loadingMoreRef.current = false;
            setIsLoadingMore(false);
          }
        }
      }
    },
    [],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadVehicles({ reset: true, offset: 0, selectedType, search });
    }, 250);

    return () => clearTimeout(timer);
  }, [loadVehicles, search, selectedType]);

  const returnToCatalog = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  };

  const handleScheduleReminder = async (
    seconds: number,
    timeLabel: string,
  ) => {
    if (!selectedVehicle || isSchedulingReminder) return;

    setIsSchedulingReminder(true);
    try {
      await scheduleVehicleReminder(
        { id: selectedVehicle.id, name: selectedVehicle.name },
        seconds,
      );
      Alert.alert(
        "Pengingat dijadwalkan",
        `Kami akan mengingatkan Anda ${timeLabel} untuk mengecek kendaraan ini atau menghubungi dealer.`,
      );
    } catch (error) {
      Alert.alert(
        "Pengingat gagal dibuat",
        error instanceof Error ? error.message : "Silakan coba lagi.",
      );
    } finally {
      setIsSchedulingReminder(false);
    }
  };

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

  if (selectedVehicle) {
    return (
      <View style={styles.container}>
        <Pressable
          accessibilityRole="button"
          onPress={returnToCatalog}
          style={styles.backButton}
        >
        </Pressable>
        <Text style={styles.title}>{selectedVehicle.name}</Text>
        <Text style={styles.subtitle}>{selectedVehicle.brand}</Text>
        <View style={styles.card}>
          <Image
            source={{ uri: selectedVehicle.imageUrl }}
            style={styles.cardImage}
          />
          <View style={styles.cardContent}>
            <Text style={styles.typeTag}>{selectedVehicle.type}</Text>
            <Text style={styles.description}>
              {selectedVehicle.description}
            </Text>
            <Text style={styles.price}>
              {formatRupiah(selectedVehicle.price)}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/checkout",
              params: { vehicleId: selectedVehicle.id },
            })
          }
          style={styles.orderButton}
        >
          <Text style={styles.orderButtonText}>
            Beli dan pilih lokasi antar
          </Text>
        </Pressable>
        {Platform.OS === "web" ? (
          <Text style={styles.reminderUnavailable}>
            Pengingat tersedia di aplikasi Android atau iOS.
          </Text>
        ) : (
          <View style={styles.reminderSection}>
            <Text style={styles.reminderTitle}>Ingatkan saya nanti</Text>
            <Text style={styles.reminderDescription}>
              Pilih waktu untuk mengecek kendaraan ini atau menghubungi dealer.
            </Text>
            <View style={styles.reminderOptions}>
              {[
                {
                  label: "5 detik",
                  message: "dalam 5 detik",
                  seconds: 5,
                },
                {
                  label: "Besok",
                  message: "besok",
                  seconds: 24 * 60 * 60,
                },
                {
                  label: "3 hari",
                  message: "dalam 3 hari",
                  seconds: 3 * 24 * 60 * 60,
                },
              ].map((option) => (
                <Pressable
                  accessibilityRole="button"
                  disabled={isSchedulingReminder}
                  key={option.label}
                  onPress={() =>
                    void handleScheduleReminder(
                      option.seconds,
                      option.message,
                    )
                  }
                  style={[
                    styles.reminderButton,
                    isSchedulingReminder && styles.disabledButton,
                  ]}
                >
                  <Text style={styles.reminderButtonText}>
                    {isSchedulingReminder ? "Menjadwalkan..." : option.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={returnToCatalog}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>‹ KEMBALI KE DASHBOARD </Text>
        </Pressable>
      </View>
    );
  }

  const renderVehicle = ({ item }: { item: Vehicle }) => (
    <View style={styles.card}>
      <View>
        <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favoriteIds.includes(item.id) ? "Hapus dari favorit" : "Tambah ke favorit"}
          onPress={() => toggleFavorite(item.id)}
          style={[styles.favoriteButton, favoriteIds.includes(item.id) && styles.favoriteButtonActive]}
        >
          <Text style={styles.favoriteButtonText}>{favoriteIds.includes(item.id) ? "♥" : "♡"}</Text>
        </Pressable>
      </View>
      <View style={styles.cardContent}>
        <View style={styles.titleRow}>
          <View style={styles.titleContainer}>
            <Text style={styles.brand}>{item.brand}</Text>
            <Text style={styles.vehicleName}>{item.name}</Text>
          </View>
          <Text style={styles.typeTag}>{item.type}</Text>
        </View>
        <Text style={styles.description}>{item.description}</Text>
        <Text style={styles.price}>{formatRupiah(item.price)}</Text>
        <View style={styles.cardActions}>
          <Pressable
            style={[styles.compareButton, compareIds.includes(item.id) && styles.compareButtonActive]}
            onPress={() => toggleCompare(item.id)}
          >
            <Text style={[styles.compareButtonText, compareIds.includes(item.id) && styles.compareButtonTextActive]}>
              {compareIds.includes(item.id) ? "Dipilih" : "Bandingkan"}
            </Text>
          </Pressable>
          <Pressable
            style={styles.detailButton}
            onPress={() => {
              void playSelectionFeedback();
              router.push({ pathname: "/", params: { vehicleId: item.id } });
            }}
          >
            <Text style={styles.detailButtonText}>Lihat detail</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.accountRow}>
        <View style={styles.accountActions}>
          {role === "admin" ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/admin")}
              style={styles.dashboardButton}
            >
              <Text style={styles.dashboardButtonText}>Admin</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/dashboard")}
            style={styles.dashboardButton}
          >
            <Text style={styles.dashboardButtonText}>Dashboard</Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/notes")}
          style={styles.notesButton}
        >
          <Text style={styles.notesButtonText}>Catatan</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/camera")}
          style={styles.cameraButton}
        >
          <Text style={styles.cameraButtonText}>Kamera</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={isSigningOut}
          onPress={handleSignOut}
          style={styles.signOutButton}
        >
          {isSigningOut ? (
            <ActivityIndicator color="#b91c1c" size="small" />
          ) : (
            <Text style={styles.signOutText}>Keluar</Text>
          )}
        </Pressable>
      </View>
      {user?.email ? (
        <Text style={styles.accountEmail}>Masuk sebagai {user.email}</Text>
      ) : null}
      <View style={styles.hero}>
        <View style={styles.heroAccent} />
        <Text style={styles.eyebrow}>GARASI PRIME · DEALER KENDARAAN</Text>
        <Text style={styles.title}>Temukan kendaraan{"\n"}yang tepat untukmu.</Text>
        <Text style={styles.subtitle}>Pilihan motor dan mobil terpercaya dalam satu katalog.</Text>
      </View>
      <TextInput
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={rememberSearch}
        placeholder="Cari nama atau merek kendaraan"
        placeholderTextColor="#94a3b8"
        style={styles.searchInput}
        returnKeyType="search"
      />
      {searchHistory.length ? (
        <View style={styles.historyRow}>
          {searchHistory.map((term) => (
            <Pressable key={term} onPress={() => setSearch(term)} style={styles.historyChip}>
              <Text style={styles.historyText}>{term}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {apiError ? <Text style={styles.errorText}>{apiError}</Text> : null}

      <View style={styles.filterRow}>
        {(["Semua", "Motor", "Mobil"] as const).map((type) => (
          <Pressable
            key={type}
            onPress={() => {
              setSelectedType(type);
              void playSelectionFeedback();
            }}
            style={[
              styles.filterButton,
              selectedType === type && styles.activeFilterButton,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                selectedType === type && styles.activeFilterText,
              ]}
            >
              {type}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.utilityRow}>
        <Pressable
          onPress={() => setShowFavoritesOnly((current) => !current)}
          style={[styles.utilityButton, showFavoritesOnly && styles.utilityButtonActive]}
        >
          <Text style={[styles.utilityText, showFavoritesOnly && styles.utilityTextActive]}>
            {showFavoritesOnly ? "Favorit aktif" : "Lihat favorit"}
          </Text>
        </Pressable>
        {([
          ["recommended", "Unggulan"],
          ["priceAsc", "Harga naik"],
          ["priceDesc", "Harga turun"],
          ["name", "Nama"],
        ] as const).map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setSortBy(value)}
            style={[styles.sortButton, sortBy === value && styles.sortButtonActive]}
          >
            <Text style={[styles.sortText, sortBy === value && styles.sortTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.resultCount}>
        {isLoadingVehicles
          ? "Memuat kendaraan..."
          : `${totalVehicles.toLocaleString("id-ID")} kendaraan tersedia`}
      </Text>

      <FlatList
        data={displayedVehicles}
        keyExtractor={(item) => item.id}
        renderItem={renderVehicle}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onEndReached={() => {
          const offset = catalogVehicles.length;
          if (
            isLoadingVehicles ||
            isLoadingMore ||
            offset >= totalVehicles
          ) {
            return;
          }

          void loadVehicles({ reset: false, offset, selectedType, search });
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isLoadingVehicles ? (
            <ActivityIndicator color="#2563eb" size="large" style={styles.loading} />
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>Belum ada hasil</Text>
              <Text style={styles.emptyText}>
                Coba ubah kata pencarian atau pilih kategori lain.
              </Text>
              <Pressable
                onPress={() => {
                  setSearch("");
                  setSelectedType("Semua");
                  setShowFavoritesOnly(false);
                }}
                style={styles.emptyAction}
              >
                <Text style={styles.emptyActionText}>Reset pencarian</Text>
              </Pressable>
            </View>
          )
        }
        ListFooterComponent={
          isLoadingMore ? (
            <ActivityIndicator
              color="#2563eb"
              size="small"
              style={styles.loadingMore}
            />
          ) : undefined
        }
      />
      {compareIds.length > 0 ? (
        <View style={styles.compareBar}>
          <Text style={styles.compareBarText}>
            {compareIds.length}/2 kendaraan dipilih
          </Text>
          <Pressable onPress={() => setCompareIds([])} style={styles.clearCompareButton}>
            <Text style={styles.clearCompareText}>Hapus</Text>
          </Pressable>
          {compareIds.length === 2 ? (
            <Pressable onPress={() => setShowCompare(true)}>
              <Text style={styles.compareReadyText}>Bandingkan sekarang</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {showCompare && comparedVehicles.length === 2 ? (
        <View style={styles.compareOverlay}>
          <View style={styles.compareModal}>
            <View style={styles.compareModalHeader}>
              <Text style={styles.compareModalTitle}>Perbandingan kendaraan</Text>
              <Pressable onPress={() => setShowCompare(false)}>
                <Text style={styles.compareCloseText}>Tutup</Text>
              </Pressable>
            </View>
            <View style={styles.compareColumns}>
              {comparedVehicles.map((item) => (
                <View key={item.id} style={styles.compareColumn}>
                  <Text style={styles.compareVehicleName}>{item.name}</Text>
                  <Text style={styles.compareVehicleBrand}>{item.brand}</Text>
                  <Text style={styles.compareValue}>{formatRupiah(item.price)}</Text>
                  <Text style={styles.compareLabel}>Jenis</Text>
                  <Text style={styles.compareValue}>{item.type}</Text>
                  <Text style={styles.compareLabel}>Deskripsi</Text>
                  <Text style={styles.compareDescription}>{item.description}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignSelf: "center",
    backgroundColor: "#f3f6fb",
    paddingTop: 32,
    paddingHorizontal: 16,
    width: "100%",
    maxWidth: 760,
  },
  hero: {
    backgroundColor: "#0b1220",
    borderRadius: 24,
    marginBottom: 14,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingVertical: 26,
  },
  heroAccent: { backgroundColor: "#38bdf8", borderRadius: 999, height: 88, opacity: 0.16, position: "absolute", right: -20, top: -28, width: 88 },
  accountRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  accountActions: {
    flexDirection: "row",
    gap: 8,
  },
  accountEmail: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 10,
  },
  dashboardButton: {
    backgroundColor: "#ffffff",
    borderColor: "#dbe3ef",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dashboardButtonText: {
    color: "#1d4ed8",
    fontSize: 13,
    fontWeight: "800",
  },
  notesButton: {
    backgroundColor: "#f0fdf4",
    borderRadius: 8,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  notesButtonText: {
    color: "#166534",
    fontSize: 13,
    fontWeight: "800",
  },
  cameraButton: {
    backgroundColor: "#ede9fe",
    borderRadius: 8,
    marginLeft: "auto",
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cameraButtonText: {
    color: "#6d28d9",
    fontSize: 13,
    fontWeight: "800",
  },
  signOutButton: {
    alignItems: "center",
    borderColor: "#fecaca",
    borderRadius: 999,
    borderWidth: 1,
    minWidth: 72,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  signOutText: {
    color: "#b91c1c",
    fontSize: 13,
    fontWeight: "800",
  },
  eyebrow: {
    color: "#67e8f9",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  title: {
    color: "#ffffff",
    fontSize: 32,
    fontWeight: "800",
    lineHeight: 34,
  },
  subtitle: {
    color: "#cbd5e1",
    fontSize: 15,
    marginTop: 8,
    marginBottom: 0,
  },
  searchInput: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderWidth: 1,
    color: "#0f172a",
    fontSize: 15,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  apiButton: {
    alignItems: "center",
    backgroundColor: "#0f766e",
    borderRadius: 10,
    marginTop: 12,
    paddingVertical: 12,
  },
  apiButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  apiResultText: {
    color: "#0f766e",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 8,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 13,
    marginTop: 8,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginVertical: 16,
  },
  historyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  historyChip: {
    backgroundColor: "#e2e8f0",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  historyText: {
    color: "#475569",
    fontSize: 12,
  },
  utilityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 12,
  },
  utilityButton: {
    backgroundColor: "#ffffff",
    borderColor: "#cbd5e1",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  utilityButtonActive: {
    backgroundColor: "#fff1f2",
    borderColor: "#fb7185",
  },
  utilityText: {
    color: "#475569",
    fontSize: 12,
    fontWeight: "700",
  },
  utilityTextActive: {
    color: "#e11d48",
  },
  sortButton: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  sortButtonActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#93c5fd",
  },
  sortText: {
    color: "#64748b",
    fontSize: 12,
  },
  sortTextActive: {
    color: "#1d4ed8",
    fontWeight: "800",
  },
  filterButton: {
    backgroundColor: "#ffffff",
    borderColor: "#dbe3ef",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  activeFilterButton: {
    backgroundColor: "#0f172a",
    borderColor: "#0f172a",
  },
  filterText: {
    color: "#475569",
    fontWeight: "600",
  },
  activeFilterText: {
    color: "#ffffff",
  },
  list: {
    paddingBottom: 96,
  },
  resultCount: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
  },
  loading: {
    marginTop: 32,
  },
  loadingMore: {
    marginBottom: 24,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    marginBottom: 16,
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 16,
    elevation: 4,
  },
  cardImage: {
    backgroundColor: "#e2e8f0",
    height: 190,
    width: "100%",
  },
  favoriteButton: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    position: "absolute",
    right: 12,
    top: 12,
    width: 36,
  },
  favoriteButtonActive: {
    backgroundColor: "#fff1f2",
  },
  favoriteButtonText: {
    color: "#e11d48",
    fontSize: 22,
    lineHeight: 26,
  },
  cardContent: {
    padding: 16,
  },
  titleRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  titleContainer: {
    flex: 1,
  },
  brand: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
  },
  vehicleName: {
    color: "#0f172a",
    fontSize: 19,
    fontWeight: "800",
    marginTop: 2,
  },
  typeTag: {
    backgroundColor: "#dbeafe",
    borderRadius: 6,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  description: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  price: {
    color: "#0284c7",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 12,
  },
  detailButton: {
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderRadius: 10,
    flex: 1,
    paddingVertical: 12,
  },
  detailButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  compareButton: {
    alignItems: "center",
    borderColor: "#cbd5e1",
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  compareButtonActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#93c5fd",
  },
  compareButtonText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "700",
  },
  compareButtonTextActive: {
    color: "#1d4ed8",
  },
  compareBar: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 14,
    bottom: 18,
    flexDirection: "row",
    left: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    position: "absolute",
    right: 16,
  },
  compareBarText: {
    color: "#ffffff",
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  clearCompareButton: {
    marginRight: 8,
  },
  clearCompareText: {
    color: "#fca5a5",
    fontSize: 12,
    fontWeight: "700",
  },
  compareReadyText: {
    color: "#86efac",
    fontSize: 12,
    fontWeight: "800",
  },
  compareOverlay: {
    backgroundColor: "rgba(15,23,42,0.72)",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    padding: 16,
    position: "absolute",
    right: 0,
    top: 0,
  },
  compareModal: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    maxHeight: "80%",
    padding: 16,
  },
  compareModalHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  compareModalTitle: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: "800",
  },
  compareCloseText: {
    color: "#2563eb",
    fontSize: 13,
    fontWeight: "800",
  },
  compareColumns: {
    flexDirection: "row",
    gap: 10,
  },
  compareColumn: {
    backgroundColor: "#f8fafc",
    borderColor: "#e2e8f0",
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    padding: 12,
  },
  compareVehicleName: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "800",
  },
  compareVehicleBrand: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 2,
  },
  compareLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 12,
  },
  compareValue: {
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 3,
  },
  compareDescription: {
    color: "#475569",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  emptyContainer: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  emptyTitle: { color: "#0f172a", fontSize: 18, fontWeight: "800" },
  emptyText: { color: "#64748b", lineHeight: 20, marginTop: 6, textAlign: "center" },
  emptyAction: { backgroundColor: "#111827", borderRadius: 9, marginTop: 16, paddingHorizontal: 16, paddingVertical: 10 },
  emptyActionText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },
  backButton: {
    alignSelf: "center",
    marginBottom: 16,
    paddingVertical: 8,
  },
  backButtonText: {
    color: "#1058f2",
    fontSize: 16,
    fontWeight: "700",
  },
  reminderSection: {
    backgroundColor: "#ffffff",
    borderColor: "#dbeafe",
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    padding: 14,
  },
  reminderTitle: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "800",
  },
  reminderDescription: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  reminderOptions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  reminderButton: {
    alignItems: "center",
    backgroundColor: "#dbeafe",
    borderRadius: 8,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  reminderButtonText: {
    color: "#1d4ed8",
    fontSize: 13,
    fontWeight: "700",
  },
  reminderUnavailable: {
    color: "#64748b",
    fontSize: 13,
    marginBottom: 16,
    textAlign: "center",
  },
  orderButton: {
    alignItems: "center",
    backgroundColor: "#0f766e",
    borderRadius: 10,
    marginBottom: 16,
    paddingVertical: 13,
  },
  orderButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
});
