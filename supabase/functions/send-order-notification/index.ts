import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const webhookSecret = Deno.env.get("PUSH_WEBHOOK_SECRET");
    if (!webhookSecret || request.headers.get("x-webhook-secret") !== webhookSecret) {
      return new Response("Unauthorized", {
        status: 401,
        headers: corsHeaders,
      });
    }

    const payload = await request.json();
    const record = payload.record;
    const oldRecord = payload.old_record;

    if (!record?.user_id) {
      return new Response("Invalid delivery order payload", {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (
      payload.type === "UPDATE" &&
      record.status === oldRecord?.status
    ) {
      return new Response("Status did not change", {
        status: 200,
        headers: corsHeaders,
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Supabase server configuration is missing");
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: tokenRows, error: tokenError } = await admin
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", record.user_id)
      .eq("is_active", true);

    if (tokenError) throw tokenError;
    if (!tokenRows?.length) {
      return new Response("No active push tokens", {
        status: 200,
        headers: corsHeaders,
      });
    }

    const isUpdate = payload.type === "UPDATE";
    const title = isUpdate ? "Status pesanan diperbarui" : "Pesanan dibuat";
    const body = isUpdate
      ? `Pesanan #${record.id} sekarang ${record.status ?? "diperbarui"}`
      : `Pesanan #${record.id} berhasil dibuat`;

    const messages = tokenRows.map((row) => ({
      to: row.expo_push_token,
      title,
      body,
      sound: "default",
      priority: "high",
      data: {
        route: "/notifications",
        orderId: record.id,
      },
    }));

    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(`Expo push failed: ${JSON.stringify(result)}`);
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
