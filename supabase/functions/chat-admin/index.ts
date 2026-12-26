import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authHeader?.startsWith("Bearer ")) {
    return json({ error: "Authentication required" }, 401);
  }

  try {
    const authClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await authClient.auth.getUser();
    if (userError || !userData.user) return json({ error: "Please sign in as an administrator." }, 401);

    const { data: isAdmin, error: roleError } = await authClient.rpc("is_admin");
    if (roleError || isAdmin !== true) return json({ error: "Administrator permission required." }, 403);

    const body = await req.json();
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

    if (body.action === "delete_message") {
      const messageId = String(body.messageId ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) return json({ error: "Invalid message reference." }, 400);
      const { data: message, error: lookupError } = await admin.from("chat_messages")
        .select("session_id").eq("id", messageId).maybeSingle();
      if (lookupError || !message) return json({ error: "Message not found. Refresh the conversation and try again." }, 404);
      const { error } = await admin.from("chat_messages").delete().eq("id", messageId);
      if (error) {
        console.error("chat-admin delete_message failed", error.message);
        return json({ error: "The message could not be deleted. Please refresh and try again." }, 500);
      }
      const { count, error: countError } = await admin.from("chat_messages")
        .select("id", { count: "exact", head: true }).eq("session_id", message.session_id);
      if (!countError) {
        await admin.from("chat_sessions").update({ message_count: count ?? 0 }).eq("id", message.session_id);
      }
      return json({ ok: true });
    }

    if (body.action === "delete_session") {
      const sessionId = String(body.sessionId ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return json({ error: "Invalid conversation reference." }, 400);
      const { error } = await admin.from("chat_sessions").delete().eq("id", sessionId);
      if (error) {
        console.error("chat-admin delete_session failed", error.message);
        return json({ error: "The conversation could not be deleted. Please refresh and try again." }, 500);
      }
      // chat_messages cascade from chat_sessions; independent leads and logs are retained.
      return json({ ok: true });
    }

    return json({ error: "Unsupported admin action." }, 400);
  } catch (error) {
    console.error("chat-admin unexpected error", error instanceof Error ? error.message : String(error));
    return json({ error: "The admin request could not be completed." }, 500);
  }
});
