import * as Haptics from "expo-haptics";

export async function playSelectionFeedback(): Promise<void> {
  try {
    await Haptics.selectionAsync();
  } catch (error) {
    console.warn("Unable to play selection haptic feedback.", error);
  }
}
