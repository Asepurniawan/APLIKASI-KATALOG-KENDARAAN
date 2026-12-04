export async function scheduleVehicleReminder(
  _vehicle: { id: string; name: string },
  _seconds: number,
): Promise<string> {
  throw new Error("Pengingat hanya tersedia di aplikasi Android atau iOS.");
}
