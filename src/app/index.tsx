import { useLocalSearchParams, useRouter } from "expo-router";
import {
  type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import { useAuth } from "@/contexts/AuthContext";
import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { playSelectionFeedback } from "@/lib/deviceFeedback";
import { authStorage } from "@/lib/secureStorage";
import { supabase } from "@/lib/supabase";
import { scheduleVehicleReminder } from "@/lib/vehicleReminders";

type VehicleType = "Motor" | "Mobil";
type VehicleSort = "recommended" | "priceAsc" | "priceDesc" | "name";
type VehiclePageRequest = {
  reset: boolean;
  offset: number;
  selectedType: VehicleType | "Semua";
  search: string;
  sortBy: VehicleSort;
};

interface Vehicle {
  readonly id: string;
  readonly name: string;
  readonly brand: string;
  readonly type: VehicleType;
  readonly price: number;
  readonly description: string;
  readonly imageUrl: string;
  readonly showroomId: string | null;
  readonly showroomName: string;
  readonly showroomCity: string;
}

const PAGE_SIZE = 40;
const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;
const normalizeMarketplaceSearch = (value: string) =>
  value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
const isSchemaCompatibilityError = (error: unknown) =>
  error !== null &&
  typeof error === "object" &&
  "code" in error &&
  ["42P01", "42703", "PGRST204", "PGRST205"].includes(
    String(error.code),
  );
const VEHICLE_CATEGORIES = [
  { type: "Semua", label: "Semua" },
  { type: "Motor", label: "Motor" },
  { type: "Mobil", label: "Mobil" },
] as const;

export default function DealerKatalog() {
  const { palette, mode, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { width: windowWidth } = useWindowDimensions();
  const columnCount = windowWidth >= 760 ? 2 : 1;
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
  const [apiNotice, setApiNotice] = useState("");
  const [totalVehicles, setTotalVehicles] = useState(0);
  const [hasMoreVehicles, setHasMoreVehicles] = useState(true);
  const [isSchedulingReminder, setIsSchedulingReminder] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<VehicleSort>("recommended");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [showCompactFilters, setShowCompactFilters] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const listRef = useRef<FlatList<Vehicle> | null>(null);
  const searchInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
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
    void authStorage.setItem(
      "vehicle-search-history",
      JSON.stringify(searchHistory),
    );
  }, [searchHistory]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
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
    setSearchHistory((current) =>
      [
        term,
        ...current.filter((item) => item.toLowerCase() !== term.toLowerCase()),
      ].slice(0, 5),
    );
  };

  const focusCatalogSearch = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const displayedVehicles = useMemo(() => {
    return showFavoritesOnly
      ? catalogVehicles.filter((item) => favoriteIds.includes(item.id))
      : catalogVehicles;
  }, [catalogVehicles, favoriteIds, showFavoritesOnly]);

  const comparedVehicles = compareIds
    .map((id) => catalogVehicles.find((item) => item.id === id))
    .filter((item): item is Vehicle => Boolean(item));

  const loadVehicles = useCallback(
    async ({ reset, offset, selectedType, search, sortBy }: VehiclePageRequest) => {
      if (!reset && (loadingVehiclesRef.current || loadingMoreRef.current)) {
        return;
      }

      const requestId = ++latestRequestId.current;
      if (reset) {
        loadingVehiclesRef.current = true;
        loadingMoreRef.current = false;
        setIsLoadingVehicles(true);
        setIsLoadingMore(false);
        setHasMoreVehicles(true);
      } else {
        loadingMoreRef.current = true;
        setIsLoadingMore(true);
      }
      setApiError("");
      setApiNotice("");

      try {
        let query = supabase
          .from("vehicles")
          .select(
            "id,name,brand,vehicle_type,price,description,image_url,showroom_id,listing_status",
            { count: "planned" },
          )
          .eq("listing_status", "approved")
          .range(offset, offset + PAGE_SIZE - 1);

        if (sortBy === "priceAsc") {
          query = query
            .order("price", { ascending: true })
            .order("created_at", { ascending: false });
        } else if (sortBy === "priceDesc") {
          query = query
            .order("price", { ascending: false })
            .order("created_at", { ascending: false });
        } else if (sortBy === "name") {
          query = query
            .order("name", { ascending: true })
            .order("created_at", { ascending: false });
        } else {
          query = query
            .order("created_at", { ascending: false })
            .order("external_id", { ascending: false });
        }

        if (selectedType !== "Semua") {
          query = query.eq("vehicle_type", selectedType);
        }

        const normalizedSearch = normalizeMarketplaceSearch(search);
        if (normalizedSearch) {
          query = query.or(
            `name.ilike.%${normalizedSearch}%,brand.ilike.%${normalizedSearch}%,vehicle_type.ilike.%${normalizedSearch}%`,
          );
        }

        const { data, error, count } = await query;
        if (error && !isSchemaCompatibilityError(error)) throw error;
        if (requestId !== latestRequestId.current) return;

        if (error) {
          let legacyQuery = supabase
            .from("vehicles")
            .select(
              "id,name,brand,vehicle_type,price,description,image_url",
              { count: "planned" },
            )
            .range(offset, offset + PAGE_SIZE - 1);

          if (sortBy === "priceAsc") {
            legacyQuery = legacyQuery
              .order("price", { ascending: true })
              .order("created_at", { ascending: false });
          } else if (sortBy === "priceDesc") {
            legacyQuery = legacyQuery
              .order("price", { ascending: false })
              .order("created_at", { ascending: false });
          } else if (sortBy === "name") {
            legacyQuery = legacyQuery
              .order("name", { ascending: true })
              .order("created_at", { ascending: false });
          } else {
            legacyQuery = legacyQuery
              .order("created_at", { ascending: false })
              .order("external_id", { ascending: false });
          }

          if (selectedType !== "Semua") {
            legacyQuery = legacyQuery.eq("vehicle_type", selectedType);
          }
          if (normalizedSearch) {
            legacyQuery = legacyQuery.or(
              `name.ilike.%${normalizedSearch}%,brand.ilike.%${normalizedSearch}%,vehicle_type.ilike.%${normalizedSearch}%`,
            );
          }

          const {
            data: legacyData,
            error: legacyError,
            count: legacyCount,
          } = await legacyQuery;
          if (legacyError) throw legacyError;
          if (requestId !== latestRequestId.current) return;

          const legacyRows = (legacyData ?? []).map((row) => ({
            id: row.id,
            name: row.name,
            brand: row.brand,
            type: row.vehicle_type as VehicleType,
            price: Number(row.price),
            description: row.description,
            imageUrl: row.image_url || "",
            showroomId: null,
            showroomName: "Garasi Prime",
            showroomCity: "",
          }));

          setCatalogVehicles((current) =>
            reset ? legacyRows : [...current, ...legacyRows],
          );
          setTotalVehicles(legacyCount ?? 0);
          setHasMoreVehicles(legacyRows.length === PAGE_SIZE);
          setApiNotice(
            "Data showroom belum tersedia. Jalankan migrasi marketplace di Supabase untuk mengaktifkan fitur showroom.",
          );
          return;
        }

        const showroomIds = Array.from(
          new Set(
            (data ?? [])
              .map((row) => row.showroom_id)
              .filter((id): id is string => Boolean(id)),
          ),
        );
        const showroomsById = new Map<
          string,
          { name: string; city: string }
        >();
        let showroomLookupUnavailable = false;
        if (showroomIds.length) {
          const { data: showroomData, error: showroomError } = await supabase
            .from("showrooms")
            .select("id,name,city")
            .in("id", showroomIds);
          if (showroomError) {
            if (!isSchemaCompatibilityError(showroomError)) {
              throw showroomError;
            }
            showroomLookupUnavailable = true;
          } else {
            for (const showroom of showroomData ?? []) {
              showroomsById.set(showroom.id, {
                name: showroom.name,
                city: showroom.city,
              });
            }
          }
        }
        if (requestId !== latestRequestId.current) return;

        const rows = (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          brand: row.brand,
          type: row.vehicle_type as VehicleType,
          price: Number(row.price),
          description: row.description,
          imageUrl: row.image_url || "",
          showroomId: row.showroom_id ?? null,
          showroomName: row.showroom_id
            ? showroomsById.get(row.showroom_id)?.name ?? "Showroom Mitra"
            : "Garasi Prime",
          showroomCity: row.showroom_id
            ? showroomsById.get(row.showroom_id)?.city ?? ""
            : "",
        }));

        setCatalogVehicles((current) => (reset ? rows : [...current, ...rows]));
        setTotalVehicles(count ?? 0);
        setHasMoreVehicles(rows.length === PAGE_SIZE);
        if (showroomLookupUnavailable) {
          setApiNotice(
            "Daftar showroom belum tersedia. Jalankan migrasi marketplace di Supabase untuk melihat informasi showroom.",
          );
        }
      } catch (error) {
        if (requestId !== latestRequestId.current) return;

        const code =
          error && typeof error === "object" && "code" in error
            ? String(error.code)
            : "";
        const detail =
          error && typeof error === "object" && "message" in error
            ? String((error as { message: unknown }).message)
            : "";
        setApiError(
          code === "57014"
            ? "Pemuatan katalog melewati batas waktu. Jalankan migrasi optimasi katalog di Supabase, lalu muat ulang."
            : detail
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
      void loadVehicles({ reset: true, offset: 0, selectedType, search, sortBy });
    }, 250);

    return () => clearTimeout(timer);
  }, [loadVehicles, search, selectedType, sortBy]);

  const returnToCatalog = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  };

  const handleScheduleReminder = async (seconds: number, timeLabel: string) => {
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

  const handlePurchase = () => {
    if (!selectedVehicle) return;
    if (!user) {
      setShowAuthPrompt(true);
      return;
    }

    router.push({
      pathname: "/checkout",
      params: { vehicleId: selectedVehicle.id },
    });
  };

  if (selectedVehicle) {
    return (
      <View style={styles.container}>
        <Pressable
          accessibilityRole="button"
          onPress={returnToCatalog}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>‹ Kembali ke katalog</Text>
        </Pressable>
        <Text style={styles.vehicleDetailTitle}>{selectedVehicle.name}</Text>
        <Text style={styles.vehicleDetailBrand}>
          {selectedVehicle.brand} · {selectedVehicle.showroomName}
          {selectedVehicle.showroomCity
            ? `, ${selectedVehicle.showroomCity}`
            : ""}
        </Text>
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
          onPress={handlePurchase}
          style={styles.orderButton}
        >
          <Text style={styles.orderButtonText}>
            {user ? "Beli dan pilih lokasi antar" : "Beli kendaraan"}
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
                    void handleScheduleReminder(option.seconds, option.message)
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
        {showAuthPrompt ? (
          <View style={styles.authOverlay}>
            <View style={styles.authPrompt}>
              <Text style={styles.authPromptEyebrow}>LANJUTKAN PEMBELIAN</Text>
              <Text style={styles.authPromptTitle}>Satu langkah lagi</Text>
              <Text style={styles.authPromptDescription}>
                Masuk atau buat akun untuk mengatur pengantaran kendaraan ini.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/login",
                    params: {
                      next: "checkout",
                      vehicleId: selectedVehicle.id,
                    },
                  })
                }
                style={styles.authPrimaryButton}
              >
                <Text style={styles.authPrimaryButtonText}>Masuk</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/register",
                    params: {
                      next: "checkout",
                      vehicleId: selectedVehicle.id,
                    },
                  })
                }
                style={styles.authSecondaryButton}
              >
                <Text style={styles.authSecondaryButtonText}>Buat akun</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAuthPrompt(false)}
                style={styles.authCancelButton}
              >
                <Text style={styles.authCancelText}>Nanti saja</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  const renderVehicle = ({ item }: { item: Vehicle }) => (
    <View style={styles.card}>
      <View>
        <Image source={{ uri: item.imageUrl }} style={styles.cardImage} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            favoriteIds.includes(item.id)
              ? "Hapus dari favorit"
              : "Tambah ke favorit"
          }
          onPress={() => toggleFavorite(item.id)}
          style={[
            styles.favoriteButton,
            favoriteIds.includes(item.id) && styles.favoriteButtonActive,
          ]}
        >
          <Text style={styles.favoriteButtonText}>
            {favoriteIds.includes(item.id) ? "♥" : "♡"}
          </Text>
        </Pressable>
      </View>
      <View style={styles.cardContent}>
        <View style={styles.titleRow}>
          <View style={styles.titleContainer}>
            <Text style={styles.brand}>{item.brand}</Text>
            <Text style={styles.vehicleName}>{item.name}</Text>
            {item.showroomId ? (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  router.push({
                    pathname: "/store",
                    params: { showroomId: item.showroomId ?? "" },
                  })
                }
              >
                <Text style={styles.showroomName} numberOfLines={1}>
                  {item.showroomName}
                  {item.showroomCity ? ` · ${item.showroomCity}` : ""}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.showroomName} numberOfLines={1}>
                {item.showroomName}
              </Text>
            )}
          </View>
          <Text style={styles.typeTag}>{item.type}</Text>
        </View>
        <Text style={styles.description}>{item.description}</Text>
        <Text style={styles.price}>{formatRupiah(item.price)}</Text>
        <View style={styles.cardActions}>
          <Pressable
            style={[
              styles.compareButton,
              compareIds.includes(item.id) && styles.compareButtonActive,
            ]}
            onPress={() => toggleCompare(item.id)}
          >
            <Text
              style={[
                styles.compareButtonText,
                compareIds.includes(item.id) && styles.compareButtonTextActive,
              ]}
            >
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

  const renderCategoryFilters = (compact = false) => (
    <View style={compact ? styles.compactFilterRow : styles.filterRow}>
      {VEHICLE_CATEGORIES.map(({ type, label }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kategori ${label}`}
          accessibilityState={{ selected: selectedType === type }}
          key={type}
          onPress={() => {
            setSelectedType(type);
            void playSelectionFeedback();
          }}
          style={[
            compact ? styles.compactFilterButton : styles.filterButton,
            selectedType === type &&
              (compact
                ? styles.compactFilterButtonActive
                : styles.activeFilterButton),
          ]}
        >
          {compact ? (
            <Text style={styles.compactFilterLabel}>{label}</Text>
          ) : (
            <Text
              style={[
                styles.filterText,
                selectedType === type && styles.activeFilterText,
              ]}
            >
              {label}
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );

  const catalogHeader = (
    <View>
      <View style={styles.accountRow}>
        <View style={styles.brandLockup}>
          <View style={styles.brandMark}>
            <Image
              accessibilityLabel="Garasi Prime"
              source={require("@/assets/images/garasi-prime-mark.png")}
              style={styles.brandMarkImage}
            />
          </View>
          <View>
            <Text style={styles.brandName}>Garasi Prime</Text>
            <Text style={styles.accountEmail}>
              {user?.email ?? "Marketplace kendaraan"}
            </Text>
          </View>
        </View>
        <View style={styles.accountActions}>
          <Pressable
            accessibilityLabel={
              mode === "dark" ? "Ubah ke tema terang" : "Ubah ke tema gelap"
            }
            accessibilityRole="button"
            onPress={toggleTheme}
            style={styles.themeToggleButton}
          >
            <Text style={styles.themeToggleText}>
              {mode === "dark" ? "☀" : "☾"}
            </Text>
          </Pressable>
          {user && role === "admin" ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/admin")}
              style={styles.dashboardButton}
            >
              <Text style={styles.dashboardButtonText}>Admin</Text>
            </Pressable>
          ) : null}
          {user && role !== "admin" ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/dashboard")}
              style={styles.dashboardButton}
            >
              <Text style={styles.dashboardButtonText}>Akun</Text>
            </Pressable>
          ) : null}
          {user ? (
            <Pressable
              accessibilityRole="button"
              disabled={isSigningOut}
              onPress={handleSignOut}
              style={styles.signOutButton}
            >
              {isSigningOut ? (
                <BrandActivityIndicator color="#b91c1c" size="small" />
              ) : (
                <Text style={styles.signOutText}>Keluar</Text>
              )}
            </Pressable>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/login")}
                style={styles.signInButton}
              >
                <Text style={styles.signInButtonText}>Masuk</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/register")}
                style={styles.registerButton}
              >
                <Text style={styles.registerButtonText}>Daftar</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
      <View style={styles.hero}>
        <View style={styles.heroAccent} />
        <Text style={styles.eyebrow}>PILIHAN KENDARAAN TERPERCAYA</Text>
        <Text style={styles.title}>
          Temukan kendaraan{"\n"}untuk perjalananmu.
        </Text>
        <Text style={styles.subtitle}>
          Jelajahi mobil dan motor pilihan dalam satu tempat.
        </Text>
      </View>
      <TextInput
        ref={searchInputRef}
        accessibilityLabel="Cari kendaraan"
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={rememberSearch}
        placeholder="Cari merek, model, atau tipe kendaraan"
        placeholderTextColor={palette.muted}
        style={styles.searchInput}
        returnKeyType="search"
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/showrooms")}
        style={styles.showroomDiscoveryButton}
      >
        <View style={styles.showroomDiscoveryCopy}>
          <Text style={styles.showroomDiscoveryTitle}>Cari showroom</Text>
          <Text style={styles.showroomDiscoveryDescription}>
            Jelajahi toko terbaru dan stok kendaraan yang mereka kelola.
          </Text>
        </View>
        <Text style={styles.showroomDiscoveryArrow}>›</Text>
      </Pressable>
      {searchHistory.length ? (
        <View style={styles.historyRow}>
          {searchHistory.map((term) => (
            <Pressable
              key={term}
              onPress={() => setSearch(term)}
              style={styles.historyChip}
            >
              <Text style={styles.historyText}>{term}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {apiError ? <Text style={styles.errorText}>{apiError}</Text> : null}
      {apiNotice ? <Text style={styles.noticeText}>{apiNotice}</Text> : null}

      {renderCategoryFilters()}

      <View style={styles.utilityRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowFavoritesOnly((current) => !current)}
          style={[
            styles.utilityButton,
            showFavoritesOnly && styles.utilityButtonActive,
          ]}
        >
          <Text
            style={[
              styles.utilityText,
              showFavoritesOnly && styles.utilityTextActive,
            ]}
          >
            {showFavoritesOnly ? "♥ Favorit" : "♡ Favorit"}
          </Text>
        </Pressable>
        <ScrollView
          horizontal
          style={styles.sortScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortOptions}
        >
          {(
            [
              ["recommended", "Unggulan"],
              ["priceAsc", "Harga naik"],
              ["priceDesc", "Harga turun"],
              ["name", "Nama"],
            ] as const
          ).map(([value, label]) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: sortBy === value }}
              key={value}
              onPress={() => setSortBy(value)}
              style={[
                styles.sortButton,
                sortBy === value && styles.sortButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.sortText,
                  sortBy === value && styles.sortTextActive,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <View style={styles.resultsHeading}>
        <Text style={styles.sectionTitle}>Kendaraan pilihan</Text>
        <Text style={styles.resultCount}>
          {isLoadingVehicles
            ? "Memuat..."
            : `≈ ${totalVehicles.toLocaleString("id-ID")} tersedia`}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        ref={listRef}
        data={displayedVehicles}
        keyExtractor={(item) => item.id}
        renderItem={renderVehicle}
        ListHeaderComponent={catalogHeader}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => {
          const shouldShow = event.nativeEvent.contentOffset.y > 220;
          setShowCompactFilters(shouldShow);
        }}
        scrollEventThrottle={16}
        key={`catalog-${columnCount}`}
        numColumns={columnCount}
        columnWrapperStyle={columnCount > 1 ? styles.cardGridRow : undefined}
        onEndReached={() => {
          const offset = catalogVehicles.length;
          if (isLoadingVehicles || isLoadingMore || !hasMoreVehicles) {
            return;
          }

          void loadVehicles({ reset: false, offset, selectedType, search, sortBy });
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isLoadingVehicles ? (
            <BrandActivityIndicator
              color={palette.goldDeep}
              size="large"
              style={styles.loading}
            />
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
            <BrandActivityIndicator
              color={palette.goldDeep}
              size="small"
              style={styles.loadingMore}
            />
          ) : undefined
        }
      />
      {showCompactFilters ? (
        <View style={styles.stickyFilterBar}>
          {renderCategoryFilters(true)}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cari kendaraan"
            onPress={focusCatalogSearch}
            style={styles.stickySearchButton}
          >
            <Text style={styles.stickySearchText}>Cari</Text>
          </Pressable>
        </View>
      ) : null}
      {compareIds.length > 0 ? (
        <View style={styles.compareBar}>
          <Text style={styles.compareBarText}>
            {compareIds.length}/2 kendaraan dipilih
          </Text>
          <Pressable
            onPress={() => setCompareIds([])}
            style={styles.clearCompareButton}
          >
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
              <Text style={styles.compareModalTitle}>
                Perbandingan kendaraan
              </Text>
              <Pressable onPress={() => setShowCompare(false)}>
                <Text style={styles.compareCloseText}>Tutup</Text>
              </Pressable>
            </View>
            <View style={styles.compareColumns}>
              {comparedVehicles.map((item) => (
                <View key={item.id} style={styles.compareColumn}>
                  <Text style={styles.compareVehicleName}>{item.name}</Text>
                  <Text style={styles.compareVehicleBrand}>{item.brand}</Text>
                  <Text style={styles.compareValue}>
                    {formatRupiah(item.price)}
                  </Text>
                  <Text style={styles.compareLabel}>Jenis</Text>
                  <Text style={styles.compareValue}>{item.type}</Text>
                  <Text style={styles.compareLabel}>Deskripsi</Text>
                  <Text style={styles.compareDescription}>
                    {item.description}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    flex: 1,
    alignSelf: "center",
    backgroundColor: palette.cream,
    paddingTop: 16,
    paddingHorizontal: 16,
    width: "100%",
    maxWidth: 900,
  },
  hero: {
    backgroundColor: palette.ink,
    borderRadius: 24,
    marginBottom: 18,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingVertical: 26,
  },
  heroAccent: {
    backgroundColor: palette.gold,
    borderRadius: 999,
    height: 88,
    opacity: 0.16,
    position: "absolute",
    right: -20,
    top: -28,
    width: 88,
  },
  accountRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  brandLockup: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  accountActions: {
    flexDirection: "row",
    gap: 8,
  },
  themeToggleButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  themeToggleText: {
    color: palette.goldDeep,
    fontSize: 18,
    fontWeight: "900",
  },
  brandMark: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 14,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  brandMarkImage: {
    height: 36,
    width: 36,
  },
  brandName: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  accountEmail: {
    color: palette.muted,
    fontSize: 11,
    marginTop: 2,
  },
  dashboardButton: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dashboardButtonText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "800",
  },
  signInButton: {
    borderColor: palette.line,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  signInButtonText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "800",
  },
  registerButton: {
    backgroundColor: palette.gold,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  registerButtonText: {
    color: palette.ink,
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
    color: palette.danger,
    fontSize: 13,
    fontWeight: "800",
  },
  eyebrow: {
    color: palette.gold,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  title: {
    color: palette.onInk,
    fontSize: 32,
    fontWeight: "800",
    lineHeight: 34,
  },
  subtitle: {
    color: palette.onInkMuted,
    fontSize: 15,
    marginTop: 8,
    marginBottom: 0,
  },
  searchInput: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    color: palette.text,
    fontSize: 15,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: palette.ink,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  showroomDiscoveryButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  showroomDiscoveryCopy: { flex: 1, paddingRight: 12 },
  showroomDiscoveryTitle: { color: palette.text, fontSize: 14, fontWeight: "800" },
  showroomDiscoveryDescription: { color: palette.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  showroomDiscoveryArrow: { color: palette.goldDeep, fontSize: 26, fontWeight: "800" },
  errorText: {
    color: palette.danger,
    backgroundColor: palette.dangerSoft,
    borderRadius: 10,
    fontSize: 13,
    marginVertical: 8,
    padding: 10,
  },
  noticeText: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
    borderRadius: 10,
    borderWidth: 1,
    color: palette.goldDeep,
    fontSize: 12,
    lineHeight: 18,
    marginVertical: 8,
    padding: 10,
  },
  filterRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
    marginTop: 20,
  },
  compactFilterRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  compactFilterButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 14,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    minWidth: 62,
    paddingHorizontal: 12,
  },
  compactFilterButtonActive: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
  },
  compactFilterLabel: {
    color: palette.text,
    fontSize: 12,
    fontWeight: "800",
  },
  stickyFilterBar: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.97)",
    borderColor: palette.line,
    borderRadius: 20,
    borderWidth: 1,
    elevation: 10,
    flexDirection: "row",
    gap: 10,
    left: 0,
    padding: 7,
    position: "absolute",
    right: 0,
    top: 18,
    zIndex: 20,
  },
  stickySearchButton: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 14,
    justifyContent: "center",
    marginLeft: "auto",
    minHeight: 44,
    minWidth: 62,
    paddingHorizontal: 12,
  },
  stickySearchText: {
    color: palette.onInk,
    fontSize: 13,
    fontWeight: "800",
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
    color: palette.muted,
    fontSize: 12,
  },
  utilityRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  sortOptions: {
    alignItems: "center",
    gap: 7,
    paddingRight: 4,
  },
  sortScroll: {
    flex: 1,
  },
  utilityButton: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  utilityButtonActive: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
  },
  utilityText: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  utilityTextActive: {
    color: palette.danger,
  },
  sortButton: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  sortButtonActive: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
  },
  sortText: {
    color: palette.muted,
    fontSize: 12,
  },
  sortTextActive: {
    color: palette.goldDeep,
    fontWeight: "800",
  },
  filterButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  activeFilterButton: {
    backgroundColor: palette.ink,
    borderColor: palette.ink,
  },
  filterText: {
    color: palette.muted,
    fontWeight: "600",
  },
  activeFilterText: {
    color: palette.onInk,
  },
  list: {
    paddingBottom: 112,
  },
  resultsHeading: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 4,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  resultCount: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  cardGridRow: {
    gap: 12,
  },
  loading: {
    marginTop: 32,
  },
  loadingMore: {
    marginBottom: 24,
  },
  card: {
    flex: 1,
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
    marginHorizontal: 2,
    overflow: "hidden",
    shadowColor: palette.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 16,
    elevation: 4,
  },
  cardImage: {
    backgroundColor: palette.goldSoft,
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
    color: palette.danger,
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
    color: palette.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  showroomName: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 5,
  },
  vehicleName: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 2,
  },
  typeTag: {
    backgroundColor: palette.goldSoft,
    borderRadius: 6,
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  description: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  price: {
    color: palette.goldDeep,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 12,
  },
  detailButton: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 12,
    flex: 1,
    paddingVertical: 12,
  },
  detailButtonText: {
    color: palette.onInk,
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
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  compareButtonActive: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
  },
  compareButtonText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  compareButtonTextActive: {
    color: palette.goldDeep,
  },
  compareBar: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 18,
    bottom: 18,
    flexDirection: "row",
    left: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    position: "absolute",
    right: 16,
  },
  compareBarText: {
    color: palette.onInk,
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  clearCompareButton: {
    marginRight: 8,
  },
  clearCompareText: {
    color: palette.danger,
    fontSize: 12,
    fontWeight: "700",
  },
  compareReadyText: {
    color: palette.gold,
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
  authOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(15,23,42,0.62)",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    padding: 20,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 30,
  },
  authPrompt: {
    backgroundColor: palette.surface,
    borderRadius: 24,
    maxWidth: 420,
    padding: 24,
    width: "100%",
  },
  authPromptEyebrow: {
    color: palette.goldDeep,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  authPromptTitle: {
    color: palette.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 8,
  },
  authPromptDescription: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 18,
    marginTop: 6,
  },
  authPrimaryButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 12,
    paddingVertical: 13,
  },
  authPrimaryButtonText: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: "800",
  },
  authSecondaryButton: {
    alignItems: "center",
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 9,
    paddingVertical: 12,
  },
  authSecondaryButtonText: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
  },
  authCancelButton: {
    alignItems: "center",
    marginTop: 8,
    paddingVertical: 8,
  },
  authCancelText: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  compareModal: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderWidth: 1,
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
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  compareCloseText: {
    color: palette.goldDeep,
    fontSize: 13,
    fontWeight: "800",
  },
  compareColumns: {
    flexDirection: "row",
    gap: 10,
  },
  compareColumn: {
    backgroundColor: palette.cream,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    padding: 12,
  },
  compareVehicleName: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  compareVehicleBrand: {
    color: palette.muted,
    fontSize: 12,
    marginTop: 2,
  },
  compareLabel: {
    color: palette.muted,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 12,
  },
  compareValue: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 3,
  },
  compareDescription: {
    color: palette.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  emptyContainer: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  emptyTitle: { color: palette.text, fontSize: 18, fontWeight: "800" },
  emptyText: {
    color: palette.muted,
    lineHeight: 20,
    marginTop: 6,
    textAlign: "center",
  },
  emptyAction: {
    backgroundColor: palette.ink,
    borderRadius: 9,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyActionText: { color: palette.onInk, fontSize: 13, fontWeight: "800" },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 12,
    paddingVertical: 8,
  },
  backButtonText: {
    color: palette.goldDeep,
    fontSize: 14,
    fontWeight: "700",
  },
  vehicleDetailTitle: {
    color: palette.text,
    fontSize: 28,
    fontWeight: "800",
  },
  vehicleDetailBrand: {
    color: palette.muted,
    fontSize: 14,
    marginBottom: 14,
    marginTop: 4,
  },
  reminderSection: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    padding: 14,
  },
  reminderTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  reminderDescription: {
    color: palette.muted,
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
    backgroundColor: palette.goldSoft,
    borderRadius: 8,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  reminderButtonText: {
    color: palette.goldDeep,
    fontSize: 13,
    fontWeight: "700",
  },
  reminderUnavailable: {
    color: palette.muted,
    fontSize: 13,
    marginBottom: 16,
    textAlign: "center",
  },
  orderButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 14,
    marginBottom: 16,
    paddingVertical: 13,
  },
  orderButtonText: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
});
