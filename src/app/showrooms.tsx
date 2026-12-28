import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";
import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/lib/supabase";

interface ShowroomCard {
  id: string;
  name: string;
  city: string;
  description: string;
  logo_url: string | null;
  cover_url: string | null;
  created_at: string;
}

const PAGE_SIZE = 20;

const normalizeShowroomSearch = (value: string) =>
  value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

export default function ShowroomsScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [showrooms, setShowrooms] = useState<ShowroomCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const requestIdRef = useRef(0);
  const requestAbortRef = useRef<AbortController | null>(null);
  const offsetRef = useRef(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(search), 450);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      requestAbortRef.current?.abort();
    },
    [],
  );

  const loadShowrooms = useCallback(
    async (reset: boolean) => {
      if (!reset && loadingMoreRef.current) return;

      const requestId = ++requestIdRef.current;
      const offset = reset ? 0 : offsetRef.current;
      const normalizedSearch = normalizeShowroomSearch(appliedSearch);
      if (normalizedSearch.length === 1) {
        setShowrooms([]);
        setHasMore(false);
        setIsLoading(false);
        setIsLoadingMore(false);
        loadingMoreRef.current = false;
        setErrorMessage("");
        return;
      }

      requestAbortRef.current?.abort();
      const abortController = new AbortController();
      requestAbortRef.current = abortController;
      if (reset) {
        offsetRef.current = 0;
        loadingMoreRef.current = false;
        setIsLoading(true);
        setIsLoadingMore(false);
        setHasMore(true);
      } else {
        loadingMoreRef.current = true;
        setIsLoadingMore(true);
      }
      setErrorMessage("");

      try {
        let query = supabase
          .from("showrooms")
          .select("id,name,city,description,logo_url,cover_url,created_at")
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
          .abortSignal(abortController.signal);

        if (normalizedSearch) {
          query = query.or(
            `name.ilike.%${normalizedSearch}%,city.ilike.%${normalizedSearch}%`,
          );
        }

        const { data, error } = await query;
        if (error) throw error;
        if (requestId !== requestIdRef.current) return;

        const rows = (data ?? []) as ShowroomCard[];
        offsetRef.current = offset + rows.length;
        setShowrooms((current) =>
          reset
            ? rows
            : [
                ...current,
                ...rows.filter(
                  (row) => !current.some((existing) => existing.id === row.id),
                ),
              ],
        );
        setHasMore(rows.length === PAGE_SIZE);
      } catch (error) {
        if (
          requestId !== requestIdRef.current ||
          abortController.signal.aborted
        ) {
          return;
        }
        setErrorMessage(
          `Gagal memuat showroom: ${error instanceof Error ? error.message : "Silakan coba lagi."}`,
        );
      } finally {
        if (requestId === requestIdRef.current) {
          requestAbortRef.current = null;
          setIsLoading(false);
          setIsLoadingMore(false);
          loadingMoreRef.current = false;
        }
      }
    },
    [appliedSearch],
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadShowrooms(true), 0);
    return () => clearTimeout(timer);
  }, [loadShowrooms]);

  const openShowroom = (showroomId: string) => {
    router.push({ pathname: "/store", params: { showroomId } });
  };

  return (
    <View style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={showrooms}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          if (
            search === appliedSearch &&
            !isLoading &&
            !isLoadingMore &&
            hasMore
          ) {
            void loadShowrooms(false);
          }
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isLoading ? (
            <BrandActivityIndicator
              color={palette.goldDeep}
              size="large"
              style={styles.loading}
            />
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {errorMessage ? "Showroom belum berhasil dimuat" : "Showroom belum ditemukan"}
              </Text>
              <Text style={styles.muted}>
                {errorMessage
                  ? "Periksa koneksi Anda, lalu coba muat ulang."
                  : "Coba nama showroom atau kota lain. Hanya showroom yang sudah disetujui yang tampil di marketplace."}
              </Text>
              {errorMessage ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void loadShowrooms(true)}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryButtonText}>Coba lagi</Text>
                </Pressable>
              ) : null}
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
        ListHeaderComponent={
          <View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Text style={styles.backText}>‹ Kembali ke marketplace</Text>
            </Pressable>
            <View style={styles.headingCard}>
              <Text style={styles.eyebrow}>BELANJA DARI TOKO TEPERCAYA</Text>
              <Text style={styles.title}>Temukan showroom</Text>
              <Text style={styles.subtitle}>
                Lihat profil penjual dan kendaraan yang dikelola langsung oleh
                masing-masing showroom.
              </Text>
            </View>
            <TextInput
              accessibilityLabel="Cari showroom berdasarkan nama atau kota"
              autoCapitalize="words"
              onChangeText={(value) => {
                requestIdRef.current += 1;
                requestAbortRef.current?.abort();
                requestAbortRef.current = null;
                loadingMoreRef.current = false;
                setSearch(value);
              }}
              onSubmitEditing={() => setAppliedSearch(search)}
              placeholder="Cari nama showroom atau kota"
              placeholderTextColor={palette.muted}
              returnKeyType="search"
              style={styles.searchInput}
              value={search}
            />
            {errorMessage ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {errorMessage}
              </Text>
            ) : null}
            <View style={styles.resultsHeading}>
              <Text style={styles.sectionTitle}>Showroom terbaru</Text>
              <Text style={styles.resultCount}>
                {isLoading ? "Memuat..." : "Urut dari yang terbaru"}
              </Text>
            </View>
            {normalizeShowroomSearch(search).length === 1 ? (
              <Text style={styles.searchHint}>
                Ketik minimal 2 huruf untuk mencari showroom.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Buka toko ${item.name}`}
            onPress={() => openShowroom(item.id)}
            style={({ pressed }) => [
              styles.showroomCard,
              pressed && styles.cardPressed,
            ]}
          >
            <View style={styles.cover}>
              {item.cover_url ? (
                <Image
                  accessibilityLabel={`Sampul ${item.name}`}
                  contentFit="cover"
                  source={{ uri: item.cover_url }}
                  style={styles.coverImage}
                />
              ) : (
                <View style={styles.coverPlaceholder}>
                  <Text style={styles.coverPlaceholderText}>SHOWROOM</Text>
                </View>
              )}
              <Text style={styles.newBadge}>TERBARU</Text>
            </View>
            <View style={styles.cardBody}>
              {item.logo_url ? (
                <Image
                  accessibilityLabel={`Logo ${item.name}`}
                  contentFit="cover"
                  source={{ uri: item.logo_url }}
                  style={styles.logo}
                />
              ) : (
                <View style={styles.logoPlaceholder}>
                  <Text style={styles.logoInitial}>
                    {item.name.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.cardCopy}>
                <Text numberOfLines={1} style={styles.showroomName}>
                  {item.name}
                </Text>
                <Text numberOfLines={1} style={styles.city}>
                  {item.city}
                </Text>
                <Text numberOfLines={2} style={styles.description}>
                  {item.description}
                </Text>
                <Text style={styles.openStore}>Lihat toko dan kendaraan ›</Text>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) =>
  StyleSheet.create({
    screen: { backgroundColor: palette.cream, flex: 1 },
    listContent: {
      alignSelf: "center",
      gap: 12,
      maxWidth: 860,
      padding: 18,
      paddingBottom: 44,
      width: "100%",
    },
    backButton: { alignSelf: "flex-start", paddingVertical: 7 },
    backText: { color: palette.goldDeep, fontSize: 13, fontWeight: "800" },
    headingCard: {
      backgroundColor: palette.ink,
      borderRadius: 20,
      marginBottom: 14,
      overflow: "hidden",
      padding: 20,
    },
    eyebrow: {
      color: palette.gold,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.1,
    },
    title: { color: palette.onInk, fontSize: 27, fontWeight: "900", marginTop: 8 },
    subtitle: { color: palette.onInkMuted, fontSize: 13, lineHeight: 19, marginTop: 6 },
    searchInput: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: 13,
      borderWidth: 1,
      color: palette.text,
      fontSize: 15,
      minHeight: 50,
      paddingHorizontal: 15,
    },
    errorText: {
      backgroundColor: palette.dangerSoft,
      borderRadius: 10,
      color: palette.danger,
      fontSize: 13,
      lineHeight: 18,
      marginTop: 10,
      padding: 10,
    },
    resultsHeading: {
      alignItems: "baseline",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 2,
      marginTop: 18,
    },
    sectionTitle: { color: palette.text, fontSize: 18, fontWeight: "900" },
    resultCount: { color: palette.muted, fontSize: 12, fontWeight: "700" },
    searchHint: { color: palette.muted, fontSize: 12, marginTop: 7 },
    showroomCard: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: 17,
      borderWidth: 1,
      marginBottom: 2,
      overflow: "hidden",
    },
    cardPressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
    cover: { backgroundColor: palette.ink, height: 140, overflow: "hidden" },
    coverImage: { height: "100%", width: "100%" },
    coverPlaceholder: {
      alignItems: "center",
      flex: 1,
      justifyContent: "center",
    },
    coverPlaceholderText: {
      color: palette.gold,
      fontSize: 14,
      fontWeight: "900",
      letterSpacing: 2,
    },
    newBadge: {
      backgroundColor: palette.gold,
      borderRadius: 7,
      color: palette.ink,
      fontSize: 9,
      fontWeight: "900",
      overflow: "hidden",
      paddingHorizontal: 9,
      paddingVertical: 5,
      position: "absolute",
      right: 10,
      top: 10,
    },
    cardBody: { flexDirection: "row", gap: 12, padding: 14 },
    logo: {
      backgroundColor: palette.goldSoft,
      borderColor: palette.line,
      borderRadius: 13,
      borderWidth: 1,
      height: 54,
      width: 54,
    },
    logoPlaceholder: {
      alignItems: "center",
      backgroundColor: palette.ink,
      borderRadius: 13,
      height: 54,
      justifyContent: "center",
      width: 54,
    },
    logoInitial: { color: palette.gold, fontSize: 20, fontWeight: "900" },
    cardCopy: { flex: 1 },
    showroomName: { color: palette.text, fontSize: 16, fontWeight: "900" },
    city: { color: palette.goldDeep, fontSize: 12, fontWeight: "800", marginTop: 3 },
    description: { color: palette.muted, fontSize: 12, lineHeight: 17, marginTop: 7 },
    openStore: { color: palette.goldDeep, fontSize: 12, fontWeight: "900", marginTop: 9 },
    emptyCard: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: 16,
      borderWidth: 1,
      padding: 18,
    },
    emptyTitle: { color: palette.text, fontSize: 16, fontWeight: "900" },
    retryButton: {
      alignSelf: "flex-start",
      backgroundColor: palette.ink,
      borderRadius: 9,
      marginTop: 12,
      paddingHorizontal: 13,
      paddingVertical: 9,
    },
    retryButtonText: { color: palette.onInk, fontSize: 12, fontWeight: "800" },
    muted: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
    loading: { marginTop: 32 },
    loadingMore: { marginVertical: 20 },
  });
