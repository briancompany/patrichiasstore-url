import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const responseHeaders = {
  ...corsHeaders,
  "Access-Control-Allow-Headers": `${corsHeaders["Access-Control-Allow-Headers"]}, x-goals-cron-secret`,
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: responseHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const goalsSecret = Deno.env.get("GOALS_CRON_SECRET");
  const supplied = req.headers.get("x-goals-cron-secret") ?? "";
  if (!goalsSecret || !constantTimeEqual(supplied, goalsSecret)) {
    return json({ error: "Unauthorized" }, 401);
  }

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

  if (error) return json({ error: "Vault setup could not be completed." }, 500);
  return json({ ok: true, configured: ["project_url", "anon_key", "goals_cron_secret"] });
});