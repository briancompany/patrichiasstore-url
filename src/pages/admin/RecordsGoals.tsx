import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Printer, Target, Wallet, TrendingUp, RefreshCw, Mail, Loader2, Pencil, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ItemDraft = { id?: string; garment_type: string; quantity: number; unit_price: number; sticker_printing: boolean; sticker_quantity: number; sticker_unit_cost: number; metres_used: number };
type RecordRow = {
  id: string; record_date: string; activity_status: "printed" | "no_print"; school_customer: string | null; notes: string | null;
  printing_record_items: { id: string; garment_type: string; quantity: number; unit_price: number; sticker_printing: boolean; sticker_quantity: number; sticker_unit_cost: number; metres_used: number }[];
  printing_record_payments: { id: string; amount: number; paid_at: string; notes: string | null }[];
};
type Goal = { id: string; title: string; notes: string | null; target_amount: number | null; target_year: number; target_month: number | null; deadline: string | null; status: string; completed_at: string | null };
type Target = { id: string; period_type: string; metric: string; target_value: number; starts_on: string; ends_on: string; label: string | null };
type Settings = { reminder_email: string | null; reminder_frequency: string; reminders_enabled: boolean; available_for_goals: number };
type EmailLog = { id: string; recipient_email: string; sent_at: string; summary: Record<string, number> };

