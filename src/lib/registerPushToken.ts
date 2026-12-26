import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

export async function registerPushToken(expoPushToken: string) {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  const userId = data.session?.user.id;
  if (!userId) throw new Error("Pengguna belum login");

  const { error } = await supabase
    .from("push_tokens")
    .upsert(
      {
        user_id: userId,
        expo_push_token: expoPushToken,
        platform: Platform.OS,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,expo_push_token" },
    );

  if (error) throw error;
}