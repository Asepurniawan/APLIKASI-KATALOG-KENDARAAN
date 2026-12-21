import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";

export type VehicleCatalogNotificationType =
  | "new-listing"
  | "price-drop"
  | "available-again"
  | "listing-expiring"
  | "sold-or-removed"
  | "saved-search"
  | "nearby-listing";

export const VEHICLE_CATALOG_NOTIFICATION_TYPES: {
  type: VehicleCatalogNotificationType;
  title: string;
  description: string;
}[] = [
  {
    type: "new-listing",
    title: "Kendaraan baru sesuai pencarian",
    description: "Notifikasi saat listing baru cocok dengan pencarian.",
  },
  {
    type: "price-drop",
    title: "Harga kendaraan turun",
    description: "Notifikasi untuk kendaraan favorit atau pencarian tersimpan.",
  },
  {
    type: "available-again",
    title: "Kendaraan kembali tersedia",
    description: "Notifikasi saat listing aktif kembali.",
  },
  {
    type: "listing-expiring",
    title: "Listing hampir habis masa tayangnya",
    description: "Pengingat sebelum listing berakhir.",
  },
  {
    type: "sold-or-removed",
    title: "Kendaraan terjual atau ditarik",
    description: "Informasi ketika listing tidak lagi tersedia.",
  },
  {
    type: "saved-search",
    title: "Hasil baru dari pencarian tersimpan",
    description: "Ringkasan kendaraan baru sesuai pencarian.",
  },
  {
    type: "nearby-listing",
    title: "Kendaraan baru di sekitar lokasi",
    description: "Notifikasi listing baru berdasarkan jarak.",
  },
];

const ANDROID_CHANNEL_ID = "vehicle-catalog-events";

const SAMPLE_CONTENT: Record<
  VehicleCatalogNotificationType,
  { title: string; body: string }
> = {
  "new-listing": {
    title: "Kendaraan baru sesuai pencarian",
    body: "Ada Toyota Avanza baru di bawah Rp150 juta sesuai pencarian Anda.",
  },
  "price-drop": {
    title: "Harga turun",
    body: "Honda Civic favorit Anda turun Rp5 juta.",
  },
  "available-again": {
    title: "Kendaraan kembali tersedia",
    body: "Honda Brio yang pernah tidak tersedia kini kembali aktif.",
  },
  "listing-expiring": {
    title: "Listing hampir berakhir",
    body: "Listing Yamaha NMAX Anda aktif 2 hari lagi.",
  },
  "sold-or-removed": {
    title: "Kendaraan terjual atau ditarik",
    body: "Mobil yang Anda simpan sudah terjual atau tidak lagi tersedia.",
  },
  "saved-search": {
    title: "Hasil baru untuk pencarian tersimpan",
    body: "Ada 3 kendaraan baru yang cocok dengan pencarian Mobil SUV Jakarta.",
  },
  "nearby-listing": {
    title: "Kendaraan baru di sekitar Anda",
    body: "Ada motor baru dalam radius 10 km dari lokasi Anda.",
  },
};

export async function scheduleVehicleCatalogNotification(
  type: VehicleCatalogNotificationType,
  seconds = 5,
): Promise<string> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Pembaruan katalog kendaraan",
      description: "Pembaruan kendaraan baru, harga, dan status listing.",
      importance: AndroidImportance.HIGH,
      sound: "default",
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) {
    throw new Error("Izin notifikasi diperlukan untuk menguji pemberitahuan.");
  }

  const content = SAMPLE_CONTENT[type];
  return Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      sound: "default",
      data: {
        route: "/",
        notificationType: type,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      ...(Platform.OS === "android" ? { channelId: ANDROID_CHANNEL_ID } : {}),
    },
  });
}