const today = () => new Date().toLocaleDateString("en-CA");
const cash = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`;
const totalFor = (r: RecordRow) => (r.printing_record_items ?? []).reduce((s, i) => s + Number(i.quantity) * Number(i.unit_price), 0);
const receivedFor = (r: RecordRow) => (r.printing_record_payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
const stickerCostFor = (r: RecordRow) => (r.printing_record_items ?? []).reduce((s, i) => s + (i.sticker_printing ? Number(i.sticker_quantity) * Number(i.sticker_unit_cost) : 0), 0);
const stickerCountFor = (r: RecordRow) => (r.printing_record_items ?? []).reduce((s, i) => s + (i.sticker_printing ? Number(i.sticker_quantity) : 0), 0);
const metresFor = (r: RecordRow) => (r.printing_record_items ?? []).reduce((s, i) => s + (i.sticker_printing ? Number(i.metres_used) : 0), 0);
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export default function RecordsGoals() {
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState(today());
  const [settings, setSettings] = useState<Settings>({ reminder_email: "", reminder_frequency: "fortnightly", reminders_enabled: false, available_for_goals: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recordDate, setRecordDate] = useState(today());
  const [activity, setActivity] = useState<"printed" | "no_print">("printed");
  const [customer, setCustomer] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([{ garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [initialPayment, setInitialPayment] = useState(0);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [goalYear, setGoalYear] = useState(String(new Date().getFullYear()));
  const [goalMonth, setGoalMonth] = useState("none");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalNotes, setGoalNotes] = useState("");
  const [targetPeriod, setTargetPeriod] = useState("annual");
  const [targetMetric, setTargetMetric] = useState("garments");
  const [targetValue, setTargetValue] = useState("");
  const [targetStart, setTargetStart] = useState(`${new Date().getFullYear()}-01-01`);
  const [targetEnd, setTargetEnd] = useState(`${new Date().getFullYear()}-12-31`);
  const [range, setRange] = useState("30");
  const [compareYearOne, setCompareYearOne] = useState(String(new Date().getFullYear()));
  const [compareYearTwo, setCompareYearTwo] = useState(String(new Date().getFullYear()-1));
  const [paymentDrafts, setPaymentDrafts] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    const [r, g, t, s, logs] = await Promise.all([
      supabase.from("printing_records" as any).select("*,printing_record_items(*),printing_record_payments(*)").order("record_date", { ascending: false }),
      supabase.from("personal_goals" as any).select("*").order("target_year", { ascending: false }).order("deadline"),
      supabase.from("printing_targets" as any).select("*").order("starts_on", { ascending: false }),
      supabase.from("records_goals_settings" as any).select("*").eq("id", 1).maybeSingle(),
      supabase.from("records_goals_email_logs" as any).select("*").order("sent_at", { ascending: false }).limit(20),
    ]);
    const error = r.error || g.error || t.error || s.error;
    if (error) toast.error(error.message || "Could not load records and goals");
    else {
      setRecords((r.data || []) as unknown as RecordRow[]);
      setGoals((g.data || []) as unknown as Goal[]);
      setTargets((t.data || []) as unknown as Target[]);
      if (s.data) setSettings(s.data as unknown as Settings);
      setEmailLogs((logs.data || []) as unknown as EmailLog[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const totals = useMemo(() => records.reduce((a, r) => {
    const count = (r.printing_record_items || []).reduce((n, i) => n + Number(i.quantity), 0);
    a.garments += count; a.charged += totalFor(r); a.received += receivedFor(r); a.stickerCost += stickerCostFor(r); return a;
  }, { garments: 0, charged: 0, received: 0, stickerCost: 0 }), [records]);

  const inSelectedRange = (date: string) => {
    if (range === "custom") return (!customFrom || date >= customFrom) && (!customTo || date <= customTo);
    if (range === "all") return true;
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - Number(range));
    return new Date(`${date}T00:00:00`) >= cutoff;
  };

  const visiblePayments = records.flatMap(r => (r.printing_record_payments || []).filter(p => inSelectedRange(p.paid_at.slice(0,10))));

  const visibleRecords = useMemo(() => {
    if (range === "custom") return records.filter(r => (!customFrom || r.record_date >= customFrom) && (!customTo || r.record_date <= customTo));
    if (range === "all") return records;
    const days = Number(range);
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - days);
    return records.filter(r => new Date(`${r.record_date}T00:00:00`) >= cutoff);
  }, [records, range, customFrom, customTo]);

  const typeChartData = useMemo(() => {
    const map = new Map<string, number>();
    visibleRecords.forEach(r => (r.printing_record_items || []).forEach(i => map.set(i.garment_type, (map.get(i.garment_type) || 0) + Number(i.quantity))));
    return [...map.entries()].map(([type, garments]) => ({ type, garments })).sort((a,b) => b.garments-a.garments);
  }, [visibleRecords]);

  const yearlyComparison = useMemo(() => [compareYearOne, compareYearTwo].map(year => {
    const rows = records.filter(r => r.record_date.startsWith(year));
    return { year, garments: rows.reduce((n,r)=>n+r.printing_record_items.reduce((s,i)=>s+i.quantity,0),0), charged: rows.reduce((n,r)=>n+totalFor(r),0), received: records.reduce((n,r)=>n+r.printing_record_payments.filter(p=>p.paid_at.startsWith(year)).reduce((s,p)=>s+Number(p.amount),0),0) };
  }), [records, compareYearOne, compareYearTwo]);

  const chartData = useMemo(() => {
    const map = new Map<string, { month: string; garments: number; received: number }>();
    visibleRecords.forEach(r => {
      const key = r.record_date.slice(0, 7);
      const row = map.get(key) || { month: key, garments: 0, received: 0 };
      row.garments += (r.printing_record_items || []).reduce((n, i) => n + Number(i.quantity), 0);
      map.set(key, row);
    });
    records.forEach(r => (r.printing_record_payments || []).filter(p => inSelectedRange(p.paid_at.slice(0,10))).forEach(p => {
      const key = p.paid_at.slice(0, 7);
      const row = map.get(key) || { month: key, garments: 0, received: 0 };
      row.received += Number(p.amount);
      map.set(key, row);
    }));
    return [...map.values()].sort((a,b) => a.month.localeCompare(b.month));
  }, [visibleRecords, records, range, customFrom, customTo]);

  const addItem = () => setItems(current => [...current, { garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]);
  const updateItem = (index: number, key: keyof ItemDraft, value: string | number | boolean) => setItems(current => current.map((item, i) => i === index ? { ...item, [key]: key === "garment_type" ? String(value) : key === "sticker_printing" ? Boolean(value) : Number(value) } : item));

  const saveRecord = async () => {
    if (activity === "printed" && (!items.length || items.some(i => !i.garment_type.trim() || !Number.isInteger(i.quantity) || i.quantity < 1 || i.unit_price < 0 || i.sticker_quantity < 0 || i.sticker_unit_cost < 0 || i.metres_used < 0 || (i.sticker_printing && !Number.isInteger(i.sticker_quantity))))) {
      toast.error("Check clothing quantities, prices and sticker details"); return;
    }
    const charged = activity === "printed" ? items.reduce((n, i) => n + i.quantity * i.unit_price, 0) : 0;
    const existing = editingRecordId ? records.find(r => r.id === editingRecordId) : undefined;
    if (editingRecordId && !existing) { toast.error("This record is no longer available. Refresh and try again."); return; }
    if (existing && receivedFor(existing) > charged) { toast.error("The updated total cannot be lower than payments already received"); return; }
    if (initialPayment < 0 || (!editingRecordId && initialPayment > charged)) { toast.error("Payment cannot exceed the total charged"); return; }
    setSaving(true);
    let recordId = editingRecordId;
    let createdNew = false;
    try {
      if (recordId) {
        const { error: updateError } = await supabase.from("printing_records" as any).update({
          record_date: recordDate, activity_status: activity, school_customer: customer.trim() || null, notes: notes.trim() || null, updated_at: new Date().toISOString(),
        }).eq("id", recordId);
        if (updateError) throw updateError;
      } else {
        const { data, error } = await supabase.from("printing_records" as any).insert({
          record_date: recordDate, activity_status: activity, school_customer: customer.trim() || null, notes: notes.trim() || null,
        }).select("id").single();
        if (error || !data) throw error || new Error("Could not save record");
        recordId = (data as any).id as string;
        createdNew = true;
      }
      if (activity === "printed" && recordId) {
        const payload = items.map(i => ({
          ...(i.id ? { id: i.id } : {}), record_id: recordId, garment_type: i.garment_type.trim(), quantity: i.quantity, unit_price: i.unit_price,
          sticker_printing: i.sticker_printing, sticker_quantity: i.sticker_printing ? i.sticker_quantity : 0,
          sticker_unit_cost: i.sticker_printing ? i.sticker_unit_cost : 0, metres_used: i.sticker_printing ? i.metres_used : 0,
        }));
        const { error: itemError } = await supabase.from("printing_record_items" as any).upsert(payload, { onConflict: "id" });
        if (itemError) throw itemError;
        const keepIds = new Set(items.flatMap(i => i.id ? [i.id] : []));
        const removedIds = (existing?.printing_record_items || []).filter(i => !keepIds.has(i.id)).map(i => i.id);
        if (removedIds.length) {
          const { error: deleteItemsError } = await supabase.from("printing_record_items" as any).delete().in("id", removedIds);
          if (deleteItemsError) throw deleteItemsError;
        }
        if (!editingRecordId && initialPayment > 0) {
          const { error: paymentError } = await supabase.from("printing_record_payments" as any).insert({ record_id: recordId, amount: initialPayment });
          if (paymentError) throw paymentError;
        }
      } else if (recordId && existing?.printing_record_items?.length) {
        const { error: clearItemsError } = await supabase.from("printing_record_items" as any).delete().eq("record_id", recordId);
        if (clearItemsError) throw clearItemsError;
      }
      toast.success(editingRecordId ? "Printing record updated" : activity === "no_print" ? "No-print day saved" : "Printing record saved");
      setRecordDate(today()); setActivity("printed"); setCustomer(""); setNotes("");
      setItems([{ garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]);
      setInitialPayment(0); setEditingRecordId(null); await refresh();
    } catch (e) {
      if (createdNew && recordId) await supabase.from("printing_records" as any).delete().eq("id", recordId);
      toast.error(e instanceof Error ? e.message : "Could not save the printing record");
    } finally { setSaving(false); }
  };

  const startEditRecord = (record: RecordRow) => {
    setEditingRecordId(record.id); setRecordDate(record.record_date); setActivity(record.activity_status);
    setCustomer(record.school_customer || ""); setNotes(record.notes || "");
    setItems(record.printing_record_items?.length ? record.printing_record_items.map(i => ({
      id: i.id, garment_type: i.garment_type, quantity: Number(i.quantity), unit_price: Number(i.unit_price),
      sticker_printing: Boolean(i.sticker_printing), sticker_quantity: Number(i.sticker_quantity || 0),
      sticker_unit_cost: Number(i.sticker_unit_cost || 0), metres_used: Number(i.metres_used || 0),
    })) : [{ garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]);
    setInitialPayment(0); window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteRecord = async (record: RecordRow) => {
    const label = record.school_customer || fmtDate(record.record_date);
    if (!window.confirm(`Delete the printing record for ${label}? Its clothing lines and payment history will also be deleted. This cannot be undone.`)) return;
    const { error } = await supabase.from("printing_records" as any).delete().eq("id", record.id);
    if (error) toast.error(error.message);
    else {
      if (editingRecordId === record.id) {
        setEditingRecordId(null); setItems([{ garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]);
        setCustomer(""); setNotes(""); setActivity("printed"); setRecordDate(today());
      }
      toast.success("Printing record deleted"); await refresh();
    }
  };

  const cancelEdit = () => {
    setEditingRecordId(null); setRecordDate(today()); setActivity("printed"); setCustomer(""); setNotes("");
    setItems([{ garment_type: "", quantity: 1, unit_price: 0, sticker_printing: false, sticker_quantity: 0, sticker_unit_cost: 0, metres_used: 0 }]); setInitialPayment(0);
  };

  const addPayment = async (recordId: string) => {
    const amount = Number(paymentDrafts[recordId]);
    if (!Number.isFinite(amount) || amount <= 0) { toast.error("Enter a valid payment amount"); return; }
    const record = records.find(r => r.id === recordId);
    if (!record || receivedFor(record) + amount > totalFor(record)) { toast.error("Payment cannot exceed the outstanding balance"); return; }
    const { error } = await supabase.from("printing_record_payments" as any).insert({ record_id: recordId, amount });
    if (error) toast.error(error.message); else { toast.success("Payment added to history"); setPaymentDrafts(p => ({ ...p, [recordId]: "" })); await refresh(); }
  };

  const saveGoal = async () => {
    if (!goalTitle.trim()) { toast.error("Enter a goal name"); return; }
    const { error } = await supabase.from("personal_goals" as any).insert({
      title: goalTitle.trim(), notes: goalNotes.trim() || null, target_amount: goalAmount ? Number(goalAmount) : null,
      target_year: Number(goalYear), target_month: goalMonth === "none" ? null : Number(goalMonth), deadline: goalDeadline || null,
    });
    if (error) toast.error(error.message); else { toast.success("Goal saved"); setGoalTitle(""); setGoalAmount(""); setGoalMonth("none"); setGoalDeadline(""); setGoalNotes(""); await refresh(); }
  };

  const updateGoalStatus = async (goal: Goal, status: string) => {
    const { error } = await supabase.from("personal_goals" as any).update({ status, completed_at: status === "completed" ? new Date().toISOString() : null, updated_at: new Date().toISOString() }).eq("id", goal.id);
    if (error) toast.error(error.message); else await refresh();
  };

  const saveTarget = async () => {
    const value = Number(targetValue);
    if (!value || value <= 0 || targetEnd < targetStart) { toast.error("Enter a valid target and date range"); return; }
    if (targetPeriod !== "annual" && !targets.some(t => t.period_type === "annual" && t.starts_on <= targetStart && t.ends_on >= targetEnd)) { toast.error("Set the annual target for this date range first"); return; }
    const { error } = await supabase.from("printing_targets" as any).insert({ period_type: targetPeriod, metric: targetMetric, target_value: value, starts_on: targetStart, ends_on: targetEnd });
    if (error) toast.error(error.message); else { toast.success("Target saved. Previous targets are preserved."); setTargetValue(""); await refresh(); }
  };

  const saveSettings = async () => {
    if (settings.reminder_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.reminder_email)) { toast.error("Enter a valid email address"); return; }
    const { error } = await supabase.from("records_goals_settings" as any).upsert({ id: 1, reminder_email: settings.reminder_email?.trim() || null, reminder_frequency: settings.reminder_frequency, reminders_enabled: settings.reminders_enabled, available_for_goals: Number(settings.available_for_goals) || 0, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else toast.success("Reminder settings saved");
  };

  const recommendationGoals = useMemo(() => {
    let remaining = Number(settings.available_for_goals) || 0;
    const selected: Goal[] = [];
    [...goals].filter(g => g.status !== "completed" && Number(g.target_amount) > 0).sort((a,b) => Number(a.target_amount)-Number(b.target_amount)).forEach(goal => {
      const amount = Number(goal.target_amount);
      if (amount <= remaining) { selected.push(goal); remaining -= amount; }
    });
    return selected;
  }, [goals, settings.available_for_goals]);
  const outstanding = Math.max(0, totals.charged - totals.received);

  if (loading) return <AdminLayout><div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div></AdminLayout>;

  return <AdminLayout>
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-foreground">Records & Goals</h1><p className="text-sm text-muted-foreground">Keep printing activity, payments, targets and personal plans in one place.</p></div>
        <Button variant="outline" onClick={() => void refresh()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="Garments printed" value={totals.garments.toLocaleString("en-KE")} icon={<Printer className="h-5 w-5" />} />
        <Stat title="Amount charged" value={cash(totals.charged)} icon={<TrendingUp className="h-5 w-5" />} />
        <Stat title="Money received" value={cash(totals.received)} icon={<Wallet className="h-5 w-5" />} />
        <Stat title="Outstanding balance" value={cash(outstanding)} icon={<Wallet className="h-5 w-5" />} />
        <Stat title="Sticker production cost" value={cash(totals.stickerCost)} icon={<Printer className="h-5 w-5" />} />
        <Stat title="Earnings after stickers" value={cash(totals.charged - totals.stickerCost)} icon={<TrendingUp className="h-5 w-5" />} />
      </div>
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="h-auto flex flex-wrap justify-start gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="printing">Printing records</TabsTrigger><TabsTrigger value="goals">My goals</TabsTrigger><TabsTrigger value="targets">Business targets</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger><TabsTrigger value="settings">Email settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-base">Recent printing activity</CardTitle></CardHeader><CardContent className="space-y-3">
              {records.slice(0,5).length ? records.slice(0,5).map(r => <RecordSummary key={r.id} record={r} />) : <Empty>No printing records yet. Add your first daily entry.</Empty>}
            </CardContent></Card>
            <Card><CardHeader><CardTitle className="text-base">Goal guidance</CardTitle></CardHeader><CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">Available for goals: <strong className="text-foreground">{cash(Number(settings.available_for_goals))}</strong></p>
              {recommendationGoals.length ? recommendationGoals.map(g => <div key={g.id} className="rounded-lg border p-3"><Badge variant="secondary">Within available amount</Badge><p className="mt-1 font-medium">{g.title}</p><p className="text-sm text-muted-foreground">{cash(Number(g.target_amount))}</p></div>) : <p className="rounded-lg bg-muted p-3 text-sm">No pending goal currently fits the available amount. Keep building your available funds and update the figure after business commitments are considered.</p>}
            </CardContent></Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader><CardTitle className="text-base">Production and payments</CardTitle></CardHeader><CardContent><ChartView data={chartData} /></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Clothing types printed</CardTitle></CardHeader><CardContent>{typeChartData.length?<div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={typeChartData} layout="vertical" margin={{left:12}}><CartesianGrid strokeDasharray="3 3"/><XAxis type="number"/><YAxis type="category" dataKey="type" width={100}/><Tooltip/><Bar dataKey="garments" name="Pieces" fill="#d4af37"/></BarChart></ResponsiveContainer></div>:<Empty>Clothing breakdown appears after printing records are added.</Empty>}</CardContent></Card></div>
        </TabsContent>
        <TabsContent value="printing" className="space-y-4">
          <Card><CardHeader><CardTitle className="text-base">{editingRecordId ? "Edit printing record" : "Add daily printing record"}</CardTitle></CardHeader><CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Date"><Input type="date" value={recordDate} onChange={e=>setRecordDate(e.target.value)} /></Field>
              <Field label="Activity"><Select value={activity} onValueChange={v=>setActivity(v as "printed"|"no_print")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="printed">Printing done</SelectItem><SelectItem value="no_print">No printing today</SelectItem></SelectContent></Select></Field>
              <Field label="School / customer (optional)"><Input value={customer} onChange={e=>setCustomer(e.target.value)} placeholder="School or customer name" /></Field>
            </div>
            {activity === "printed" && <>
              <div className="space-y-3">
                <div className="flex items-center justify-between"><Label>Clothing printed</Label><Button size="sm" variant="outline" onClick={addItem}><Plus className="mr-1 h-4 w-4" />Add clothing type</Button></div>
                {items.map((item,index)=><div key={item.id || index} className="space-y-3 rounded-lg border p-3">
                  <div className="grid gap-2 sm:grid-cols-[1.4fr_.7fr_.8fr_auto]">
                    <Field label="Clothing type"><Input value={item.garment_type} onChange={e=>updateItem(index,"garment_type",e.target.value)} placeholder="e.g. Shirts" /></Field>
                    <Field label="Pieces"><Input type="number" min="1" value={item.quantity} onChange={e=>updateItem(index,"quantity",e.target.value)} /></Field>
                    <Field label="Printing charge each (KSh)"><Input type="number" min="0" step="0.01" value={item.unit_price} onChange={e=>updateItem(index,"unit_price",e.target.value)} /></Field>
                    <div className="flex items-end"><Button variant="ghost" size="icon" disabled={items.length===1} onClick={()=>setItems(p=>p.filter((_,i)=>i!==index))}><Trash2 className="h-4 w-4" /></Button></div>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={item.sticker_printing} onChange={e=>updateItem(index,"sticker_printing",e.target.checked)} /> Stickers included for this clothing type</label>
                  {item.sticker_printing && <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Number of stickers"><Input type="number" min="0" step="1" value={item.sticker_quantity} onChange={e=>updateItem(index,"sticker_quantity",e.target.value)} /></Field>
                    <Field label="Cost per sticker (KSh)"><Input type="number" min="0" step="0.01" value={item.sticker_unit_cost} onChange={e=>updateItem(index,"sticker_unit_cost",e.target.value)} /></Field>
                    <Field label="Metres used"><Input type="number" min="0" step="0.001" value={item.metres_used} onChange={e=>updateItem(index,"metres_used",e.target.value)} /></Field>
                    <div className="rounded-md bg-muted p-2"><p className="text-xs text-muted-foreground">Sticker cost</p><p className="font-semibold">{cash(item.sticker_quantity * item.sticker_unit_cost)}</p></div>
                  </div>}
                </div>)}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Garments</p><p className="text-lg font-semibold">{items.reduce((n,i)=>n+i.quantity,0)}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Total charged</p><p className="text-lg font-semibold">{cash(items.reduce((n,i)=>n+i.quantity*i.unit_price,0))}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Total stickers</p><p className="text-lg font-semibold">{items.reduce((n,i)=>n+(i.sticker_printing?i.sticker_quantity:0),0)}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Metres used</p><p className="text-lg font-semibold">{items.reduce((n,i)=>n+(i.sticker_printing?i.metres_used:0),0).toFixed(3)}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Total sticker cost</p><p className="text-lg font-semibold">{cash(items.reduce((n,i)=>n+(i.sticker_printing?i.sticker_quantity*i.sticker_unit_cost:0),0))}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Earnings after stickers</p><p className="text-lg font-semibold">{cash(items.reduce((n,i)=>n+i.quantity*i.unit_price,0)-items.reduce((n,i)=>n+(i.sticker_printing?i.sticker_quantity*i.sticker_unit_cost:0),0))}</p></div>
                {!editingRecordId && <Field label="Payment received now (KSh)"><Input type="number" min="0" value={initialPayment} onChange={e=>setInitialPayment(Number(e.target.value))} /></Field>}
              </div>
            </>}
            <Field label="Notes (optional)"><Textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={2} placeholder="Any useful details" /></Field>
            <div className="flex flex-wrap gap-2"><Button onClick={()=>void saveRecord()} disabled={saving}>{saving?<Loader2 className="mr-2 h-4 w-4 animate-spin"/>:editingRecordId?<Pencil className="mr-2 h-4 w-4"/>:<Plus className="mr-2 h-4 w-4"/>}{editingRecordId?"Update record":"Save daily record"}</Button>{editingRecordId && <Button variant="outline" onClick={cancelEdit} disabled={saving}><X className="mr-2 h-4 w-4"/>Cancel edit</Button>}</div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Production history</CardTitle></CardHeader><CardContent className="space-y-3">
            {records.length ? records.map(r=><div key={r.id} className="space-y-3 rounded-lg border p-3">
              <div className="flex flex-wrap items-start justify-between gap-3"><RecordSummary record={r} /><div className="flex shrink-0 gap-1"><Button size="sm" variant="outline" onClick={()=>startEditRecord(r)}><Pencil className="mr-1 h-3.5 w-3.5"/>Edit</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={()=>void deleteRecord(r)}><Trash2 className="mr-1 h-3.5 w-3.5"/>Delete</Button></div></div>
              {r.activity_status==="printed" && <div className="space-y-2 text-sm text-muted-foreground">{r.printing_record_items.map(i=><div key={i.id} className="rounded-md bg-muted/50 p-2">
                  <div className="flex justify-between gap-2"><span>{i.garment_type} · {i.quantity} garments × {cash(Number(i.unit_price))}</span><span>{cash(i.quantity*i.unit_price)}</span></div>
                  {i.sticker_printing && <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs"><span>{i.sticker_quantity} stickers × {cash(Number(i.sticker_unit_cost))} · {Number(i.metres_used).toFixed(3)} m</span><span>Sticker cost: {cash(i.sticker_quantity*i.sticker_unit_cost)}</span></div>}
                </div>)}
                <div className="flex flex-wrap justify-between gap-2 border-t pt-2 text-foreground"><span>Charged {cash(totalFor(r))} · Sticker cost {cash(stickerCostFor(r))} · Earnings after stickers {cash(totalFor(r)-stickerCostFor(r))}</span><Badge variant={receivedFor(r)>=totalFor(r)?"default":receivedFor(r)>0?"secondary":"destructive"}>{receivedFor(r)>=totalFor(r)?"Paid":receivedFor(r)>0?"Part-paid":"Unpaid"}</Badge></div>
                <p className="text-xs">Total stickers: {stickerCountFor(r)} · Material used: {metresFor(r).toFixed(3)} m</p>
                {totalFor(r)>receivedFor(r) && <div className="flex flex-wrap gap-2 pt-1"><Input className="max-w-44" type="number" min="1" placeholder="Add payment KSh" value={paymentDrafts[r.id]||""} onChange={e=>setPaymentDrafts(p=>({...p,[r.id]:e.target.value}))}/><Button size="sm" variant="outline" onClick={()=>void addPayment(r.id)}>Record later payment</Button></div>}
                {r.printing_record_payments.length>0 && <details className="pt-1"><summary className="cursor-pointer text-xs">Payment history ({r.printing_record_payments.length})</summary>{r.printing_record_payments.map(p=><p key={p.id} className="text-xs">{fmtDate(p.paid_at.slice(0,10))} · {cash(Number(p.amount))} {p.notes||""}</p>)}</details>}
              </div>}
            </div>) : <Empty>No daily records saved yet.</Empty>}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="goals" className="space-y-4">
          <Card><CardHeader><CardTitle className="text-base">Add a personal goal</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Goal"><Input value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="e.g. Buy a mattress" /></Field>
            <Field label="Estimated cost (KSh)"><Input type="number" min="0" value={goalAmount} onChange={e=>setGoalAmount(e.target.value)} placeholder="Optional" /></Field>
            <Field label="Year"><Input type="number" value={goalYear} onChange={e=>setGoalYear(e.target.value)} /></Field>
            <Field label="Month (optional)"><Select value={goalMonth} onValueChange={setGoalMonth}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Any month / year goal</SelectItem>{Array.from({length:12},(_,i)=><SelectItem key={i+1} value={String(i+1)}>{new Date(2000,i,1).toLocaleString("en",{month:"long"})}</SelectItem>)}</SelectContent></Select></Field>
            <Field label="Deadline (optional)"><Input type="date" value={goalDeadline} onChange={e=>setGoalDeadline(e.target.value)} /></Field>
            <Field label="Notes (optional)"><Input value={goalNotes} onChange={e=>setGoalNotes(e.target.value)} /></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Button onClick={()=>void saveGoal()}><Plus className="mr-2 h-4 w-4"/>Save goal</Button></div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">My goals and plans</CardTitle></CardHeader><CardContent className="space-y-3">
            {goals.length ? goals.map(g=><div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div className="min-w-0"><p className="font-medium">{g.title}</p><p className="text-xs text-muted-foreground">{g.target_month?new Date(2000,g.target_month-1,1).toLocaleString("en",{month:"long"}):"Any time"} {g.target_year}{g.deadline? ` · Due ${fmtDate(g.deadline)}`:""}{g.target_amount? ` · ${cash(Number(g.target_amount))}`:""}</p>{g.notes&&<p className="text-sm text-muted-foreground">{g.notes}</p>}</div><div className="flex items-center gap-2"><Badge variant={g.status==="completed"?"default":g.status==="in_progress"?"secondary":"outline"}>{g.status.replace(/_/g," ")}</Badge><Select value={g.status} onValueChange={v=>void updateGoalStatus(g,v)}><SelectTrigger className="w-36"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="pending">Pending</SelectItem><SelectItem value="in_progress">In progress</SelectItem><SelectItem value="completed">Completed</SelectItem></SelectContent></Select></div></div>) : <Empty>No personal goals yet.</Empty>}
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="targets" className="space-y-4">
          <Card><CardHeader><CardTitle className="text-base">Set a business target</CardTitle></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Period"><Select value={targetPeriod} onValueChange={setTargetPeriod}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="annual">Annual</SelectItem><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="weekly">Weekly</SelectItem></SelectContent></Select></Field>
            <Field label="Measure"><Select value={targetMetric} onValueChange={setTargetMetric}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="garments">Garments</SelectItem><SelectItem value="revenue">Money received (KSh)</SelectItem></SelectContent></Select></Field>
            <Field label="Target"><Input type="number" min="1" value={targetValue} onChange={e=>setTargetValue(e.target.value)} /></Field>
            <Field label="Starts"><Input type="date" value={targetStart} onChange={e=>setTargetStart(e.target.value)} /></Field>
            <Field label="Ends"><Input type="date" value={targetEnd} onChange={e=>setTargetEnd(e.target.value)} /></Field>
            <div className="sm:col-span-2 lg:col-span-5"><Button onClick={()=>void saveTarget()}><Target className="mr-2 h-4 w-4"/>Save target</Button></div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Saved target history</CardTitle></CardHeader><CardContent className="space-y-2">{targets.length?targets.map(t=>{const actual=t.metric==="garments"?records.filter(r=>r.record_date>=t.starts_on&&r.record_date<=t.ends_on).reduce((sum,r)=>sum+r.printing_record_items.reduce((n,i)=>n+i.quantity,0),0):records.reduce((sum,r)=>sum+r.printing_record_payments.filter(p=>p.paid_at.slice(0,10)>=t.starts_on&&p.paid_at.slice(0,10)<=t.ends_on).reduce((n,p)=>n+Number(p.amount),0),0);const pct=Math.min(100,Math.round(actual/Number(t.target_value)*100));return <div key={t.id} className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><span className="capitalize">{t.period_type} · {t.metric}</span><strong>{Number(t.target_value).toLocaleString("en-KE")}</strong><span className="text-xs text-muted-foreground">{fmtDate(t.starts_on)} – {fmtDate(t.ends_on)}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{width:pct+"%"}}/></div><p className="text-xs text-muted-foreground">{actual.toLocaleString("en-KE")} achieved · {pct}%</p></div>}):<Empty>No targets set yet.</Empty>}</CardContent></Card>
        </TabsContent>
        <TabsContent value="reports" className="space-y-4">
          <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">Production report</CardTitle><Select value={range} onValueChange={setRange}><SelectTrigger className="w-44"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="14">Last 2 weeks</SelectItem><SelectItem value="30">Last month</SelectItem><SelectItem value="90">Last 3 months</SelectItem><SelectItem value="365">Last year</SelectItem><SelectItem value="custom">Custom dates</SelectItem><SelectItem value="all">All records</SelectItem></SelectContent></Select></div></CardHeader><CardContent className="space-y-4">
            {range === "custom" && <div className="grid max-w-xl gap-3 sm:grid-cols-2"><Field label="From"><Input type="date" value={customFrom} onChange={e=>setCustomFrom(e.target.value)} /></Field><Field label="To"><Input type="date" value={customTo} onChange={e=>setCustomTo(e.target.value)} /></Field></div>}
            <div className="grid gap-3 sm:grid-cols-3"><Stat title="Garments" value={visibleRecords.reduce((n,r)=>n+r.printing_record_items.reduce((s,i)=>s+i.quantity,0),0).toLocaleString("en-KE")}/><Stat title="Charged" value={cash(visibleRecords.reduce((n,r)=>n+totalFor(r),0))}/><Stat title="Received" value={cash(visiblePayments.reduce((n,p)=>n+Number(p.amount),0))}/></div>
            <ChartView data={chartData}/>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Compare different years</CardTitle></CardHeader><CardContent className="space-y-3"><div className="flex flex-wrap gap-3"><Field label="First year"><Input type="number" value={compareYearOne} onChange={e=>setCompareYearOne(e.target.value)}/></Field><Field label="Second year"><Input type="number" value={compareYearTwo} onChange={e=>setCompareYearTwo(e.target.value)}/></Field></div><div className="grid gap-3 sm:grid-cols-2">{yearlyComparison.map(y=><div key={y.year} className="rounded-lg border p-3"><p className="font-semibold">{y.year}</p><p className="text-sm">Garments: {y.garments.toLocaleString("en-KE")}</p><p className="text-sm">Charged: {cash(y.charged)}</p><p className="text-sm">Received: {cash(y.received)}</p></div>)}</div></CardContent></Card><Card><CardHeader><CardTitle className="text-base">Personal goal summary</CardTitle></CardHeader><CardContent><p className="text-sm">Completed {goals.filter(g=>g.status==="completed").length} of {goals.length} goals ({goals.length?Math.round(goals.filter(g=>g.status==="completed").length/goals.length*100):0}%).</p></CardContent></Card>
        </TabsContent>
        <TabsContent value="settings" className="space-y-4">
          <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><Mail className="h-4 w-4"/>Email reminders</CardTitle></CardHeader><CardContent className="space-y-4">
            <Field label="Email address to receive reminders"><Input type="email" value={settings.reminder_email||""} onChange={e=>setSettings(s=>({...s,reminder_email:e.target.value}))} placeholder="Enter your preferred email address"/></Field>
            <Field label="How often should reminders be sent?"><Select value={settings.reminder_frequency} onValueChange={v=>setSettings(s=>({...s,reminder_frequency:v}))}><SelectTrigger className="max-w-sm"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="weekly">Every week</SelectItem><SelectItem value="fortnightly">Every two weeks</SelectItem><SelectItem value="monthly">Every month</SelectItem></SelectContent></Select></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.reminders_enabled} onChange={e=>setSettings(s=>({...s,reminders_enabled:e.target.checked}))}/>Enable email reminders</label>
            <div className="max-w-sm space-y-1"><Label>Available for personal goals (KSh)</Label><Input type="number" min="0" value={settings.available_for_goals} onChange={e=>setSettings(s=>({...s,available_for_goals:Number(e.target.value)}))}/><p className="text-xs text-muted-foreground">Enter what is genuinely available after business expenses and commitments. Recommendations use this amount, not total sales.</p></div>
            <Button onClick={()=>void saveSettings()}>Save reminder settings</Button>
            <p className="text-xs text-muted-foreground">Emails use the store's existing Gmail sender. Scheduled delivery must be activated once the Supabase function and scheduler are deployed.</p>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Reminder history</CardTitle></CardHeader><CardContent>{emailLogs.length ? <div className="space-y-2">{emailLogs.map(log=><div key={log.id} className="flex flex-wrap justify-between gap-2 rounded-lg border p-3 text-sm"><span>{log.recipient_email}</span><span>{new Date(log.sent_at).toLocaleString("en-KE")}</span><span>{Number(log.summary?.garments||0)} garments · {cash(Number(log.summary?.received||0))} received</span></div>)}</div> : <p className="text-sm text-muted-foreground">No reminder emails have been sent yet.</p>}</CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  </AdminLayout>;
}

function Stat({title,value,icon}:{title:string;value:string;icon?:React.ReactNode}) { return <Card><CardContent className="flex items-center justify-between gap-3 p-4"><div><p className="text-xs text-muted-foreground">{title}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>{icon&&<span className="text-muted-foreground">{icon}</span>}</CardContent></Card>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>; }
function Empty({children}:{children:React.ReactNode}) { return <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">{children}</p>; }
function RecordSummary({record}:{record:RecordRow}) { const charged=totalFor(record); const paid=receivedFor(record); const pieces=record.printing_record_items.reduce((n,i)=>n+i.quantity,0); return <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{fmtDate(record.record_date)} · {record.school_customer||"No school/customer specified"}</p><p className="text-xs text-muted-foreground">{record.activity_status==="no_print"?"No printing recorded":`${pieces} garments · Charged ${cash(charged)} · Received ${cash(paid)}`}</p>{record.notes&&<p className="text-xs text-muted-foreground">{record.notes}</p>}</div><Badge variant={record.activity_status==="no_print"?"outline":"secondary"}>{record.activity_status==="no_print"?"No printing":paid>=charged?"Fully paid":paid>0?"Partially paid":"Unpaid"}</Badge></div>; }
function ChartView({data}:{data:{month:string;garments:number;received:number}[]}) { return data.length ? <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="month"/><YAxis/><Tooltip/><Bar dataKey="garments" name="Garments printed" fill="#1e3a8a"/><Bar dataKey="received" name="Money received (KSh)" fill="#d4af37"/></BarChart></ResponsiveContainer></div> : <p className="py-8 text-center text-sm text-muted-foreground">Charts will appear once records are added.</p>; }
