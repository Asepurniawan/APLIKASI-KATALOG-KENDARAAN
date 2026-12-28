import { useMemo, useRef, useState } from "react";
import {
  Image, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BrandActivityIndicator } from "@/components/brand-loading-screen";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";

import type { BrandPaletteValues } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";

export default function CameraPage() {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const takePicture = async () => {
    if (!cameraRef.current || isCapturing) return;

    setIsCapturing(true);
    setCameraError(null);
    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });
      setPhotoUri(picture.uri);
    } catch {
      setCameraError("Foto tidak berhasil diambil. Pastikan kamera sedang aktif.");
    } finally {
      setIsCapturing(false);
    }
  };

  const openPermissionSettings = () => {
    if (Platform.OS === "android") {
      void Linking.openSettings();
    } else if (Platform.OS === "ios") {
      void Linking.openURL("app-settings:");
    } else {
      window.location.reload();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Kembali</Text>
        </Pressable>
        <Text style={styles.title}>Akses Kamera</Text>
      </View>

      {!permission ? (
        <View style={styles.centered}>
          <BrandActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.message}>Memeriksa izin kamera...</Text>
        </View>
      ) : !permission.granted ? (
        <View style={styles.centered}>
          <Text style={styles.message}>
            Izin kamera diperlukan untuk membuka halaman ini.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void requestPermission()}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
          </Pressable>
          {permission.canAskAgain === false && (
            <Pressable
              accessibilityRole="button"
              onPress={openPermissionSettings}
              style={[styles.secondaryButton, styles.settingsButton]}
            >
              <Text style={styles.secondaryButtonText}>Buka Pengaturan Izin</Text>
            </Pressable>
          )}
        </View>
      ) : photoUri ? (
        <View style={styles.resultContainer}>
          <Image source={{ uri: photoUri }} style={styles.photo} />
          <View style={styles.resultActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPhotoUri(null)}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Ambil Lagi</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.cameraContainer}>
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            facing={facing}
            onMountError={() =>
              setCameraError(
                "Kamera tidak dapat diakses oleh perangkat atau browser.",
              )
            }
          />
          {cameraError && (
            <Text style={styles.cameraError}>{cameraError}</Text>
          )}
          <View style={styles.cameraActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setFacing((current) =>
                  current === "back" ? "front" : "back",
                )
              }
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Balik Kamera</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isCapturing}
              onPress={() => void takePicture()}
              style={[styles.captureButton, isCapturing && styles.disabled]}
            >
              {isCapturing ? (
                <BrandActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.captureButtonText}>Ambil Foto</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (palette: BrandPaletteValues) => StyleSheet.create({
  container: {
    flex: 1,
    alignSelf: "center",
    backgroundColor: palette.cream,
    paddingTop: 16,
    paddingHorizontal: 16,
    width: "100%",
    maxWidth: 760,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backButtonText: {
    color: palette.goldDeep,
    fontSize: 14,
    fontWeight: "700",
  },
  title: {
    color: palette.text,
    flex: 1,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  centered: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  message: {
    color: palette.muted,
    fontSize: 15,
    marginTop: 12,
    marginBottom: 16,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: palette.gold,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: "800",
  },
  cameraContainer: {
    flex: 1,
  },
  camera: {
    borderRadius: 16,
    flex: 1,
    overflow: "hidden",
  },
  cameraActions: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: palette.surface,
    borderColor: palette.line,
    borderWidth: 1,
    borderRadius: 10,
    flex: 1,
    justifyContent: "center",
    paddingVertical: 13,
  },
  secondaryButtonText: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
  },
  captureButton: {
    alignItems: "center",
    backgroundColor: palette.gold,
    borderRadius: 10,
    flex: 1,
    justifyContent: "center",
    paddingVertical: 13,
  },
  captureButtonText: {
    color: palette.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  disabled: {
    opacity: 0.6,
  },
  settingsButton: {
    marginTop: 12,
  },
  cameraError: {
    color: "#fecaca",
    fontSize: 13,
    marginTop: 8,
    textAlign: "center",
  },
  resultContainer: {
    flex: 1,
  },
  photo: {
    borderRadius: 16,
    flex: 1,
    resizeMode: "contain",
  },
  resultActions: {
    flexDirection: "row",
    paddingVertical: 16,
  },
});
