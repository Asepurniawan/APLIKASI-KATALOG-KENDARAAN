import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface Announcement {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

export default function AdminAnnouncementsScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { role, user } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("marketplace_announcements")
      .select("id,title,body,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setFeedback({
        kind: "error",
        text: `Gagal memuat informasi: ${error.message}`,
      });
    } else {
      setAnnouncements((data ?? []) as Announcement[]);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (role === "admin") void loadAnnouncements();
      else setIsLoading(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAnnouncements, role]);

  const publishAnnouncement = async () => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (cleanTitle.length < 3 || cleanBody.length < 10) {
      setFeedback({
        kind: "error",
        text: "Judul minimal 3 karakter dan isi informasi minimal 10 karakter.",
      });
      return;
    }
    if (!user || isPublishing) return;

    setIsPublishing(true);
    setFeedback(null);
    try {
      const { data, error } = await supabase
        .from("marketplace_announcements")
        .insert({
          title: cleanTitle,
          body: cleanBody,
          created_by: user.id,
        })
        .select("id,title,body,created_at")
        .single();
      if (error) throw error;

      setAnnouncements((current) =>
        [data as Announcement, ...current].slice(0, 50),
      );
      setTitle("");
      setBody("");
      setFeedback({
        kind: "success",
        text: "Informasi diterbitkan dan masuk ke notifikasi pengguna.",
      });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: `Informasi gagal diterbitkan: ${
          error instanceof Error ? error.message : "Terjadi kesalahan jaringan."
        }`,
      });
    } finally {
      setIsPublishing(false);
    }
  };

  if (role !== "admin") {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Akses khusus administrator.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      style={styles.container}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/admin")}
        style={styles.backButton}
      >
        <Text style={styles.backText}>‹ Panel admin</Text>
      </Pressable>
      <Text style={styles.eyebrow}>KOMUNIKASI MARKETPLACE</Text>
      <Text style={styles.title}>Informasi terbaru</Text>
      <Text style={styles.description}>
        Terbitkan kabar untuk pengguna. Informasi baru akan tersimpan di kotak
        pemberitahuan mereka.
      </Text>

      <View style={styles.form}>
        <Text style={styles.fieldLabel}>Judul informasi</Text>
        <TextInput
          maxLength={120}
          onChangeText={setTitle}
          placeholder="Contoh: Promo akhir tahun"
          placeholderTextColor={palette.muted}
          style={styles.input}
          value={title}
        />
        <Text style={styles.fieldLabel}>Isi informasi</Text>
        <TextInput
          maxLength={2000}
          multiline
          onChangeText={setBody}
          placeholder="Tulis informasi yang perlu diketahui pengguna."
          placeholderTextColor={palette.muted}
          style={[styles.input, styles.multiline]}
          textAlignVertical="top"
          value={body}
        />
        {feedback ? (
          <Text
            accessibilityRole="alert"
            style={
              feedback.kind === "error"
                ? styles.errorText
                : styles.successText
            }
          >
            {feedback.text}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={isPublishing}
          onPress={() => void publishAnnouncement()}
          style={[styles.primaryButton, isPublishing && styles.disabledButton]}
        >
          {isPublishing ? (
            <BrandActivityIndicator color={palette.ink} />
          ) : (
            <Text style={styles.primaryButtonText}>Terbitkan informasi</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Informasi yang sudah diterbitkan</Text>
      {isLoading ? (
        <View style={styles.loading}>
          <BrandActivityIndicator size="large" />
        </View>
      ) : announcements.length ? (
        announcements.map((announcement) => (
          <View key={announcement.id} style={styles.announcementCard}>
            <Text style={styles.announcementTitle}>{announcement.title}</Text>
            <Text style={styles.announcementBody}>{announcement.body}</Text>
            <Text style={styles.date}>
              {new Date(announcement.created_at).toLocaleString("id-ID")}
            </Text>
          </View>
        ))
      ) : (
        <Text style={styles.emptyText}>Belum ada informasi yang diterbitkan.</Text>
      )}
    </ScrollView>
  );
}

const createStyles = (palette: BrandPaletteValues) =>
  StyleSheet.create({
    container: { backgroundColor: palette.cream, flex: 1 },
    center: {
      alignItems: "center",
      backgroundColor: palette.cream,
      flex: 1,
      justifyContent: "center",
      padding: 24,
    },
    content: {
      alignSelf: "center",
      gap: 10,
      maxWidth: 760,
      padding: 18,
      paddingBottom: 44,
      width: "100%",
    },
    backButton: { alignSelf: "flex-start", paddingVertical: 8 },
    backText: { color: palette.goldDeep, fontWeight: "800" },
    eyebrow: {
      color: palette.goldDeep,
      fontSize: 12,
      fontWeight: "900",
      letterSpacing: 1.2,
      marginTop: 8,
    },
    title: { color: palette.text, fontSize: 28, fontWeight: "900" },
    description: { color: palette.muted, fontSize: 14, lineHeight: 21 },
    form: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: 18,
      borderWidth: 1,
      marginVertical: 10,
      padding: 16,
    },
    fieldLabel: {
      color: palette.text,
      fontSize: 13,
      fontWeight: "800",
      marginBottom: 6,
      marginTop: 10,
    },
    input: {
      backgroundColor: palette.cream,
      borderColor: palette.line,
      borderRadius: 11,
      borderWidth: 1,
      color: palette.text,
      minHeight: 46,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    multiline: { minHeight: 130, paddingTop: 12 },
    primaryButton: {
      alignItems: "center",
      backgroundColor: palette.gold,
      borderRadius: 11,
      justifyContent: "center",
      marginTop: 12,
      minHeight: 46,
      paddingHorizontal: 14,
    },
    primaryButtonText: { color: palette.ink, fontWeight: "900" },
    disabledButton: { opacity: 0.65 },
    errorText: { color: palette.danger, fontSize: 13, lineHeight: 19, marginTop: 9 },
    successText: { color: palette.success, fontSize: 13, lineHeight: 19, marginTop: 9 },
    sectionTitle: {
      color: palette.text,
      fontSize: 18,
      fontWeight: "900",
      marginTop: 10,
    },
    loading: { alignItems: "center", padding: 24 },
    announcementCard: {
      backgroundColor: palette.surface,
      borderColor: palette.line,
      borderRadius: 14,
      borderWidth: 1,
      padding: 14,
    },
    announcementTitle: { color: palette.text, fontSize: 16, fontWeight: "900" },
    announcementBody: {
      color: palette.text,
      fontSize: 14,
      lineHeight: 21,
      marginTop: 6,
    },
    date: { color: palette.muted, fontSize: 11, marginTop: 9 },
    emptyText: { color: palette.muted, paddingVertical: 16 },
  });
