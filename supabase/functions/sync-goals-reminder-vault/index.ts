import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const responseHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: responseHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // The gateway requires a valid JWT. This setup endpoint accepts no caller-supplied
  // values and writes only the three fixed scheduler entries from trusted runtime env.
  const goalsSecret = Deno.env.get("GOALS_CRON_SECRET");
  if (!goalsSecret) return json({ error: "Required backend configuration is unavailable." }, 500);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) {
    return json({ error: "Required backend configuration is unavailable." }, 500);
  }

  const client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.rpc("sync_goals_reminder_vault", {
    p_goals_cron_secret: goalsSecret,
    p_project_url: url.replace(/\/$/, ""),
    p_anon_key: anonKey,
  });

  if (error) {
    console.error("Vault sync RPC failed:", { code: error.code, message: error.message });
    return json({ error: "Vault setup could not be completed." }, 500);
  }
  return json({ ok: true, configured: ["project_url", "anon_key", "goals_cron_secret"] });
});