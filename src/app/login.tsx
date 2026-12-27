import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";

import { useAuth } from "@/contexts/AuthContext";
import { getAuthErrorMessage } from "@/lib/authErrors";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, biometricEnabled, isBiometricLocked, authenticateWithBiometrics } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [enableBiometric, setEnableBiometric] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === "web") return;
    Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]).then(([hasHardware, isEnrolled]) => {
      setBiometricAvailable(hasHardware && isEnrolled);
    });
  }, []);

  const handleSignIn = async () => {
    const normalizedEmail = email.trim();
    setErrorMessage("");

    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Password minimal 6 karakter.");
      return;
    }

    setIsLoading(true);
    try {
      await signIn(normalizedEmail, password, enableBiometric);
      Alert.alert("Berhasil", "Anda berhasil masuk.");
      router.replace("/");
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.brand}>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>GP</Text></View>
        <Text style={styles.brandName}>Garasi Prime</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>SELAMAT DATANG KEMBALI</Text>
        <Text style={styles.title}>Masuk</Text>
        <Text style={styles.subtitle}>Akses katalog, favorit, dan layanan dealer dalam satu akun.</Text>

        {isBiometricLocked && biometricEnabled ? (
          <Pressable
            accessibilityRole="button"
            disabled={isLoading}
            onPress={async () => {
              setErrorMessage("");
              const success = await authenticateWithBiometrics();
              if (success) {
                router.replace("/");
              } else {
                setErrorMessage("Verifikasi Face ID atau sidik jari dibatalkan.");
              }
            }}
            style={styles.biometricButton}
          >
            <Text style={styles.biometricButtonText}>Masuk dengan Face ID / Sidik Jari</Text>
          </Pressable>
        ) : null}

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="nama@email.com"
          placeholderTextColor="#94a3b8"
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete="password"
          placeholder="Minimal 6 karakter"
          placeholderTextColor="#94a3b8"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            showPassword ? "Sembunyikan password" : "Tampilkan password"
          }
          onPress={() => setShowPassword((visible) => !visible)}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>
            {showPassword ? "Sembunyikan" : "Tampilkan"} password
          </Text>
        </Pressable>

        {!isBiometricLocked && biometricAvailable ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: enableBiometric }}
            onPress={() => setEnableBiometric((enabled) => !enabled)}
            style={styles.checkboxRow}
          >
            <View style={[styles.checkbox, enableBiometric && styles.checkboxChecked]}>
              {enableBiometric ? <Text style={styles.checkboxMark}>✓</Text> : null}
            </View>
            <Text style={styles.checkboxText}>
              Aktifkan Face ID / sidik jari untuk login berikutnya
            </Text>
          </Pressable>
        ) : null}

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <Pressable
          accessibilityRole="button"
          disabled={isLoading}
          onPress={handleSignIn}
          style={[styles.primaryButton, isLoading && styles.disabledButton]}
        >
          {isLoading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryButtonText}>Masuk</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/register")}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>Belum punya akun? Daftar</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#eef3f9" },
  container: { alignItems: "center", flexGrow: 1, justifyContent: "center", padding: 16, paddingVertical: 48 },
  brand: { alignItems: "center", flexDirection: "row", gap: 10, marginBottom: 18 },
  brandMark: { alignItems: "center", backgroundColor: "#0f172a", borderRadius: 12, height: 42, justifyContent: "center", width: 42 },
  brandMarkText: { color: "#67e8f9", fontSize: 14, fontWeight: "900" },
  brandName: { color: "#0f172a", fontSize: 20, fontWeight: "900" },
  card: { width: "100%", maxWidth: 420, backgroundColor: "#ffffff", borderRadius: 24, borderColor: "#dbe3ef", borderWidth: 1, padding: 24, shadowColor: "#0f172a", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 5 },
  eyebrow: { color: "#0284c7", fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  title: { color: "#0f172a", fontSize: 30, fontWeight: "800", marginTop: 6 },
  subtitle: { color: "#64748b", fontSize: 14, marginBottom: 20, marginTop: 4 },
  label: { color: "#334155", fontSize: 13, fontWeight: "700", marginBottom: 6, marginTop: 10 },
  input: { backgroundColor: "#f8fafc", borderColor: "#dbe3ef", borderRadius: 12, borderWidth: 1, color: "#0f172a", paddingHorizontal: 14, paddingVertical: 13 },
  errorText: { color: "#b91c1c", fontSize: 13, marginTop: 12 },
  primaryButton: { alignItems: "center", backgroundColor: "#0f172a", borderRadius: 12, marginTop: 18, paddingVertical: 14 },
  disabledButton: { opacity: 0.65 },
  primaryButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  linkButton: { alignItems: "center", marginTop: 16, paddingVertical: 8 },
  linkText: { color: "#0f766e", fontSize: 14, fontWeight: "700" },
  biometricButton: { alignItems: "center", backgroundColor: "#0f766e", borderRadius: 10, marginBottom: 18, paddingVertical: 13 },
  biometricButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  checkboxRow: { alignItems: "center", flexDirection: "row", marginTop: 14 },
  checkbox: { alignItems: "center", borderColor: "#94a3b8", borderRadius: 5, borderWidth: 1, height: 20, justifyContent: "center", width: 20 },
  checkboxChecked: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  checkboxMark: { color: "#ffffff", fontSize: 13, fontWeight: "900" },
  checkboxText: { color: "#475569", flex: 1, fontSize: 13, marginLeft: 10 },
});
