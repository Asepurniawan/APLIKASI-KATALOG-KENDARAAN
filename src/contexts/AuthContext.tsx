import {
  createContext,
  PropsWithChildren,
  useContext,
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
  isLoading: boolean;
  biometricEnabled: boolean;
  isBiometricLocked: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string, enableBiometric?: boolean) => Promise<void>;
  authenticateWithBiometrics: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<"admin" | "user" | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isBiometricLocked, setIsBiometricLocked] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadRole = async (nextSession: Session | null) => {
      if (!nextSession) {
        if (isMounted) setRole(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", nextSession.user.id)
        .maybeSingle();

      if (!isMounted) return;
      if (!error && (data?.role === "admin" || data?.role === "user")) {
        setRole(data.role);
        return;
      }

      if (error) {
        setRole("user");
        return;
      }

      await supabase.from("profiles").upsert(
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
      setRole("user");
    };

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!isMounted) return;
      if (error) {
        setSession(null);
        setRole(null);
        setIsBiometricLocked(false);
      } else {
        setSession(data.session);
        await loadRole(data.session);
        if (data.session) {
          const enabled = (await authStorage.getItem(BIOMETRIC_LOCK_KEY)) === "true";
          if (!isMounted) return;
          setBiometricEnabled(enabled);
          setIsBiometricLocked(enabled);
        }
      }
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession);
        setIsLoading(true);
        void loadRole(nextSession).finally(() => {
          if (isMounted) setIsLoading(false);
        });
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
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

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;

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
  };

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      role,
      isLoading,
      biometricEnabled,
      isBiometricLocked,
      signUp,
      signIn,
      authenticateWithBiometrics,
      signOut,
    }),
    [
      session,
      role,
      isLoading,
      biometricEnabled,
      isBiometricLocked,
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
