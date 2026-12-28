import { useState, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";

import { useAuth } from "@/contexts/AuthContext";
import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { getAuthErrorMessage } from "@/lib/authErrors";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { height, fontScale } = useWindowDimensions();
  const isCompactLayout = height < 760 || fontScale > 1.1;
  const router = useRouter();
  const { next, vehicleId } = useLocalSearchParams<{
    next?: string;
    vehicleId?: string;
  }>();
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSignUp = async () => {
    const normalizedEmail = email.trim();
    setErrorMessage("");

    if (name.trim().length < 2) {
      setErrorMessage("Nama minimal 2 karakter.");
      return;
    }
    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Konfirmasi password tidak sama.");
      return;
    }

    setIsLoading(true);
    try {
      await signUp(normalizedEmail, password, name.trim());
      Alert.alert(
        "Pendaftaran berhasil",
        "Akun berhasil dibuat. Jika konfirmasi email aktif, periksa kotak masuk sebelum masuk.",
      );
      if (next === "checkout" && typeof vehicleId === "string") {
        router.replace({
          pathname: "/login",
          params: { next, vehicleId },
        });
      } else {
        router.replace("/login");
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.keyboardAvoiding}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.container,
          isCompactLayout && styles.compactContainer,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
      <View style={[styles.brand, isCompactLayout && styles.compactBrand]}>
        <Image
          accessibilityLabel="Garasi Prime"
          source={require("@/assets/images/garasi-prime-mark.png")}
          style={styles.brandMarkImage}
        />
        <Text style={styles.brandName}>Garasi Prime</Text>
      </View>
      <View style={[styles.card, isCompactLayout && styles.compactCard]}>
        <Text style={styles.eyebrow}>BUAT AKUN BARU</Text>
        <Text style={styles.title}>Daftar Akun</Text>
        <Text style={[styles.subtitle, isCompactLayout && styles.compactSubtitle]}>
          Buat akun untuk menggunakan aplikasi.
        </Text>

        <Text style={[styles.label, isCompactLayout && styles.compactLabel]}>
          Nama lengkap
        </Text>
        <TextInput value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" placeholder="Nama Anda" placeholderTextColor={palette.muted} style={[styles.input, isCompactLayout && styles.compactInput]} />

        <Text style={[styles.label, isCompactLayout && styles.compactLabel]}>
          Email
        </Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="nama@email.com" placeholderTextColor={palette.muted} style={[styles.input, isCompactLayout && styles.compactInput]} />

        <Text style={[styles.label, isCompactLayout && styles.compactLabel]}>
          Password
        </Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="Minimal 6 karakter" placeholderTextColor={palette.muted} style={[styles.input, isCompactLayout && styles.compactInput]} />

        <Text style={[styles.label, isCompactLayout && styles.compactLabel]}>
          Konfirmasi Password
        </Text>
        <TextInput value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" placeholder="Ulangi password" placeholderTextColor={palette.muted} style={[styles.input, isCompactLayout && styles.compactInput]} />

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <Pressable accessibilityRole="button" disabled={isLoading} onPress={handleSignUp} style={[styles.primaryButton, isCompactLayout && styles.compactPrimaryButton, isLoading && styles.disabledButton]}>
          {isLoading ? <BrandActivityIndicator color={palette.ink} /> : <Text style={styles.primaryButtonText}>Daftar</Text>}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (next === "checkout" && typeof vehicleId === "string") {
              router.replace({
                pathname: "/login",
                params: { next, vehicleId },
              });
              return;
            }

            router.replace("/login");
          }}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>Sudah punya akun? Masuk</Text>
        </Pressable>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  keyboardAvoiding: { flex: 1 },
  scroll: { flex: 1, backgroundColor: palette.cream },
  container: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
    paddingVertical: 40,
  },
  compactContainer: { justifyContent: "flex-start", paddingVertical: 12 },
  brand: { alignItems: "center", flexDirection: "row", gap: 10, marginBottom: 20 },
  compactBrand: { marginBottom: 10 },
  brandMarkImage: { width: 48, height: 48, borderRadius: 14, backgroundColor: palette.ink },
  brandName: { color: palette.text, fontSize: 21, fontWeight: "900" },
  card: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderRadius: 26,
    borderWidth: 1,
    elevation: 5,
    maxWidth: 420,
    padding: 26,
    shadowColor: palette.ink,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    width: "100%",
  },
  compactCard: { padding: 18 },
  eyebrow: { color: palette.goldDeep, fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  title: { color: palette.text, fontSize: 30, fontWeight: "900", marginTop: 6 },
  subtitle: { color: palette.muted, fontSize: 14, lineHeight: 21, marginBottom: 20, marginTop: 5 },
  compactSubtitle: { marginBottom: 10 },
  label: { color: palette.text, fontSize: 13, fontWeight: "700", marginBottom: 6, marginTop: 10 },
  compactLabel: { marginTop: 7 },
  input: { backgroundColor: palette.cream, borderColor: palette.line, borderRadius: 13, borderWidth: 1, color: palette.text, paddingHorizontal: 14, paddingVertical: 14 },
  compactInput: { paddingVertical: 10 },
  errorText: { color: palette.danger, fontSize: 13, marginTop: 12 },
  primaryButton: { alignItems: "center", backgroundColor: palette.gold, borderRadius: 13, marginTop: 18, paddingVertical: 15 },
  compactPrimaryButton: { minHeight: 48, justifyContent: "center", marginTop: 12 },
  disabledButton: { opacity: 0.65 },
  primaryButtonText: { color: palette.ink, fontSize: 15, fontWeight: "900" },
  linkButton: { alignItems: "center", marginTop: 16, paddingVertical: 8 },
  linkText: { color: palette.goldDeep, fontSize: 14, fontWeight: "800" },
});
