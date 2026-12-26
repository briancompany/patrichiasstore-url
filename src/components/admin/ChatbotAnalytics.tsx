import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format, formatDistanceToNow } from 'date-fns';
import { Loader2, RefreshCw, Trash2, MessageSquare, Search, Clock, UserRound, AlertTriangle, Sparkles, Send, ChevronRight, MessagesSquare } from 'lucide-react';
import { toast } from 'sonner';

type ChatSession = {
  id: string; created_at: string; updated_at: string; message_count: number;
  resolved: boolean; lead_captured: boolean; phone_hash: string | null; language: string | null;
  customer?: { name: string | null; phone: string | null; email: string | null; school: string | null };
};
type ChatMessage = {
  id: string; session_id: string; role: 'user' | 'assistant'; content: string;
  meta: Record<string, unknown> | null; created_at: string;
};
type Customer = {
  key: string; name: string; phone: string | null; email: string | null; school: string | null;
  sessions: ChatSession[]; lastActive: string; messageCount: number;
};

async function adminAction(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('chat-admin', { body });
  if (error) {
    let detail = error.message || 'Admin action failed';
    try {
      const response = (error as { context?: Response }).context;
      const payload = await response?.json();
      if (payload?.error) detail = payload.error;
    } catch { /* retain safe generic detail */ }
    throw new Error(detail);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

const avatarFaces = ['🌸', '🦊', '🐼', '🐱', '🐰', '🦋', '🐻', '🌙'];
function avatarFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return avatarFaces[hash % avatarFaces.length];
}
function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'G';
}

