import { useEffect, useState, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { supabase } from "@/lib/supabase";

interface Showroom {
  id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  description: string;
  logo_url: string | null;
  cover_url: string | null;
}

interface StoreVehicle {
  id: string;
  name: string;
  brand: string;
  vehicle_type: "Motor" | "Mobil";
  price: number;
  image_url: string | null;
}

const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

export default function StoreScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { showroomId } = useLocalSearchParams<{ showroomId?: string }>();
  const [showroom, setShowroom] = useState<Showroom | null>(null);
  const [vehicles, setVehicles] = useState<StoreVehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;
    const loadStore = async () => {
      if (typeof showroomId !== "string" || !showroomId) {
        setErrorMessage("Showroom tidak ditemukan.");
        setIsLoading(false);
        return;
      }

      const { data: showroomData, error: showroomError } = await supabase
        .from("showrooms")
        .select("id,name,phone,address,city,description,logo_url,cover_url")
        .eq("id", showroomId)
        .eq("status", "approved")
        .maybeSingle();
      if (!isMounted) return;
      if (showroomError) {
        setErrorMessage(`Gagal memuat showroom: ${showroomError.message}`);
        setIsLoading(false);
        return;
      }
      if (!showroomData) {
        setErrorMessage("Showroom belum tersedia di marketplace.");
        setIsLoading(false);
        return;
      }

      setShowroom(showroomData as Showroom);
      const { data: listingData, error: listingError } = await supabase
        .from("vehicles")
        .select("id,name,brand,vehicle_type,price,image_url")
        .eq("showroom_id", showroomId)
        .eq("listing_status", "approved")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!isMounted) return;
      if (listingError) {
        setErrorMessage(`Gagal memuat kendaraan: ${listingError.message}`);
      } else {
        setVehicles((listingData ?? []) as StoreVehicle[]);
      }
      setIsLoading(false);
    };

    void loadStore();
    return () => {
      isMounted = false;
    };
  }, [showroomId]);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <BrandActivityIndicator color={palette.goldDeep} size="large" />
      </View>
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={vehicles}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={
        !errorMessage ? (
          <View style={styles.emptyCard}>
            <Text style={styles.vehicleTitle}>Belum ada kendaraan tersedia.</Text>
            <Text style={styles.muted}>
              Showroom ini belum memiliki listing yang disetujui.
            </Text>
          </View>
        ) : (
          <View />
        )
      }
      ListHeaderComponent={
        <View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Text style={styles.backText}>‹ Kembali</Text>
          </Pressable>
          {showroom ? (
            <View style={styles.storeCard}>
              <View style={styles.storeHero}>
                {showroom.cover_url ? (
                  <Image
                    accessibilityLabel={`Sampul ${showroom.name}`}
                    contentFit="cover"
                    source={{ uri: showroom.cover_url }}
                    style={styles.coverImage}
                  />
                ) : null}
                <View style={styles.coverOverlay} />
                <View style={styles.storeBrandRow}>
                  {showroom.logo_url ? (
                    <Image
                      accessibilityLabel={`Logo ${showroom.name}`}
                      contentFit="cover"
                      source={{ uri: showroom.logo_url }}
                      style={styles.storeLogo}
                    />
                  ) : (
                    <View style={styles.storeLogoPlaceholder}>
                      <Text style={styles.placeholderText}>GP</Text>
                    </View>
                  )}
                  <View style={styles.storeBrandCopy}>
                    <Text style={styles.eyebrow}>SHOWROOM MITRA</Text>
                    <Text style={styles.title}>{showroom.name}</Text>
                    <Text style={styles.heroCity}>{showroom.city}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.storeProfileDetails}>
                <Text style={styles.description}>{showroom.description}</Text>
                <Text style={styles.storeDetail}>{showroom.address}</Text>
                <Text style={styles.storeDetail}>WhatsApp: {showroom.phone}</Text>
              </View>
            </View>
          ) : null}
          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
          ) : (
            <Text style={styles.sectionTitle}>Kendaraan showroom</Text>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.vehicleCard}>
          {item.image_url ? (
            <Image
              accessibilityLabel={`Foto ${item.name}`}
              source={{ uri: item.image_url }}
              style={styles.vehicleImage}
            />
          ) : (
            <View style={styles.vehicleImagePlaceholder}>
              <Text style={styles.placeholderText}>GP</Text>
            </View>
          )}
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleBrand}>
              {item.brand} · {item.vehicle_type}
            </Text>
            <Text style={styles.vehicleTitle}>{item.name}</Text>
            <Text style={styles.price}>{formatRupiah(Number(item.price))}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/",
                  params: { vehicleId: item.id },
                })
              }
              style={styles.detailButton}
            >
              <Text style={styles.detailButtonText}>Lihat kendaraan</Text>
            </Pressable>
          </View>
        </View>
      )}
      style={styles.container}
    />
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: { backgroundColor: palette.cream, flex: 1 },
  content: {
    alignSelf: "center",
    gap: 12,
    maxWidth: 860,
    padding: 18,
    paddingBottom: 44,
    width: "100%",
  },
  center: {
    alignItems: "center",
    backgroundColor: palette.cream,
    flex: 1,
    justifyContent: "center",
  },
  backButton: { alignSelf: "flex-start", paddingVertical: 8 },
  backText: { color: palette.goldDeep, fontWeight: "800" },
  storeCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderWidth: 1,
    borderRadius: 22,
    marginBottom: 14,
    overflow: "hidden",
  },
  storeHero: {
    backgroundColor: palette.ink,
    justifyContent: "flex-end",
    minHeight: 190,
    overflow: "hidden",
    padding: 18,
  },
  coverImage: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  coverOverlay: {
    backgroundColor: "rgba(12, 13, 15, 0.52)",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  storeBrandRow: { alignItems: "center", flexDirection: "row", gap: 14 },
  storeLogo: { backgroundColor: palette.goldSoft, borderRadius: 16, height: 76, width: 76 },
  storeLogoPlaceholder: { alignItems: "center", backgroundColor: "#242321", borderColor: "#55411e", borderRadius: 16, borderWidth: 1, height: 76, justifyContent: "center", width: 76 },
  storeBrandCopy: { flex: 1 },
  eyebrow: {
    color: palette.gold,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  title: { color: palette.onInk, fontSize: 24, fontWeight: "900", marginTop: 7 },
  heroCity: { color: palette.onInkMuted, fontSize: 13, marginTop: 4 },
  storeProfileDetails: { padding: 18 },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  description: { color: palette.text, fontSize: 14, lineHeight: 21 },
  storeDetail: { color: palette.goldDeep, fontSize: 12, fontWeight: "700", marginTop: 9 },
  sectionTitle: { color: palette.text, fontSize: 19, fontWeight: "900", marginBottom: 8 },
  vehicleCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 14,
    padding: 12,
  },
  vehicleImage: {
    backgroundColor: palette.goldSoft,
    borderRadius: 13,
    height: 124,
    width: 132,
  },
  vehicleImagePlaceholder: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 13,
    height: 124,
    justifyContent: "center",
    width: 132,
  },
  placeholderText: { color: palette.gold, fontSize: 20, fontWeight: "900" },
  vehicleInfo: { flex: 1, justifyContent: "center" },
  vehicleBrand: { color: palette.muted, fontSize: 12, fontWeight: "700" },
  vehicleTitle: { color: palette.text, fontSize: 16, fontWeight: "900", marginTop: 4 },
  price: { color: palette.goldDeep, fontSize: 16, fontWeight: "900", marginTop: 7 },
  detailButton: {
    alignSelf: "flex-start",
    backgroundColor: palette.ink,
    borderRadius: 10,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  detailButtonText: { color: palette.gold, fontSize: 12, fontWeight: "900" },
  emptyCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  errorText: { color: palette.danger, fontSize: 14, lineHeight: 20, paddingVertical: 16 },
});
