import { useCallback, useEffect, useState, useMemo } from "react";
import { useRouter } from "expo-router";
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

type ApplicationStatus = "pending" | "approved" | "rejected" | "suspended";

interface ShowroomApplication {
  id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  description: string;
  status: ApplicationStatus;
  review_note: string | null;
}

type ApplicationForm = Omit<
  ShowroomApplication,
  "id" | "status" | "review_note"
>;

const emptyForm: ApplicationForm = {
  name: "",
  phone: "",
  address: "",
  city: "",
  description: "",
};

const statusLabel: Record<ApplicationStatus, string> = {
  pending: "Menunggu peninjauan",
  approved: "Showroom disetujui",
  rejected: "Perlu diperbaiki",
  suspended: "Showroom dinonaktifkan",
};

export default function ShowroomApplicationScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { user } = useAuth();
  const [application, setApplication] = useState<ShowroomApplication | null>(
    null,
  );
  const [form, setForm] = useState<ApplicationForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadApplication = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setErrorMessage("");
    const { data, error } = await supabase
      .from("showrooms")
      .select("id,name,phone,address,city,description,status,review_note")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (error) {
      setErrorMessage(`Gagal memuat pengajuan showroom: ${error.message}`);
    } else if (data) {
      const nextApplication = data as ShowroomApplication;
      setApplication(nextApplication);
      setForm({
        name: nextApplication.name,
        phone: nextApplication.phone,
        address: nextApplication.address,
        city: nextApplication.city,
        description: nextApplication.description,
      });
    } else {
      setApplication(null);
    }
    setIsLoading(false);
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadApplication();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadApplication]);

  const canSubmit =
    !application ||
    application.status === "rejected";

  const updateField = (key: keyof ApplicationForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSuccessMessage("");
  };

  const submitApplication = async () => {
    if (!canSubmit || isSubmitting) return;
    if (
      form.name.trim().length < 2 ||
      form.phone.trim().length < 8 ||
      form.address.trim().length < 8 ||
      form.city.trim().length < 2 ||
      form.description.trim().length < 10
    ) {
      setErrorMessage("Lengkapi semua data showroom sebelum mengirim.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const { error } = await supabase.rpc("submit_showroom_application", {
        p_name: form.name.trim(),
        p_phone: form.phone.trim(),
        p_address: form.address.trim(),
        p_city: form.city.trim(),
        p_description: form.description.trim(),
      });
      if (error) {
        setErrorMessage(`Pengajuan gagal dikirim: ${error.message}`);
      } else {
        setSuccessMessage(
          "Pengajuan terkirim. Admin akan meninjau data showroom Anda.",
        );
        await loadApplication();
      }
    } catch (error) {
      setErrorMessage(
        `Pengajuan gagal dikirim: ${
          error instanceof Error ? error.message : "Terjadi kesalahan jaringan."
        }`,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      style={styles.container}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ Kembali</Text>
      </Pressable>
      <Text style={styles.eyebrow}>JADI MITRA GARASI PRIME</Text>
      <Text style={styles.title}>Buka showroom Anda</Text>
      <Text style={styles.subtitle}>
        Ajukan showroom untuk mulai memasang mobil dan motor Anda di marketplace.
        Listing pertama akan ditinjau admin sebelum tampil kepada pembeli.
        Setelah disetujui, Anda bisa menambahkan logo dan sampul profil toko
        serta mengelola kendaraan sendiri.
      </Text>

      {isLoading ? (
        <BrandActivityIndicator color={palette.goldDeep} size="large" />
      ) : (
        <>
          {application ? (
            <View style={styles.statusCard}>
              <Text style={styles.statusLabel}>Status pengajuan</Text>
              <Text
                style={[
                  styles.statusValue,
                  application.status === "approved" && styles.approvedStatus,
                  application.status === "rejected" && styles.rejectedStatus,
                ]}
              >
                {statusLabel[application.status]}
              </Text>
              {application.review_note ? (
                <Text style={styles.reviewNote}>{application.review_note}</Text>
              ) : null}
              {application.status === "approved" ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/seller")}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Kelola showroom dan kendaraan
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: "/store",
                        params: { showroomId: application.id },
                      })
                    }
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>Lihat toko</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          ) : null}

          {canSubmit ? (
            <View style={styles.form}>
              <Text style={styles.sectionTitle}>
                {application?.status === "rejected"
                  ? "Perbarui pengajuan"
                  : "Informasi showroom"}
              </Text>
              <Text style={styles.label}>Nama showroom</Text>
              <TextInput
                maxLength={100}
                onChangeText={(value) => updateField("name", value)}
                placeholder="Contoh: Garasi Motor Bandung"
                placeholderTextColor={palette.muted}
                style={styles.input}
                value={form.name}
              />
              <Text style={styles.label}>Nomor WhatsApp</Text>
              <TextInput
                keyboardType="phone-pad"
                maxLength={30}
                onChangeText={(value) => updateField("phone", value)}
                placeholder="08xxxxxxxxxx"
                placeholderTextColor={palette.muted}
                style={styles.input}
                value={form.phone}
              />
              <Text style={styles.label}>Alamat showroom</Text>
              <TextInput
                maxLength={300}
                onChangeText={(value) => updateField("address", value)}
                placeholder="Jalan dan nomor lokasi showroom"
                placeholderTextColor={palette.muted}
                style={styles.input}
                value={form.address}
              />
              <Text style={styles.label}>Kota</Text>
              <TextInput
                maxLength={100}
                onChangeText={(value) => updateField("city", value)}
                placeholder="Contoh: Bandung"
                placeholderTextColor={palette.muted}
                style={styles.input}
                value={form.city}
              />
              <Text style={styles.label}>Tentang showroom</Text>
              <TextInput
                maxLength={1000}
                multiline
                onChangeText={(value) => updateField("description", value)}
                placeholder="Ceritakan jenis kendaraan dan layanan showroom Anda."
                placeholderTextColor={palette.muted}
                style={[styles.input, styles.multiline]}
                textAlignVertical="top"
                value={form.description}
              />
              <Text style={styles.helper}>
                Data dasar saja untuk MVP. Jangan kirim nomor identitas atau
                dokumen pribadi melalui kolom deskripsi.
              </Text>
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
                disabled={isSubmitting}
                onPress={() => void submitApplication()}
                style={[
                  styles.primaryButton,
                  isSubmitting && styles.disabledButton,
                ]}
              >
                {isSubmitting ? (
                  <BrandActivityIndicator color={palette.ink} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {application?.status === "rejected"
                      ? "Kirim ulang pengajuan"
                      : "Ajukan showroom"}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
          {errorMessage && !canSubmit ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.cream },
  content: {
    alignSelf: "center",
    gap: 12,
    maxWidth: 680,
    padding: 20,
    paddingBottom: 48,
    width: "100%",
  },
  backButton: { alignSelf: "flex-start", paddingVertical: 6 },
  backText: { color: palette.goldDeep, fontWeight: "800" },
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginTop: 8,
  },
  title: { color: palette.text, fontSize: 30, fontWeight: "900" },
  subtitle: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  statusCard: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  statusLabel: { color: palette.muted, fontSize: 12, fontWeight: "700" },
  statusValue: {
    color: palette.goldDeep,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 4,
  },
  approvedStatus: { color: palette.success },
  rejectedStatus: { color: palette.danger },
  reviewNote: { color: palette.text, lineHeight: 20, marginTop: 8 },
  form: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: { color: palette.text, fontSize: 18, fontWeight: "900" },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: palette.cream,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.text,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  multiline: { minHeight: 110 },
  helper: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 10 },
  errorText: { color: palette.danger, fontSize: 13, lineHeight: 19, marginTop: 10 },
  successText: { color: palette.success, fontSize: 13, lineHeight: 19, marginTop: 10 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 13,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: palette.ink, fontWeight: "900" },
  disabledButton: { opacity: 0.65 },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 12,
    marginTop: 14,
    paddingVertical: 12,
  },
  secondaryButtonText: { color: palette.gold, fontWeight: "800" },
});