export function ChatbotAnalytics() {
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const queryClient = useQueryClient();

  const sessionsQ = useQuery({
    queryKey: ['chatbot-admin-sessions'],
    queryFn: async () => {
      const all: ChatSession[] = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error } = await supabase.from('chat_sessions')
          .select('id, created_at, updated_at, message_count, resolved, lead_captured, phone_hash, language')
          .gt('message_count', 0).order('updated_at', { ascending: false }).range(from, from + pageSize - 1);
        if (error) throw error;
        const page = (data ?? []) as ChatSession[];
        all.push(...page);
        if (page.length < pageSize) break;
        from += pageSize;
      }
      const ids = all.map((session) => session.id);
      if (ids.length) {
        const { data: leads, error } = await supabase.from('chat_leads')
          .select('session_id, name, phone, email, school')
          .in('session_id', ids).order('created_at', { ascending: true });
        if (error) throw error;
        const firstLead = new Map<string, NonNullable<ChatSession['customer']>>();
        (leads ?? []).forEach((lead) => {
          if (lead.session_id && !firstLead.has(lead.session_id)) {
            firstLead.set(lead.session_id, { name: lead.name, phone: lead.phone, email: lead.email, school: lead.school });
          }
        });
        all.forEach((session) => { session.customer = firstLead.get(session.id); });
      }
      return all;
    },
    refetchInterval: 30000,
  });

  const customers = useMemo<Customer[]>(() => {
    const groups = new Map<string, Customer>();
    (sessionsQ.data ?? []).forEach((session) => {
      const details = session.customer;
      const name = details?.name?.trim() || 'Guest customer';
      const phone = details?.phone?.trim() || null;
      const identity = phone ? `phone:${phone.replace(/\D/g, '')}` : details?.email ? `email:${details.email.toLowerCase()}` : details?.name ? `name:${details.name.trim().toLowerCase()}` : `guest:${session.id}`;
      const existing = groups.get(identity);
      if (existing) {
        existing.sessions.push(session);
        existing.messageCount += session.message_count || 0;
        if (new Date(session.updated_at) > new Date(existing.lastActive)) existing.lastActive = session.updated_at;
        existing.email ||= details?.email || null;
        existing.school ||= details?.school || null;
        existing.phone ||= phone;
      } else {
        groups.set(identity, { key: identity, name, phone, email: details?.email || null, school: details?.school || null, sessions: [session], lastActive: session.updated_at, messageCount: session.message_count || 0 });
      }
    });
    return [...groups.values()].sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime());
  }, [sessionsQ.data]);

  const filteredCustomers = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => [c.name, c.phone, c.email, c.school, ...c.sessions.map((s) => s.id)].some((v) => v?.toLowerCase().includes(q)));
  }, [customers, filter]);

  const selectedCustomer = customers.find((c) => c.key === selectedCustomerKey) ?? null;
  const activeSession = selectedCustomer?.sessions.find((s) => s.id === selectedSessionId) ?? selectedCustomer?.sessions[0] ?? null;

  const messagesQ = useQuery({
    queryKey: ['chatbot-admin-messages', activeSession?.id],
    enabled: !!activeSession?.id,
    queryFn: async () => {
      const all: ChatMessage[] = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error } = await supabase.from('chat_messages')
          .select('id, session_id, role, content, meta, created_at')
          .eq('session_id', activeSession!.id).order('created_at', { ascending: true })
          .order('id', { ascending: true }).range(from, from + pageSize - 1);
        if (error) throw error;
        const page = (data ?? []) as ChatMessage[];
        all.push(...page);
        if (page.length < pageSize) break;
        from += pageSize;
      }
      return all;
    },
  });

  const leadsQ = useQuery({
    queryKey: ['chatbot-admin-leads', activeSession?.id],
    enabled: !!activeSession?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from('chat_leads')
        .select('id, name, phone, email, school, interest, lead_type, is_handled, created_at')
        .eq('session_id', activeSession!.id).order('created_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const metricsQ = useQuery({
    queryKey: ['chatbot-analytics'],
    queryFn: async () => {
      const [{ count: total }, { count: resolvedCount }, { data: logs }] = await Promise.all([
        supabase.from('chat_sessions').select('id', { count: 'exact', head: true }).gt('message_count', 0),
        supabase.from('chat_sessions').select('id', { count: 'exact', head: true }).gt('message_count', 0).eq('resolved', true),
        supabase.from('chat_logs').select('response_ms, schools_queried, failed, error, query_preview, created_at').order('created_at', { ascending: false }).limit(1000),
      ]);
      const ok = (logs ?? []).filter((l) => !l.failed && l.response_ms);
      const avg = ok.length ? Math.round(ok.reduce((a, l) => a + (l.response_ms ?? 0), 0) / ok.length) : 0;
      const schools = new Map<string, number>();
      (logs ?? []).forEach((l) => (l.schools_queried ?? []).forEach((s: string) => schools.set(s, (schools.get(s) ?? 0) + 1)));
      return { total: total ?? 0, avg, rate: total ? Math.round(((resolvedCount ?? 0) / total) * 100) : 0, top: [...schools.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10), failed: (logs ?? []).filter((l) => l.failed).slice(0, 20) };
    },
    refetchInterval: 60000,
  });

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['chatbot-admin-sessions'] }),
      queryClient.invalidateQueries({ queryKey: ['chatbot-admin-messages'] }),
      queryClient.invalidateQueries({ queryKey: ['chatbot-admin-leads'] }),
      queryClient.invalidateQueries({ queryKey: ['chatbot-analytics'] }),
    ]);
  }

  async function deleteMessage(id: string) {
    if (!window.confirm('Permanently delete this message? This cannot be undone.')) return;
    try { await adminAction({ action: 'delete_message', messageId: id }); await refresh(); toast.success('Message permanently deleted'); }
    catch (e) { toast.error((e as Error).message); }
  }

  async function deleteConversation() {
    if (!activeSession || !window.confirm('Permanently delete this conversation and its messages? Related leads and technical logs will be retained.')) return;
    try {
      await adminAction({ action: 'delete_session', sessionId: activeSession.id });
      setSelectedSessionId(null);
      await refresh();
      toast.success('Conversation permanently deleted');
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-[#101d35] p-5 text-white shadow-lg sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[#d6b56d]/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#e2c47d]"><Sparkles className="h-4 w-4" /> Patrichia AI</div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Customer conversations</h2>
            <p className="mt-1 text-sm text-white/65">Every customer, every conversation, all in one place.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={sessionsQ.isFetching || metricsQ.isFetching} className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white">
            <RefreshCw className={`mr-2 h-4 w-4 ${sessionsQ.isFetching ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3"><p className="text-[10px] uppercase tracking-wider text-white/55 sm:text-xs">Conversations</p><p className="mt-1 text-xl font-semibold sm:text-2xl">{metricsQ.data?.total ?? '—'}</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3"><p className="text-[10px] uppercase tracking-wider text-white/55 sm:text-xs">Avg. response</p><p className="mt-1 text-xl font-semibold sm:text-2xl">{metricsQ.data ? `${(metricsQ.data.avg / 1000).toFixed(1)}s` : '—'}</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.06] p-3"><p className="text-[10px] uppercase tracking-wider text-white/55 sm:text-xs">Resolved</p><p className="mt-1 text-xl font-semibold sm:text-2xl">{metricsQ.data ? `${metricsQ.data.rate}%` : '—'}</p></div>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(280px,0.78fr)_minmax(0,1.7fr)]">
        <Card className="min-w-0 overflow-hidden rounded-2xl border-[#e8e2d7] shadow-sm">
          <div className="border-b bg-[#fbfaf7] p-4">
            <div className="mb-3 flex items-center justify-between"><div><h3 className="font-semibold text-[#17243b]">Your customers</h3><p className="text-xs text-muted-foreground">{customers.length} saved profiles</p></div><Badge className="border-[#e5d5ad] bg-[#f5eddb] text-[#80652d]">{customers.length} total</Badge></div>
            <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a customer..." className="h-10 rounded-xl border-[#e8e2d7] bg-white pl-9 focus-visible:ring-[#c7a65b]" /></div>
          </div>
          <div className="max-h-[68vh] min-h-[360px] space-y-1 overflow-y-auto p-2">
            {sessionsQ.isLoading && <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-[#b4934f]" /></div>}
            {!sessionsQ.isLoading && filteredCustomers.length === 0 && <div className="px-4 py-12 text-center"><UserRound className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" /><p className="text-sm font-medium">No customers found</p><p className="mt-1 text-xs text-muted-foreground">New conversations will appear here.</p></div>}
            {filteredCustomers.map((customer) => {
              const active = selectedCustomerKey === customer.key;
              return <button key={customer.key} onClick={() => { setSelectedCustomerKey(customer.key); setSelectedSessionId(customer.sessions[0]?.id ?? null); }} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-all ${active ? 'bg-[#172743] text-white shadow-md' : 'hover:bg-[#f7f4ed]'}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xl shadow-inner ${active ? 'border-[#d8bd7b]/50 bg-[#d8bd7b]/15' : 'border-[#eadfca] bg-gradient-to-br from-[#fffaf0] to-[#eee4d2]'}`} aria-hidden="true">{avatarFor(customer.key)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className={`truncate text-sm font-semibold ${active ? 'text-white' : 'text-[#17243b]'}`}>{customer.name}</span><span className={`shrink-0 text-[10px] ${active ? 'text-white/55' : 'text-muted-foreground'}`}>{formatDistanceToNow(new Date(customer.lastActive), { addSuffix: true })}</span></span>
                  <span className={`mt-1 block truncate text-xs ${active ? 'text-white/65' : 'text-muted-foreground'}`}>{customer.phone || customer.email || customer.school || 'Chat visitor'}</span>
                  <span className="mt-1 flex items-center gap-2"><span className={`text-[10px] ${active ? 'text-[#e6cb8d]' : 'text-muted-foreground'}`}>{customer.sessions.length} {customer.sessions.length === 1 ? 'chat' : 'chats'}</span><span className={`text-[10px] ${active ? 'text-white/40' : 'text-muted-foreground/60'}`}>·</span><span className={`text-[10px] ${active ? 'text-white/55' : 'text-muted-foreground'}`}>{customer.messageCount} messages</span></span>
                </span>
                <ChevronRight className={`h-4 w-4 shrink-0 ${active ? 'text-[#e6cb8d]' : 'text-muted-foreground/40'}`} />
              </button>;
            })}
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          {!selectedCustomer && <Card className="flex min-h-[520px] items-center justify-center rounded-2xl border-dashed"><CardContent className="text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f5eddb] text-3xl">💬</div><h3 className="font-semibold text-[#17243b]">Choose a customer</h3><p className="mt-1 max-w-xs text-sm text-muted-foreground">Select a name on the left to open their profile and browse all their chats.</p></CardContent></Card>}
          {selectedCustomer && activeSession && <>
            <Card className="overflow-hidden rounded-2xl border-[#e8e2d7] shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#fffdf8] to-[#f7f2e8] p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#e7d7b4] bg-white text-3xl shadow-sm">{avatarFor(selectedCustomer.key)}</div>
                  <div className="min-w-0"><h3 className="truncate text-lg font-semibold text-[#17243b]">{selectedCustomer.name}</h3><p className="truncate text-xs text-muted-foreground">{selectedCustomer.phone || selectedCustomer.email || 'Contact details not provided'}{selectedCustomer.school ? ` · ${selectedCustomer.school}` : ''}</p><p className="mt-1 text-[11px] text-[#9a7a38]">{selectedCustomer.sessions.length} conversations · Last active {formatDistanceToNow(new Date(selectedCustomer.lastActive), { addSuffix: true })}</p></div>
                </div>
                <div className="flex items-center gap-2"><Badge variant={activeSession.resolved ? 'secondary' : 'outline'}>{activeSession.resolved ? 'Resolved' : 'Open chat'}</Badge><Button variant="ghost" size="icon" title="Refresh inbox" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button></div>
              </div>
              {selectedCustomer.sessions.length > 1 && <div className="flex gap-2 overflow-x-auto border-t bg-white p-3">{selectedCustomer.sessions.map((session, index) => <button key={session.id} onClick={() => setSelectedSessionId(session.id)} className={`shrink-0 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${activeSession.id === session.id ? 'border-[#b99a57] bg-[#f7f0df] text-[#654e22]' : 'border-[#ece8df] hover:bg-muted/50'}`}><span className="block font-semibold">Chat {selectedCustomer.sessions.length - index}</span><span className="mt-0.5 block text-[10px] opacity-70">{format(new Date(session.created_at), 'dd MMM yyyy')} · {session.message_count} msgs</span></button>)}</div>}
            </Card>

            <Card className="overflow-hidden rounded-2xl border-[#e8e2d7] shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3"><div><h3 className="flex items-center gap-2 text-sm font-semibold text-[#17243b]"><MessagesSquare className="h-4 w-4 text-[#b4934f]" /> Chat history</h3><p className="text-[11px] text-muted-foreground">Started {format(new Date(activeSession.created_at), 'PPp')} · {activeSession.language || 'Language not detected'}</p></div><Button variant="outline" size="sm" className="h-8 text-xs text-destructive hover:bg-destructive/5" onClick={() => void deleteConversation()}><Trash2 className="mr-1.5 h-3.5 w-3.5" />Delete this chat</Button></div>
              <CardContent className="max-h-[62vh] min-h-[300px] space-y-4 overflow-y-auto bg-[#faf9f6] p-4 sm:p-5">
                {messagesQ.isLoading && <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-[#b4934f]" /></div>}
                {messagesQ.error && <p role="alert" className="text-sm text-destructive">Could not load transcript: {(messagesQ.error as Error).message}</p>}
                {!messagesQ.isLoading && messagesQ.data?.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No messages remain in this chat.</p>}
                {messagesQ.data?.map((m) => <div key={m.id} className={`group flex min-w-0 items-end gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#172743] text-sm text-[#e6cb8d]">✦</div>}
                  <div className={`min-w-0 max-w-[88%] rounded-2xl px-4 py-3 shadow-sm ${m.role === 'user' ? 'rounded-br-md bg-[#172743] text-white' : 'rounded-bl-md border border-[#eee8dc] bg-white text-[#283348]'}`}>
                    <div className={`mb-1.5 flex flex-wrap items-center gap-2 text-[10px] ${m.role === 'user' ? 'text-white/55' : 'text-muted-foreground'}`}><span className="font-semibold">{m.role === 'user' ? selectedCustomer.name : 'Patrichia AI'}</span><span>·</span><span>{format(new Date(m.created_at), 'h:mm a, dd MMM')}</span></div>
                    <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.content}</div>
                    {Array.isArray(m.meta?.cards) && <details className="mt-2 text-xs opacity-80"><summary className="cursor-pointer">View attached product cards</summary><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-black/5 p-2 text-[10px]">{JSON.stringify(m.meta?.cards, null, 2)}</pre></details>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100" title="Permanently delete message" onClick={() => void deleteMessage(m.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  {m.role === 'user' && <div className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e8ddc8] text-[10px] font-bold text-[#6d572c]">{initials(selectedCustomer.name)}</div>}
                </div>)}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-[#e8e2d7] shadow-sm">
              <div className="border-b px-4 py-3"><h3 className="flex items-center gap-2 text-sm font-semibold text-[#17243b]"><UserRound className="h-4 w-4 text-[#b4934f]" /> Customer details</h3></div>
              <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
                <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{selectedCustomer.name}</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Phone</p><p className="mt-1 text-sm font-medium">{selectedCustomer.phone || 'Not provided'}</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Email</p><p className="mt-1 break-all text-sm font-medium">{selectedCustomer.email || 'Not provided'}</p></div>
                <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">School</p><p className="mt-1 text-sm font-medium">{selectedCustomer.school || 'Not provided'}</p></div>
                {leadsQ.data?.length ? <div className="sm:col-span-2"><p className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">Enquiries submitted in this chat</p>{leadsQ.data.map((lead) => <div key={lead.id} className="mb-2 rounded-xl border border-[#eee8dc] bg-[#fffdf8] p-3"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{lead.lead_type || 'General enquiry'}</Badge><Badge variant={lead.is_handled ? 'secondary' : 'outline'}>{lead.is_handled ? 'Handled' : 'Needs follow-up'}</Badge><span className="text-[10px] text-muted-foreground">{format(new Date(lead.created_at), 'PPp')}</span></div><p className="mt-2 whitespace-pre-wrap break-words text-sm">{lead.interest || 'No additional details'}</p></div>)}</div> : null}
              </CardContent>
            </Card>
          </>}
        </div>
      </div>

      {metricsQ.data && <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-2xl"><CardContent className="p-4"><h3 className="mb-3 text-sm font-semibold text-[#17243b]">Top queried schools</h3>{metricsQ.data.top.length ? metricsQ.data.top.map(([school, count]) => <div key={school} className="flex justify-between border-b py-1.5 text-sm last:border-0"><span className="capitalize">{school}</span><Badge variant="secondary">{count}</Badge></div>) : <p className="text-sm text-muted-foreground">No school searches yet.</p>}</CardContent></Card>
        <Card className="rounded-2xl"><CardContent className="p-4"><h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#17243b]"><AlertTriangle className="h-4 w-4" /> Failed queries</h3>{metricsQ.data.failed.length ? metricsQ.data.failed.map((f, i) => <div key={i} className="border-b py-2 last:border-0"><p className="text-sm font-medium">{f.query_preview}</p><p className="text-xs text-muted-foreground">{format(new Date(f.created_at), 'PPp')} · {f.error || 'Unknown error'}</p></div>) : <p className="text-sm text-muted-foreground">No recorded failures.</p>}</CardContent></Card>
      </div>}
    </div>
  );
}
