import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface VehicleSummary {
  id: string;
  name: string;
  brand: string;
  price: number;
  imageUrl: string;
}

interface DeliveryCoordinates {
  latitude: number;
  longitude: number;
}

const formatRupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

function formatAddress(address: Location.LocationGeocodedAddress): string {
  const street = [address.streetNumber, address.street]
    .filter(Boolean)
    .join(" ");
  const parts = [
    address.name,
    street,
    address.district,
    address.subregion,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ].filter((part): part is string => Boolean(part?.trim()));

  return [...new Set(parts)].join(", ");
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  const { user } = useAuth();
  const [vehicle, setVehicle] = useState<VehicleSummary | null>(null);
  const [isLoadingVehicle, setIsLoadingVehicle] = useState(true);
  const [vehicleError, setVehicleError] = useState("");
  const [address, setAddress] = useState("");
  const [coordinates, setCoordinates] =
    useState<DeliveryCoordinates | null>(null);
  const [locationError, setLocationError] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [hasLocationConsent, setHasLocationConsent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [orderId, setOrderId] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadVehicle = async () => {
      if (!vehicleId) {
        setVehicleError("Kendaraan tidak ditemukan.");
        setIsLoadingVehicle(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("vehicles")
          .select("id,name,brand,price,image_url")
          .eq("id", vehicleId)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("Data kendaraan tidak ditemukan.");
        if (!isMounted) return;

        setVehicle({
          id: data.id,
          name: data.name,
          brand: data.brand,
          price: Number(data.price),
          imageUrl: data.image_url || "",
        });
      } catch (error) {
        if (!isMounted) return;
        setVehicleError(
          error instanceof Error
            ? error.message
            : "Gagal memuat data kendaraan.",
        );
      } finally {
        if (isMounted) setIsLoadingVehicle(false);
      }
    };

    void loadVehicle();

    return () => {
      isMounted = false;
    };
  }, [vehicleId]);

  const handleCurrentLocation = async () => {
    if (isLocating) return;

    setIsLocating(true);
    setLocationError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        throw new Error(
          "Izin lokasi ditolak. Anda masih dapat mengisi alamat pengantaran secara manual.",
        );
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const currentCoordinates = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCoordinates(currentCoordinates);
      setAddress("");
      setHasLocationConsent(false);

      try {
        const [geocodedAddress] = await Location.reverseGeocodeAsync(
          currentCoordinates,
        );
        const formattedAddress = geocodedAddress
          ? formatAddress(geocodedAddress)
          : "";

        if (formattedAddress) {
          setAddress(formattedAddress);
          setLocationError("");
        } else {
          setLocationError(
            "Koordinat berhasil didapat, tetapi alamat tidak tersedia. Lengkapi alamat secara manual.",
          );
        }
      } catch (error) {
        setLocationError(
          error instanceof Error
            ? `Koordinat didapat, tetapi alamat gagal ditemukan: ${error.message}`
            : "Koordinat didapat, tetapi alamat gagal ditemukan. Isi alamat secara manual.",
        );
      }
    } catch (error) {
      setLocationError(
        error instanceof Error
          ? error.message
          : "Lokasi tidak dapat diambil. Isi alamat pengantaran secara manual.",
      );
    } finally {
      setIsLocating(false);
    }
  };

  const submitDeliveryRequest = async () => {
    if (!vehicle || !user || isSubmitting) return;

    const normalizedAddress = address.trim();
    if (normalizedAddress.length < 8) {
      setSubmitError("Masukkan alamat pengantaran yang lengkap.");
      return;
    }
    if (!hasLocationConsent) {
      setSubmitError(
        "Setujui pengiriman alamat dan koordinat untuk melanjutkan.",
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    try {
      const { data, error } = await supabase
        .from("delivery_orders")
        .insert({
          user_id: user.id,
          vehicle_id: vehicle.id,
          delivery_address: normalizedAddress,
          delivery_latitude: coordinates?.latitude ?? null,
          delivery_longitude: coordinates?.longitude ?? null,
        })
        .select("id")
        .single();

      if (error) throw error;
      setOrderId(data.id);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Permintaan pengantaran gagal dikirim. Silakan coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const returnToCatalog = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/");
  };

  if (orderId) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.eyebrow}>PERMINTAAN TERKIRIM</Text>
        <Text style={styles.title}>Terima kasih</Text>
        <Text style={styles.bodyText}>
          Permintaan pengantaran {vehicle?.name ?? "kendaraan"} sudah tersimpan
          dan menunggu konfirmasi dealer.
        </Text>
        <Text style={styles.orderReference}>ID: {orderId}</Text>
        <Text style={styles.notice}>
          Ini adalah permintaan pembelian, bukan pembayaran atau konfirmasi
          transaksi.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/")}
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Kembali ke katalog</Text>
        </Pressable>
      </View>
    );
  }

  if (isLoadingVehicle) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator color="#2563eb" size="large" />
      </View>
    );
  }

  if (!vehicle) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>
          {vehicleError || "Kendaraan tidak ditemukan."}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={returnToCatalog}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Kembali ke katalog</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        accessibilityRole="button"
        onPress={returnToCatalog}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Kembali ke detail kendaraan</Text>
      </Pressable>
      <Text style={styles.eyebrow}>PENGANTARAN KENDARAAN</Text>
      <Text style={styles.title}>Alamat pengiriman</Text>
      <View style={styles.vehicleCard}>
        <Text style={styles.vehicleBrand}>{vehicle.brand}</Text>
        <Text style={styles.vehicleName}>{vehicle.name}</Text>
        <Text style={styles.price}>{formatRupiah(vehicle.price)}</Text>
      </View>

      <Text style={styles.sectionTitle}>Tentukan lokasi tujuan</Text>
      <Text style={styles.bodyText}>
        Ambil lokasi perangkat saat ini, lalu periksa dan lengkapi alamat
        sebelum mengirim permintaan.
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={isLocating}
        onPress={() => void handleCurrentLocation()}
        style={[styles.locationButton, isLocating && styles.disabledButton]}
      >
        {isLocating ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.locationButtonText}>Gunakan lokasi saya</Text>
        )}
      </Pressable>
      {coordinates ? (
        <Text style={styles.coordinatesText}>
          Koordinat GPS: {coordinates.latitude.toFixed(5)},{" "}
          {coordinates.longitude.toFixed(5)}
        </Text>
      ) : null}
      {locationError ? (
        <Text style={styles.warningText}>{locationError}</Text>
      ) : null}

      <Text style={styles.inputLabel}>Alamat lengkap dan patokan</Text>
      <TextInput
        accessibilityLabel="Alamat pengantaran"
        multiline
        onChangeText={(value) => {
          setAddress(value);
          setCoordinates(null);
          setHasLocationConsent(false);
          setLocationError("");
        }}
        placeholder="Nama jalan, nomor rumah, kelurahan, kota, dan patokan"
        placeholderTextColor="#94a3b8"
        style={styles.addressInput}
        textAlignVertical="top"
        value={address}
      />
      <Text style={styles.privacyText}>
        Lokasi hanya diambil saat Anda menekan tombol di atas. Alamat dan
        koordinat (jika tersedia) akan disimpan bersama permintaan ini agar
        dealer dapat mengatur pengantaran.
      </Text>

      <View style={styles.consentRow}>
        <Switch
          onValueChange={setHasLocationConsent}
          value={hasLocationConsent}
        />
        <Text style={styles.consentText}>
          Saya menyetujui alamat dan koordinat ini dikirim ke dealer untuk
          permintaan pengantaran.
        </Text>
      </View>

      {submitError ? <Text style={styles.errorText}>{submitError}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting}
        onPress={() => void submitDeliveryRequest()}
        style={[
          styles.primaryButton,
          isSubmitting && styles.disabledButton,
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.primaryButtonText}>
            Kirim permintaan pengantaran
          </Text>
        )}
      </Pressable>
      <Text style={styles.notice}>
        Pesanan berstatus menunggu konfirmasi. Pembayaran belum dilakukan.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: "center",
    backgroundColor: "#f6f4ef",
    flexGrow: 1,
    padding: 20,
    paddingBottom: 48,
    paddingTop: 56,
    width: "100%",
    maxWidth: 760,
  },
  centeredContainer: {
    alignItems: "center",
    backgroundColor: "#f6f4ef",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 20,
    paddingVertical: 8,
  },
  backButtonText: {
    color: "#1058f2",
    fontSize: 14,
    fontWeight: "700",
  },
  eyebrow: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  title: {
    color: "#0f172a",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 16,
    marginTop: 5,
  },
  vehicleCard: {
    backgroundColor: "#ffffff",
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 24,
    padding: 16,
  },
  vehicleBrand: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
  },
  vehicleName: {
    color: "#0f172a",
    fontSize: 19,
    fontWeight: "800",
    marginTop: 3,
  },
  price: {
    color: "#0284c7",
    fontSize: 17,
    fontWeight: "800",
    marginTop: 10,
  },
  sectionTitle: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 6,
  },
  bodyText: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  locationButton: {
    alignItems: "center",
    backgroundColor: "#0f766e",
    borderRadius: 10,
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  locationButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  coordinatesText: {
    color: "#475569",
    fontSize: 12,
    marginTop: 9,
  },
  warningText: {
    color: "#a16207",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  inputLabel: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
    marginTop: 20,
  },
  addressInput: {
    backgroundColor: "#ffffff",
    borderColor: "#cbd5e1",
    borderRadius: 10,
    borderWidth: 1,
    color: "#0f172a",
    minHeight: 108,
    padding: 12,
  },
  privacyText: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 9,
  },
  consentRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  consentText: {
    color: "#334155",
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#2563eb",
    borderRadius: 10,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },
  secondaryButton: {
    alignItems: "center",
    borderColor: "#cbd5e1",
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 12,
    padding: 12,
  },
  secondaryButtonText: {
    color: "#334155",
    fontWeight: "700",
  },
  orderReference: {
    color: "#475569",
    fontSize: 13,
    marginTop: 18,
  },
  notice: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    textAlign: "center",
  },
  disabledButton: {
    opacity: 0.65,
  },
});
