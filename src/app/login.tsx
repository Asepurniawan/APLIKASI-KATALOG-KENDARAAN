import { useEffect, useState, useMemo } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, Platform } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";
import * as LocalAuthentication from "expo-local-authentication";

import { useAuth } from "@/contexts/AuthContext";
import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { getAuthErrorMessage } from "@/lib/authErrors";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const { next, vehicleId } = useLocalSearchParams<{
    next?: string;
    vehicleId?: string;
  }>();
  const { signIn, biometricEnabled, isBiometricLocked, authenticateWithBiometrics } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [enableBiometric, setEnableBiometric] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const continueAfterLogin = () => {
    if (next === "checkout" && typeof vehicleId === "string") {
      router.replace({ pathname: "/checkout", params: { vehicleId } });
      return;
    }

    router.replace("/");
  };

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
      continueAfterLogin();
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
        <View style={styles.brandMark}>
          <Image
            accessibilityLabel="Garasi Prime"
            source={require("@/assets/images/garasi-prime-mark.png")}
            style={styles.brandMarkImage}
          />
        </View>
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
                continueAfterLogin();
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
          placeholderTextColor={palette.muted}
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete="password"
          placeholder="Minimal 6 karakter"
          placeholderTextColor={palette.muted}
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
            <BrandActivityIndicator color={palette.ink} />
          ) : (
            <Text style={styles.primaryButtonText}>Masuk</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (next === "checkout" && typeof vehicleId === "string") {
              router.replace({
                pathname: "/register",
                params: { next, vehicleId },
              });
              return;
            }

            router.replace("/register");
          }}
          style={styles.linkButton}
        >
          <Text style={styles.linkText}>Belum punya akun? Daftar</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  scroll: { flex: 1, backgroundColor: palette.cream },
  container: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
    paddingVertical: 48,
  },
  brand: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  brandMark: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 14,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  brandMarkImage: { height: 42, width: 42 },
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
  eyebrow: {
    color: palette.goldDeep,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  title: {
    color: palette.text,
    fontSize: 32,
    fontWeight: "900",
    marginTop: 6,
  },
  subtitle: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
    marginTop: 5,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: palette.cream,
    borderColor: palette.line,
    borderRadius: 13,
    borderWidth: 1,
    color: palette.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  errorText: { color: palette.danger, fontSize: 13, marginTop: 12 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 13,
    marginTop: 18,
    paddingVertical: 15,
  },
  disabledButton: { opacity: 0.65 },
  primaryButtonText: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: "900",
  },
  linkButton: { alignItems: "center", marginTop: 16, paddingVertical: 8 },
  linkText: {
    color: palette.goldDeep,
    fontSize: 14,
    fontWeight: "800",
  },
  biometricButton: {
    alignItems: "center",
    backgroundColor: palette.ink,
    borderRadius: 12,
    marginBottom: 18,
    paddingVertical: 13,
  },
  biometricButtonText: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: "800",
  },
  checkboxRow: { alignItems: "center", flexDirection: "row", marginTop: 14 },
  checkbox: {
    alignItems: "center",
    borderColor: "#94a3b8",
    borderRadius: 6,
    borderWidth: 1,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  checkboxChecked: {
    backgroundColor: palette.gold,
    borderColor: palette.gold,
  },
  checkboxMark: {
    color: palette.ink,
    fontSize: 13,
    fontWeight: "900",
  },
  checkboxText: {
    color: palette.muted,
    flex: 1,
    fontSize: 13,
    marginLeft: 10,
  },
});
