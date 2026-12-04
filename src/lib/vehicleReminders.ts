import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

const ANDROID_CHANNEL_ID = "vehicle-reminders";

export async function scheduleVehicleReminder(
  vehicle: { id: string; name: string },
  seconds: number,
): Promise<string> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Pengingat kendaraan",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    permission = await Notifications.requestPermissionsAsync();
  }

  if (!permission.granted) {
    throw new Error("Izin notifikasi diperlukan untuk membuat pengingat.");
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat kendaraan",
      body: `Cek kembali ${vehicle.name} atau hubungi dealer.`,
      data: { vehicleId: vehicle.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      ...(Platform.OS === "android" ? { channelId: ANDROID_CHANNEL_ID } : {}),
    },
  });
}
