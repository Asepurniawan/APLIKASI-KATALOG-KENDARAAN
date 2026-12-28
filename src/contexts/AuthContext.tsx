import {
  createContext,
  PropsWithChildren,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";
import { authStorage } from "@/lib/secureStorage";

const BIOMETRIC_LOCK_KEY = "hantu_car.biometric_login_enabled";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  role: "admin" | "user" | null;
  isAccountActive: boolean;
  isLoading: boolean;
  authError: string | null;
  biometricEnabled: boolean;
  isBiometricLocked: boolean;
  retryAuth: () => void;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string, enableBiometric?: boolean) => Promise<void>;
  authenticateWithBiometrics: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<"admin" | "user" | null>(null);
  const [isAccountActive, setIsAccountActive] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isBiometricLocked, setIsBiometricLocked] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const describeError = (error: unknown) =>
      error instanceof Error
        ? error.message
        : "Gagal memuat sesi akun. Periksa koneksi lalu coba lagi.";

    const loadRole = async (nextSession: Session | null) => {
      if (!nextSession) {
        if (isMounted) {
          setRole(null);
          setIsAccountActive(true);
        }
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role,is_active")
        .eq("id", nextSession.user.id)
        .maybeSingle();

      if (!isMounted) return;
      if (!error && (data?.role === "admin" || data?.role === "user")) {
        setRole(data.role);
        setIsAccountActive(data.is_active !== false);
        return;
      }

      if (error) throw error;

      const { error: upsertError } = await supabase.from("profiles").upsert(
        {
          id: nextSession.user.id,
          name:
            nextSession.user.user_metadata?.name ||
            nextSession.user.email?.split("@")[0] ||
            "Pengguna",
          email: nextSession.user.email || "",
          role: "user",
        },
        { onConflict: "id" },
      );
      if (upsertError) throw upsertError;
      if (!isMounted) return;
      setRole("user");
      setIsAccountActive(true);
    };

    const initializeSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!isMounted) return;

        setSession(data.session);
        await loadRole(data.session);
        if (data.session) {
          const enabled = (await authStorage.getItem(BIOMETRIC_LOCK_KEY)) === "true";
          if (!isMounted) return;
          setBiometricEnabled(enabled);
          setIsBiometricLocked(enabled);
        } else {
          setBiometricEnabled(false);
          setIsBiometricLocked(false);
        }
      } catch (error: unknown) {
        if (!isMounted) return;
        console.error("Failed to initialize the authentication session.", error);
        setAuthError(describeError(error));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void initializeSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setAuthError(null);
      setIsLoading(true);
      void loadRole(nextSession)
        .then(async () => {
          if (!isMounted) return;
          if (!nextSession) {
            setBiometricEnabled(false);
            setIsBiometricLocked(false);
            return;
          }
          const enabled = (await authStorage.getItem(BIOMETRIC_LOCK_KEY)) === "true";
          if (!isMounted) return;
          setBiometricEnabled(enabled);
          setIsBiometricLocked(enabled);
        })
        .catch((error: unknown) => {
          if (!isMounted) return;
          console.error("Failed to refresh authentication state.", error);
          setAuthError(describeError(error));
        })
        .finally(() => {
          if (isMounted) setIsLoading(false);
        });
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [retryAttempt]);

  const retryAuth = useCallback(() => {
    setAuthError(null);
    setIsLoading(true);
    setRetryAttempt((attempt) => attempt + 1);
  }, []);

  const signUp = async (email: string, password: string, name: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name.trim() } },
    });
    if (error) throw error;
  };

  const signIn = async (
    email: string,
    password: string,
    enableBiometric = false,
  ) => {
    if (enableBiometric && Platform.OS !== "web") {
      const hardwareAvailable = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hardwareAvailable || !isEnrolled) {
        throw new Error("Face ID atau sidik jari belum tersedia di perangkat.");
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Aktifkan login biometrik",
        cancelLabel: "Batal",
        disableDeviceFallback: false,
      });
      if (!result.success) {
        throw new Error("Verifikasi biometrik dibatalkan.");
      }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError || !profile) {
      await supabase.auth.signOut();
      throw profileError ?? new Error("Profil pengguna belum tersedia.");
    }
    if (!profile.is_active) {
      await supabase.auth.signOut();
      throw new Error("Akun dinonaktifkan. Hubungi administrator.");
    }

    if (enableBiometric && Platform.OS !== "web") {
      await authStorage.setItem(BIOMETRIC_LOCK_KEY, "true");
      setBiometricEnabled(true);
    }

    setIsBiometricLocked(false);
  };

  const authenticateWithBiometrics = async () => {
    if (Platform.OS === "web") return false;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Buka Garasi Prime",
      cancelLabel: "Gunakan password",
      disableDeviceFallback: false,
    });

    if (result.success) {
      setIsBiometricLocked(false);
      return true;
    }
    return false;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    await authStorage.removeItem(BIOMETRIC_LOCK_KEY);
    setBiometricEnabled(false);
    setIsBiometricLocked(false);
    setRole(null);
    setIsAccountActive(true);
  };

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      role,
      isAccountActive,
      isLoading,
      authError,
      biometricEnabled,
      isBiometricLocked,
      retryAuth,
      signUp,
      signIn,
      authenticateWithBiometrics,
      signOut,
    }),
    [
      session,
      role,
      isAccountActive,
      isLoading,
      authError,
      biometricEnabled,
      isBiometricLocked,
      retryAuth,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth hanya dapat digunakan di dalam AuthProvider.");
  }
  return context;
}
