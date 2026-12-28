import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface Note {
  readonly id: string;
  readonly context: string;
  readonly createdAt: string;
}

export default function NotesScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [context, setContext] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadNotes = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("notes")
        .select("id, context, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setNotes(
        (data ?? []).filter(
          (note): note is { id: string; context: string; created_at: string } =>
            typeof note.id === "string" &&
            typeof note.context === "string" &&
            typeof note.created_at === "string",
        ).map((note) => ({
          id: note.id,
          context: note.context,
          createdAt: note.created_at,
        })),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Gagal mengambil catatan.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadNotes();
    });

    return () => clearTimeout(timer);
  }, [loadNotes]);

  const saveNote = async () => {
    const trimmedContext = context.trim();
    if (!trimmedContext) {
      Alert.alert("Catatan kosong", "Isi catatan terlebih dahulu.");
      return;
    }
    if (!user) {
      Alert.alert("Sesi berakhir", "Silakan masuk kembali untuk menyimpan catatan.");
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("notes")
        .insert({ context: trimmedContext, user_id: user.id });

      if (error) throw error;

      setContext("");
      await loadNotes();
    } catch (error) {
      Alert.alert(
        "Gagal menyimpan",
        error instanceof Error ? error.message : "Terjadi kesalahan.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={styles.backButton}
      >
        <Text style={styles.backButtonText}>‹ Kembali ke katalog</Text>
      </Pressable>

      <Text style={styles.eyebrow}>CATATAN</Text>
      <Text style={styles.title}>Notes</Text>

      <TextInput
        value={context}
        onChangeText={setContext}
        placeholder="Tulis catatan"
        placeholderTextColor={palette.muted}
        multiline
        style={styles.input}
      />

      <Pressable
        accessibilityRole="button"
        disabled={isSaving}
        onPress={saveNote}
        style={[styles.saveButton, isSaving && styles.disabledButton]}
      >
        {isSaving ? (
          <BrandActivityIndicator color="#ffffff" size="small" />
        ) : (
          <Text style={styles.saveButtonText}>Simpan</Text>
        )}
      </Pressable>

      {isLoading ? (
        <BrandActivityIndicator
          color={palette.goldDeep}
          size="large"
          style={styles.loading}
        />
      ) : errorMessage ? (
        <Text style={styles.errorText}>{errorMessage}</Text>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Belum ada catatan.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.noteText}>{item.context}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    alignSelf: "center",
    backgroundColor: palette.cream,
    flex: 1,
    maxWidth: 760,
    paddingHorizontal: 16,
    paddingTop: 16,
    width: "100%",
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 24,
  },
  backButtonText: {
    color: palette.goldDeep,
    fontSize: 15,
    fontWeight: "700",
  },
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: {
    color: palette.text,
    fontSize: 30,
    fontWeight: "800",
    marginBottom: 18,
    marginTop: 6,
  },
  input: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.text,
    minHeight: 96,
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlignVertical: "top",
  },
  saveButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 10,
    marginTop: 10,
    paddingVertical: 12,
  },
  disabledButton: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  loading: {
    marginTop: 32,
  },
  errorText: {
    color: palette.danger,
    marginTop: 24,
  },
  list: {
    gap: 10,
    paddingBottom: 32,
    paddingTop: 20,
  },
  card: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  noteText: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
  },
  emptyText: {
    color: palette.muted,
    paddingTop: 24,
    textAlign: "center",
  },
});
