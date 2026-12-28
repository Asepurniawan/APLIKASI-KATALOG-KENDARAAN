import { useCallback, useEffect, useState, useMemo } from "react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  Alert, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

type VehicleType = "Motor" | "Mobil";
type ListingStatus = "pending" | "approved" | "rejected" | "hidden" | "sold";

interface Showroom {
  id: string;
  name: string;
  city: string;
  logo_url: string | null;
  cover_url: string | null;
}

interface Listing {
  id: string;
  name: string;
  brand: string;
  vehicle_type: VehicleType;
  price: number;
  description: string;
  image_url: string | null;
  listing_status: ListingStatus;
}

interface ListingForm {
  id: string;
  name: string;
  brand: string;
  vehicle_type: VehicleType;
  price: string;
  description: string;
  image_url: string;
}

const emptyForm: ListingForm = {
  id: "",
  name: "",
  brand: "",
  vehicle_type: "Mobil",
  price: "",
  description: "",
  image_url: "",
};

const listingStatusLabel: Record<ListingStatus, string> = {
  pending: "Menunggu moderasi",
  approved: "Tampil di marketplace",
  rejected: "Ditolak admin",
  hidden: "Disembunyikan",
  sold: "Terjual",
};

const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

export default function SellerScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { user } = useAuth();
  const [showroom, setShowroom] = useState<Showroom | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [form, setForm] = useState<ListingForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingStoreImage, setIsUploadingStoreImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [storeImageMessage, setStoreImageMessage] = useState("");

  const loadSellerData = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMessage("");

    const showroomResult = await supabase
      .from("showrooms")
      .select("id,name,city,logo_url,cover_url")
      .eq("owner_id", user.id)
      .eq("status", "approved")
      .maybeSingle();
    if (showroomResult.error) {
      setErrorMessage(
        `Gagal memuat showroom: ${showroomResult.error.message}`,
      );
      setShowroom(null);
      setListings([]);
      setIsLoading(false);
      return;
    }
    if (!showroomResult.data) {
      setShowroom(null);
      setListings([]);
      setIsLoading(false);
      return;
    }

    const nextShowroom = showroomResult.data as Showroom;
    setShowroom(nextShowroom);
    const listingResult = await supabase
      .from("vehicles")
      .select(
        "id,name,brand,vehicle_type,price,description,image_url,listing_status",
      )
      .eq("showroom_id", nextShowroom.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (listingResult.error) {
      setErrorMessage(
        `Gagal memuat listing kendaraan: ${listingResult.error.message}`,
      );
    } else {
      setListings((listingResult.data ?? []) as Listing[]);
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSellerData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSellerData]);

  const updateField = <K extends keyof ListingForm>(
    key: K,
    value: ListingForm[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSuccessMessage("");
  };

  const resetForm = () => setForm(emptyForm);

  const uploadStoreImage = async (assetType: "logo" | "cover") => {
    if (!showroom || !user || isUploadingStoreImage) return;

    setIsUploadingStoreImage(true);
    setStoreImageMessage("");
    const assetLabel = assetType === "logo" ? "Logo" : "Sampul profil";
    try {
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          throw new Error("Izinkan akses foto untuk memilih logo showroom.");
        }
      }

      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: assetType === "logo" ? [1, 1] : [16, 9],
        quality: 0.82,
      });
      if (selection.canceled) return;

      const asset = selection.assets[0];
      if (!asset) throw new Error("Foto logo tidak dapat dibaca.");
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        throw new Error("Ukuran logo maksimal 5 MB.");
      }

      const contentType =
        asset.mimeType === "image/jpg"
          ? "image/jpeg"
          : asset.mimeType ?? "image/jpeg";
      if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
        throw new Error(
          `${assetLabel} harus berformat JPG, PNG, atau WebP.`,
        );
      }

      const response = await fetch(asset.uri);
      const imageBlob = await response.blob();
      if (!imageBlob.size || imageBlob.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran logo harus lebih dari 0 dan maksimal 5 MB.");
      }

      const objectPath = `${user.id}/${assetType}`;
      const { error: uploadError } = await supabase.storage
        .from("showroom-logos")
        .upload(objectPath, imageBlob, {
          cacheControl: "3600",
          contentType,
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("showroom-logos")
        .getPublicUrl(objectPath);
      const column = assetType === "logo" ? "logo_url" : "cover_url";
      const { error: updateError } = await supabase
        .from("showrooms")
        .update({ [column]: data.publicUrl })
        .eq("id", showroom.id);
      if (updateError) throw updateError;

      setShowroom((current) =>
        current ? { ...current, [column]: data.publicUrl } : current,
      );
      setStoreImageMessage(`${assetLabel} toko berhasil diperbarui.`);
    } catch (error) {
      setStoreImageMessage(
        error instanceof Error
          ? `${assetLabel} gagal diperbarui: ${error.message}`
          : `${assetLabel} gagal diperbarui. Silakan coba lagi.`,
      );
    } finally {
      setIsUploadingStoreImage(false);
    }
  };

  const saveListing = async () => {
    if (!showroom || isSaving) return;
    const price = Number(form.price);
    if (
      !form.name.trim() ||
      !form.brand.trim() ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      form.description.trim().length < 10
    ) {
      setErrorMessage(
        "Isi nama, merek, deskripsi minimal 10 karakter, dan harga yang valid.",
      );
      return;
    }

    setIsSaving(true);
    setErrorMessage("");
    setSuccessMessage("");
    const details = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      vehicle_type: form.vehicle_type,
      price,
      description: form.description.trim(),
      image_url: form.image_url.trim() || null,
    };
    const result = form.id
      ? await supabase.from("vehicles").update(details).eq("id", form.id)
      : await supabase.from("vehicles").insert({
          ...details,
          showroom_id: showroom.id,
          listing_status: "pending",
        });

    if (result.error) {
      setErrorMessage(`Listing gagal disimpan: ${result.error.message}`);
    } else {
      setSuccessMessage(
        form.id
          ? "Perubahan listing berhasil disimpan."
          : "Kendaraan dikirim ke admin untuk moderasi.",
      );
      resetForm();
      await loadSellerData();
    }
    setIsSaving(false);
  };

  const editListing = (listing: Listing) => {
    setForm({
      id: listing.id,
      name: listing.name,
      brand: listing.brand,
      vehicle_type: listing.vehicle_type,
      price: String(listing.price),
      description: listing.description,
      image_url: listing.image_url ?? "",
    });
    setSuccessMessage("");
    setErrorMessage("");
  };

  const deleteListing = (listing: Listing) => {
    Alert.alert("Hapus kendaraan?", listing.name, [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase
            .from("vehicles")
            .delete()
            .eq("id", listing.id);
          if (error) {
            setErrorMessage(`Kendaraan gagal dihapus: ${error.message}`);
          } else {
            if (form.id === listing.id) resetForm();
            await loadSellerData();
          }
        },
      },
    ]);
  };

  const renderListing = ({ item }: { item: Listing }) => (
    <View style={styles.listingCard}>
      <View style={styles.listingHeader}>
        <View style={styles.listingInfo}>
          <Text style={styles.listingName}>{item.name}</Text>
          <Text style={styles.muted}>
            {item.brand} · {item.vehicle_type}
          </Text>
        </View>
        <Text
          style={[
            styles.statusBadge,
            item.listing_status === "approved" && styles.approvedBadge,
            item.listing_status === "rejected" && styles.rejectedBadge,
          ]}
        >
          {listingStatusLabel[item.listing_status]}
        </Text>
      </View>
      <Text style={styles.price}>{formatRupiah(item.price)}</Text>
      {item.listing_status !== "sold" ? (
        <View style={styles.listingActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => editListing(item)}
            style={styles.outlineButton}
          >
            <Text style={styles.outlineButtonText}>Edit</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => deleteListing(item)}
            style={styles.deleteButton}
          >
            <Text style={styles.deleteButtonText}>Hapus</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.center}>
        <BrandActivityIndicator color={palette.goldDeep} size="large" />
      </View>
    );
  }

  if (!showroom) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Showroom belum tersedia</Text>
        <Text style={styles.muted}>
          Pengelolaan kendaraan terbuka setelah admin menyetujui pengajuan Anda.
        </Text>
        {errorMessage ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {errorMessage}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/showroom-application")}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Ajukan showroom</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={listings}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={
        <View style={styles.emptyCard}>
          <Text style={styles.listingName}>Belum ada kendaraan</Text>
          <Text style={styles.muted}>
            Tambahkan listing pertama untuk mulai berjualan di marketplace.
          </Text>
        </View>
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
          <View style={styles.coverPreview}>
            {showroom.cover_url ? (
              <Image
                accessibilityLabel={`Sampul ${showroom.name}`}
                contentFit="cover"
                source={{ uri: showroom.cover_url }}
                style={styles.coverImage}
              />
            ) : (
              <View style={styles.coverPlaceholder}>
                <Text style={styles.coverPlaceholderText}>
                  Tambahkan sampul untuk mempercantik profil toko
                </Text>
              </View>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={isUploadingStoreImage}
            onPress={() => void uploadStoreImage("cover")}
            style={[styles.coverButton, isUploadingStoreImage && styles.disabledButton]}
          >
            {isUploadingStoreImage ? (
              <BrandActivityIndicator color={palette.ink} />
            ) : (
              <Text style={styles.primaryButtonText}>
                {showroom.cover_url ? "Ganti sampul profil" : "Tambah sampul profil"}
              </Text>
            )}
          </Pressable>
          <View style={styles.logoRow}>
            {showroom.logo_url ? (
              <Image
                accessibilityLabel={`Logo ${showroom.name}`}
                contentFit="cover"
                source={{ uri: showroom.logo_url }}
                style={styles.storeLogo}
              />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Text style={styles.logoPlaceholderText}>GP</Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={isUploadingStoreImage}
              onPress={() => void uploadStoreImage("logo")}
              style={[styles.logoButton, isUploadingStoreImage && styles.disabledButton]}
            >
              {isUploadingStoreImage ? (
                <BrandActivityIndicator color={palette.ink} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {showroom.logo_url ? "Ganti logo toko" : "Tambah logo toko"}
                </Text>
              )}
            </Pressable>
          </View>
          {storeImageMessage ? (
            <Text
              accessibilityRole="alert"
              style={
                storeImageMessage.includes("gagal")
                  ? styles.errorText
                  : styles.successText
              }
            >
              {storeImageMessage}
            </Text>
          ) : null}
          <Text style={styles.eyebrow}>PUSAT PENJUAL</Text>
          <Text style={styles.title}>{showroom.name}</Text>
          <Text style={styles.muted}>{showroom.city}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/store",
                params: { showroomId: showroom.id },
              })
            }
            style={styles.previewButton}
          >
            <Text style={styles.outlineButtonText}>Pratinjau halaman toko</Text>
          </Pressable>
          <View style={styles.form}>
            <Text style={styles.sectionTitle}>
              {form.id ? "Edit kendaraan" : "Tambah kendaraan"}
            </Text>
            <TextInput
              maxLength={120}
              onChangeText={(value) => updateField("name", value)}
              placeholder="Nama kendaraan"
              placeholderTextColor={palette.muted}
              style={styles.input}
              value={form.name}
            />
            <TextInput
              maxLength={80}
              onChangeText={(value) => updateField("brand", value)}
              placeholder="Merek"
              placeholderTextColor={palette.muted}
              style={styles.input}
              value={form.brand}
            />
            <View style={styles.typeOptions}>
              {(["Mobil", "Motor"] as const).map((type) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: form.vehicle_type === type }}
                  key={type}
                  onPress={() => updateField("vehicle_type", type)}
                  style={[
                    styles.typeButton,
                    form.vehicle_type === type && styles.typeButtonSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      form.vehicle_type === type && styles.typeButtonTextSelected,
                    ]}
                  >
                    {type}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              keyboardType="numeric"
              onChangeText={(value) => updateField("price", value)}
              placeholder="Harga dalam rupiah"
              placeholderTextColor={palette.muted}
              style={styles.input}
              value={form.price}
            />
            <TextInput
              maxLength={2000}
              multiline
              onChangeText={(value) => updateField("description", value)}
              placeholder="Deskripsi kondisi dan spesifikasi"
              placeholderTextColor={palette.muted}
              style={[styles.input, styles.multiline]}
              textAlignVertical="top"
              value={form.description}
            />
            <TextInput
              autoCapitalize="none"
              keyboardType="url"
              onChangeText={(value) => updateField("image_url", value)}
              placeholder="URL foto kendaraan (opsional)"
              placeholderTextColor={palette.muted}
              style={styles.input}
              value={form.image_url}
            />
            {errorMessage ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {errorMessage}
              </Text>
            ) : null}
            {successMessage ? (
              <Text style={styles.successText}>{successMessage}</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={() => void saveListing()}
              style={[styles.primaryButton, isSaving && styles.disabledButton]}
            >
              {isSaving ? (
                <BrandActivityIndicator color={palette.ink} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {form.id ? "Simpan perubahan" : "Kirim untuk ditinjau"}
                </Text>
              )}
            </Pressable>
            {form.id ? (
              <Pressable
                accessibilityRole="button"
                onPress={resetForm}
                style={styles.cancelButton}
              >
                <Text style={styles.outlineButtonText}>Batal edit</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.sectionTitle}>Listing showroom</Text>
        </View>
      }
      renderItem={renderListing}
      style={styles.container}
    />
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.cream },
  content: {
    alignSelf: "center",
    gap: 12,
    maxWidth: 780,
    padding: 18,
    paddingBottom: 44,
    width: "100%",
  },
  center: {
    alignItems: "center",
    backgroundColor: palette.cream,
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  backButton: { alignSelf: "flex-start", paddingVertical: 6 },
  backText: { color: palette.goldDeep, fontWeight: "800" },
  coverPreview: {
    backgroundColor: palette.ink,
    borderRadius: 16,
    height: 150,
    marginTop: 8,
    overflow: "hidden",
  },
  coverImage: { height: "100%", width: "100%" },
  coverPlaceholder: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  coverPlaceholderText: {
    color: palette.onInkMuted,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  coverButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 10,
    justifyContent: "center",
    marginTop: 8,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  logoRow: { alignItems: "center", flexDirection: "row", gap: 12, marginTop: 12 },
  storeLogo: { backgroundColor: palette.goldSoft, borderRadius: 16, height: 68, width: 68 },
  logoPlaceholder: { alignItems: "center", backgroundColor: palette.ink, borderRadius: 16, height: 68, justifyContent: "center", width: 68 },
  logoPlaceholderText: { color: palette.gold, fontSize: 18, fontWeight: "900" },
  logoButton: { alignItems: "center", backgroundColor: palette.gold, borderRadius: 10, flex: 1, justifyContent: "center", minHeight: 44, paddingHorizontal: 14, paddingVertical: 10 },
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginTop: 8,
  },
  title: {
    color: palette.text,
    fontSize: 27,
    fontWeight: "900",
    marginTop: 4,
  },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  form: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 20,
    borderWidth: 1,
    marginVertical: 18,
    padding: 16,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 10,
    marginTop: 10,
  },
  input: {
    backgroundColor: palette.cream,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.text,
    marginTop: 9,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  multiline: { minHeight: 96, paddingTop: 12 },
  typeOptions: { flexDirection: "row", gap: 8, marginTop: 10 },
  typeButton: {
    alignItems: "center",
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 10,
  },
  typeButtonSelected: {
    backgroundColor: palette.goldSoft,
    borderColor: palette.gold,
  },
  typeButtonText: { color: palette.muted, fontWeight: "700" },
  typeButtonTextSelected: { color: palette.goldDeep, fontWeight: "900" },
  primaryButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 13,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: palette.ink, fontWeight: "900" },
  disabledButton: { opacity: 0.65 },
  cancelButton: { alignItems: "center", paddingVertical: 12 },
  outlineButton: {
    alignItems: "center",
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  previewButton: {
    alignItems: "flex-start",
    alignSelf: "flex-start",
    borderColor: palette.line,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  outlineButtonText: { color: palette.text, fontWeight: "800" },
  errorText: { color: palette.danger, fontSize: 13, lineHeight: 19, marginTop: 10 },
  successText: { color: palette.success, fontSize: 13, lineHeight: 19, marginTop: 10 },
  listingCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  listingHeader: { alignItems: "flex-start", flexDirection: "row", gap: 8 },
  listingInfo: { flex: 1 },
  listingName: { color: palette.text, fontSize: 16, fontWeight: "900" },
  statusBadge: {
    backgroundColor: palette.goldSoft,
    borderRadius: 999,
    color: palette.goldDeep,
    fontSize: 10,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  approvedBadge: { backgroundColor: palette.successSoft, color: palette.success },
  rejectedBadge: { backgroundColor: palette.dangerSoft, color: palette.danger },
  price: { color: palette.goldDeep, fontSize: 16, fontWeight: "900", marginTop: 10 },
  listingActions: { flexDirection: "row", gap: 8, marginTop: 12 },
  deleteButton: {
    alignItems: "center",
    borderColor: "#fecaca",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  deleteButtonText: { color: palette.danger, fontWeight: "800" },
  emptyCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
});
