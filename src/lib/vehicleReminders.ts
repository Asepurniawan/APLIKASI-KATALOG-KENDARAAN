import { Platform } from "react-native";
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from "expo-notifications";

const ANDROID_CHANNEL_ID = "vehicle-reminders";

export async function scheduleVehicleReminder(
  vehicle: { id: string; name: string },
  seconds: number,
): Promise<string> {
  if (Platform.OS === "android") {
    await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Pengingat kendaraan",
      importance: AndroidImportance.HIGH,
      sound: "default",
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  let permission = await getPermissionsAsync();
  if (!permission.granted) {
    permission = await requestPermissionsAsync();
  }

  if (!permission.granted) {
    throw new Error("Izin notifikasi diperlukan untuk membuat pengingat.");
  }

  return scheduleNotificationAsync({
    content: {
      title: "Pengingat kendaraan",
      body: `Cek kembali ${vehicle.name} atau hubungi dealer.`,
      sound: "default",
      data: { vehicleId: vehicle.id },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      ...(Platform.OS === "android" ? { channelId: ANDROID_CHANNEL_ID } : {}),
    },
  });
}
