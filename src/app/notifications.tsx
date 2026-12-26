import { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { registerPushToken } from "@/lib/registerPushToken";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { authStorage } from "@/lib/secureStorage";
import {
  scheduleVehicleCatalogNotification,
  VEHICLE_CATALOG_NOTIFICATION_TYPES,
} from "@/lib/vehicleCatalogNotifications";

const PUSH_TOKEN_STORAGE_KEY = "expo_push_token";

const MENU_ITEMS = [
  {
    title: "Kendaraan baru sesuai pencarian",
    description: "Uji notifikasi listing baru yang cocok.",
  },
  {
    title: "Harga kendaraan turun",
    description: "Uji notifikasi perubahan harga.",
  },
  {
    title: "Kendaraan kembali tersedia",
    description: "Uji notifikasi listing aktif kembali.",
  },
  {
    title: "Listing hampir habis masa tayangnya",
    description: "Uji pengingat masa aktif listing.",
  },
  {
    title: "Kendaraan terjual atau ditarik",
    description: "Uji notifikasi status listing.",
  },
  {
    title: "Hasil baru pencarian tersimpan",
    description: "Uji ringkasan hasil pencarian baru.",
  },
  {
    title: "Kendaraan baru di sekitar lokasi",
    description: "Uji notifikasi berdasarkan jarak.",
  },
  {
    title: "Pendaftaran Token Push",
    description: "Dapatkan token Expo untuk push jarak jauh",
  },
  {
    title: "Pengujian Pemberitahuan Push Jarak Jauh",
    description: "Periksa persyaratan pengiriman push",
  },
  {
    title: "Penerima Pemberitahuan & Perutean",
    description: "Lihat pemberitahuan dan status perutean",
  },
] as const;

export default function NotificationsScreen() {
  const router = useRouter();
  const [lastNotification, setLastNotification] = useState("");
  const [pushToken, setPushToken] = useState("");
  const [isTestingPush, setIsTestingPush] = useState(false);

  const projectId = useMemo(
    () =>
      Constants.easConfig?.projectId ??
      Constants.expoConfig?.extra?.eas?.projectId ??
      "",
    [],
  );

  useEffect(() => {
    void authStorage
      .getItem(PUSH_TOKEN_STORAGE_KEY)
      .then((savedToken) => {
        if (savedToken) setPushToken(savedToken);
      })
      .catch(() => undefined);

    const handleRoute = (route: unknown) => {
      if (route === "/notifications") {
        router.replace("/notifications");
      } else if (route === "/") {
        router.replace("/");
      }
    };

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        setLastNotification(
          notification.request.content.title ??
            notification.request.content.body ??
            "Pemberitahuan diterima",
        );
      },
    );
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const notification = response.notification.request;
        setLastNotification(
          notification.content.title ??
            notification.content.body ??
            "Pemberitahuan dibuka",
        );

        handleRoute(notification.content.data?.route);
      });

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const notification = response.notification.request;
      setLastNotification(
        notification.content.title ??
          notification.content.body ??
          "Pemberitahuan dibuka",
      );
      handleRoute(notification.content.data?.route);
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [router]);

  const ensureNative = () => {
    if (Platform.OS === "web") {
      Alert.alert(
        "Tidak tersedia di web",
        "Fitur pemberitahuan native dapat diuji pada Android atau iOS.",
      );
      return false;
    }
    return true;
  };

  const handleMenuPress = async (index: number) => {
    const isExpoGo =
      Constants.appOwnership === "expo" ||
      Constants.executionEnvironment === "storeClient";

    if (index === 7 && isExpoGo) {
      Alert.alert(
        "Gunakan Development/Standalone Build",
        "Pendaftaran Expo push token tidak didukung secara andal pada Expo Go untuk SDK baru. Buat development build, instal pada perangkat fisik, lalu buka menu ini kembali.",
      );
      return;
    }

    if (index < VEHICLE_CATALOG_NOTIFICATION_TYPES.length) {
      if (!ensureNative()) return;
      const notificationType =
        VEHICLE_CATALOG_NOTIFICATION_TYPES[index]?.type;
      if (!notificationType) return;
      try {
        await scheduleVehicleCatalogNotification(notificationType);
        Alert.alert(
          "Terjadwal",
          "Pemberitahuan katalog kendaraan akan tampil dalam 5 detik.",
        );
      } catch (error) {
        Alert.alert(
          "Gagal menjadwalkan",
          error instanceof Error ? error.message : "Silakan coba lagi.",
        );
      }
      return;
    }

    if (index === 7) {
      if (!ensureNative()) return;

      if (!projectId) {
        Alert.alert(
          "Project ID EAS belum dikonfigurasi",
          "Hubungkan proyek ke EAS dengan npx eas-cli init, lalu jalankan kembali dan gunakan development build.",
        );
        return;
      }

      try {
        const permission = await Notifications.requestPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            "Izin ditolak",
            "Aktifkan izin pemberitahuan di pengaturan aplikasi.",
          );
          return;
        }
        const token = await Notifications.getExpoPushTokenAsync({ projectId });
        setPushToken(token.data);
        await authStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token.data);
        await registerPushToken(token.data);
        Alert.alert("Token push terdaftar", token.data);
      } catch (error) {
        const detail =
          error instanceof Error
            ? error.message
            : typeof error === "object" &&
                error !== null &&
                "message" in error &&
                typeof error.message === "string"
              ? error.message
              : typeof error === "string"
                ? error
                : "Tidak ada detail error dari Expo.";
        console.warn("Gagal mendapatkan Expo push token:", error);
        Alert.alert(
          "Token gagal didapat",
          `${detail}\n\nRemote push memerlukan development build/standalone pada SDK baru.`,
        );
      }
      return;
    }

    if (index === 8) {
      if (!ensureNative()) return;
      if (!projectId) {
        Alert.alert(
          "Project ID EAS belum dikonfigurasi",
          "Hubungkan proyek ke EAS sebelum menguji push jarak jauh.",
        );
        return;
      }
      if (!pushToken) {
        Alert.alert(
          "Expo push token belum tersedia",
          "Daftarkan token push terlebih dahulu.",
        );
        return;
      }
      if (isTestingPush) return;

      setIsTestingPush(true);
      try {
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync(
            "local-notifications",
            {
              name: "Pemberitahuan lokal",
              importance: AndroidImportance.HIGH,
              sound: "default",
            },
          );
        }
        const sendResponse = await fetch(
          "https://exp.host/--/api/v2/push/send",
          {
            method: "POST",
            headers: {
              Accept: "application/json",
              "Accept-Encoding": "gzip, deflate",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              to: pushToken,
              title: "Tes push jarak jauh",
              body: "Push jarak jauh berhasil dikirim",
              sound: "default",
              priority: "high",
              channelId: "local-notifications",
              data: { route: "/notifications" },
            }),
          },
        );
        const sendResult = (await sendResponse.json()) as {
          data?: {
            status?: string;
            id?: string;
            message?: string;
            details?: unknown;
          }[];
          errors?: unknown;
        };
        const ticket = sendResult.data?.[0];
        if (!sendResponse.ok || ticket?.status !== "ok" || !ticket.id) {
          const rawResponse = JSON.stringify(sendResult);
          const detailText =
            ticket?.details !== undefined
              ? `Status tiket: ${ticket.status ?? "tidak ada"}\n${JSON.stringify(ticket.details)}`
              : typeof sendResult.errors === "string"
                ? `${sendResult.errors}\nStatus tiket: ${ticket?.status ?? "tidak ada"}`
                : sendResult.errors !== undefined
                  ? `${JSON.stringify(sendResult.errors)}\nStatus tiket: ${ticket?.status ?? "tidak ada"}`
                  : `HTTP ${sendResponse.status}\nStatus tiket: ${ticket?.status ?? "tidak ada"}\nRespons: ${rawResponse.slice(0, 500)}`;
          Alert.alert(
            "Push gagal dikirim",
            `${ticket?.message ?? "Expo Push Service menolak pengiriman."}\nDetail: ${detailText}`,
          );
          return;
        }

        let receipt:
          | { status?: string; message?: string; details?: unknown }
          | undefined;
        let receiptError = "";
        for (let attempt = 0; attempt < 4 && !receipt; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 2500));
          try {
            const receiptResponse = await fetch(
              "https://exp.host/--/api/v2/push/getReceipts",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: [ticket.id] }),
              },
            );
            const receiptResult = (await receiptResponse.json()) as {
              data?: Record<
                string,
                { status?: string; message?: string; details?: unknown }
              >;
              errors?: unknown;
            };
            receipt = receiptResult.data?.[ticket.id];
            if (!receipt && receiptResult.errors !== undefined) {
              receiptError = JSON.stringify(receiptResult.errors);
            }
          } catch (error) {
            receiptError =
              error instanceof Error ? error.message : "Gagal membaca receipt.";
          }
        }

        Alert.alert(
          receipt?.status === "ok"
            ? "Push berhasil"
            : "Push dikirim, receipt belum ok",
          receipt?.status === "ok"
            ? `Expo menerima notifikasi dan receipt berstatus ok.\nTicket: ${ticket.id}`
            : `${receipt?.message ?? "Receipt belum tersedia setelah beberapa percobaan."}\n${receipt?.details !== undefined ? JSON.stringify(receipt?.details) : receiptError}\nTicket: ${ticket.id}`,
        );
      } catch (error) {
        Alert.alert(
          "Pengujian push gagal",
          error instanceof Error ? error.message : "Silakan coba lagi.",
        );
      } finally {
        setIsTestingPush(false);
      }
      return;
    }

    Alert.alert(
      "Penerima & perutean",
      lastNotification
        ? `Pemberitahuan terakhir: ${lastNotification}\nPerutean data.route didukung untuk /notifications dan /.`
        : "Belum ada pemberitahuan. Buka aplikasi dari pemberitahuan untuk menguji perutean.",
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
          <Text style={styles.backLabel}>Kembali</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Pemberitahuan</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Platform</Text>
            <Text style={styles.statusValue}>
              {Platform.OS === "web" ? "Web" : "Native"}
            </Text>
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Project ID EAS</Text>
            <Text
              style={[
                styles.statusValue,
                projectId ? styles.readyText : styles.pendingText,
              ]}
            >
              {projectId ? "Terkonfigurasi" : "Belum dikonfigurasi"}
            </Text>
          </View>
        </View>

        <View style={styles.menu}>
          {MENU_ITEMS.map((item, index) => (
            <Pressable
              accessibilityRole="button"
              key={item.title}
              onPress={() => void handleMenuPress(index)}
              style={({ pressed }) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
            >
              <View style={styles.itemTextContainer}>
                <Text style={styles.menuText}>{item.title}</Text>
                <Text style={styles.menuDescription}>{item.description}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f6f4ef",
  },
  header: {
    minHeight: 56,
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderBottomColor: "#0b51dc",
    borderBottomWidth: 1,
  },
  backButton: {
    position: "absolute",
    left: 8,
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  backText: {
    color: "#2563eb",
    fontSize: 30,
    lineHeight: 32,
  },
  backLabel: {
    color: "#2563eb",
    fontSize: 16,
  },
  headerTitle: {
    color: "#111827",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  statusCard: {
    backgroundColor: "#ffffff",
    borderColor: "#e5e7eb",
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    paddingHorizontal: 14,
  },
  statusRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusDivider: {
    height: 1,
    backgroundColor: "#e5e7eb",
  },
  statusLabel: {
    color: "#374151",
    fontSize: 14,
  },
  statusValue: {
    color: "#1f2937",
    fontSize: 13,
    fontWeight: "700",
  },
  readyText: {
    color: "#15803d",
  },
  pendingText: {
    color: "#b45309",
  },
  menu: {
    overflow: "hidden",
    backgroundColor: "#ffffff",
    borderColor: "#0b51dc",
    borderRadius: 12,
    borderWidth: 1,
  },
  menuItem: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    borderBottomColor: "#0b51dc",
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuItemPressed: {
    backgroundColor: "#eff6ff",
  },
  itemTextContainer: {
    flex: 1,
    paddingRight: 8,
  },
  menuText: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "600",
  },
  menuDescription: {
    color: "#6b7280",
    fontSize: 12,
    marginTop: 3,
  },
  chevron: {
    color: "#9ca3af",
    fontSize: 28,
  },
});
