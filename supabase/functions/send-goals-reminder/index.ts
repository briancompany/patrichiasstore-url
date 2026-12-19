import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendGmail } from "../_shared/gmail.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json" },
});
const money = (value: number) => `KSh ${Math.round(value).toLocaleString("en-KE")}`;
const esc = (value: string) => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const expected = Deno.env.get("GOALS_CRON_SECRET");
  if (!expected || req.headers.get("x-goals-cron-secret") !== expected) return json({ error: "Unauthorized" }, 401);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: settings, error: settingsError } = await supabase.from("records_goals_settings").select("*").eq("id", 1).single();
  if (settingsError) return json({ error: settingsError.message }, 500);
  if (!settings?.reminders_enabled || !settings.reminder_email) return json({ skipped: true, reason: "Reminders are disabled or no recipient is configured." });

  const { data: lastLog } = await supabase.from("records_goals_email_logs").select("sent_at").order("sent_at", { ascending: false }).limit(1).maybeSingle();
  const intervalDays = settings.reminder_frequency === "weekly" ? 7 : settings.reminder_frequency === "monthly" ? 30 : 14;
  if (lastLog && Date.now() - new Date(lastLog.sent_at).getTime() < intervalDays * 86400000) return json({ skipped: true, reason: "Not due yet." });

  const now = new Date();
  const since = lastLog?.sent_at ?? new Date(now.getTime() - intervalDays * 86400000).toISOString();
  const [{ data: records }, { data: goals }, { data: targets }, { data: allRecords }, { data: periodPayments }, { data: allPayments }] = await Promise.all([
    supabase.from("printing_records").select("id,record_date,activity_status,school_customer,printing_record_items(quantity,unit_price),printing_record_payments(amount)").gte("record_date", since.slice(0,10)).lte("record_date", now.toISOString().slice(0,10)),
    supabase.from("personal_goals").select("title,target_amount,target_year,target_month,deadline,status,completed_at").order("deadline"),
    supabase.from("printing_targets").select("*").lte("starts_on", now.toISOString().slice(0,10)).gte("ends_on", now.toISOString().slice(0,10)),
    supabase.from("printing_records").select("record_date,printing_record_items(quantity)").lte("record_date", now.toISOString().slice(0,10)),
    supabase.from("printing_record_payments").select("amount,paid_at").gte("paid_at", since).lte("paid_at", now.toISOString()),
    supabase.from("printing_record_payments").select("amount,paid_at").lte("paid_at", now.toISOString()),
  ]);

  const rows = records ?? [];
  const garments = rows.reduce((sum: number, r: any) => sum + (r.printing_record_items ?? []).reduce((n: number, i: any) => n + Number(i.quantity), 0), 0);
  const charged = rows.reduce((sum: number, r: any) => sum + (r.printing_record_items ?? []).reduce((n: number, i: any) => n + Number(i.quantity) * Number(i.unit_price), 0), 0);
  const received = (periodPayments ?? []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
  const available = Number(settings.available_for_goals ?? 0);
  let remaining = available;
  const affordable = (goals ?? []).filter((g: any) => g.status !== "completed" && g.target_amount && Number(g.target_amount) > 0)
    .sort((a: any, b: any) => Number(a.target_amount) - Number(b.target_amount))
    .filter((g: any) => {
      const amount = Number(g.target_amount);
      if (amount > remaining) return false;
      remaining -= amount;
      return true;
    });
  const recommendations = affordable.length
    ? affordable.map((g: any) => `<li><strong>${esc(g.title)}</strong> — ${money(Number(g.target_amount))}: within your available-for-goals amount.</li>`).join("")
    : `<p>No saved goal is currently within the available-for-goals amount of <strong>${money(available)}</strong>. That is okay: keep building the amount rather than forcing a purchase. Update the available amount when your business commitments have been considered.</p>`;

  const goalRows = (goals ?? []).length
    ? (goals ?? []).map((g: any) => `<li>${esc(g.title)} — ${g.target_amount ? money(Number(g.target_amount)) : "No amount set"} (${String(g.status).replace(/_/g," ")})</li>`).join("")
    : "<li>No goals saved yet.</li>";
  const targetRows = (targets ?? []).map((t: any) => {
    const periodRecords = (allRecords ?? []).filter((r: any) => r.record_date >= t.starts_on && r.record_date <= t.ends_on);
    const actual = t.metric === "garments"
      ? periodRecords.reduce((sum: number, r: any) => sum + (r.printing_record_items ?? []).reduce((n: number, i: any) => n + Number(i.quantity), 0), 0)
      : (allPayments ?? []).filter((p: any) => p.paid_at.slice(0,10) >= t.starts_on && p.paid_at.slice(0,10) <= t.ends_on).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
    const progress = Math.min(100, Math.round(actual / Number(t.target_value) * 100));
    return `<li>${esc(t.period_type)} ${esc(t.metric)}: ${actual.toLocaleString("en-KE")} / ${Number(t.target_value).toLocaleString("en-KE")} (${progress}%)</li>`;
  }).join("") || "<li>No active targets set.</li>";

  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17233f">
    <div style="background:#0b1736;color:white;padding:22px;border-radius:12px"><h2 style="margin:0;color:#d4af37">Patrichia Store — Goals & Progress</h2><p style="margin:8px 0 0">Your latest business and personal progress summary</p></div>
    <h3>Printing activity since your last report</h3><p>Garments printed: <strong>${garments.toLocaleString("en-KE")}</strong><br>Amount charged: <strong>${money(charged)}</strong><br>Money received: <strong>${money(received)}</strong></p>
    <h3>Active business targets</h3><ul>${targetRows}</ul>
    <h3>Your personal goals</h3><p>Completed: ${(goals ?? []).filter((g: any) => g.status === "completed").length} of ${(goals ?? []).length}</p><ul>${goalRows}</ul>
    <h3>Goal affordability guidance</h3><p>Available for goals (your saved figure): <strong>${money(available)}</strong></p><ul>${affordable.length ? recommendations : ""}</ul>${affordable.length ? "" : recommendations}
    <p style="font-size:12px;color:#64748b">Recommendations use the available-for-goals amount you entered. Money received from printing is not automatically treated as profit or personal spending money.</p>
  </div>`;

  const sent = await sendGmail({
    to: settings.reminder_email,
    subject: "Patrichia Store — Your goals and progress update",
    html,
    text: `Printing since last report: ${garments} garments; charged ${money(charged)}; received ${money(received)}. Available for goals: ${money(available)}.`,
  });
  if (!sent.success) return json({ error: sent.error ?? "Email send failed" }, 500);

  const { error: logError } = await supabase.from("records_goals_email_logs").insert({
    recipient_email: settings.reminder_email, period_start: since, period_end: now.toISOString(),
    summary: { garments, charged, received, pending_goals: (goals ?? []).filter((g: any) => g.status !== "completed").length, completed_goals: (goals ?? []).filter((g: any) => g.status === "completed").length },
  });
  if (logError) return json({ error: logError.message, emailSent: true }, 500);
  return json({ sent: true, recipient: settings.reminder_email, garments, charged, received });
});
