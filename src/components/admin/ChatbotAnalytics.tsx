import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { Loader2, RefreshCw, Trash2, MessageSquare, Search, Clock, UserRound, AlertTriangle } from 'lucide-react';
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

export function ChatbotAnalytics() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const messagesQ = useQuery({
    queryKey: ['chatbot-admin-messages', selectedId],
    enabled: !!selectedId,
    queryFn: async () => {
      const all: ChatMessage[] = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data, error } = await supabase.from('chat_messages')
          .select('id, session_id, role, content, meta, created_at')
          .eq('session_id', selectedId!).order('created_at', { ascending: true })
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
    queryKey: ['chatbot-admin-leads', selectedId],
    enabled: !!selectedId,
    queryFn: async () => {
      const { data, error } = await supabase.from('chat_leads')
        .select('id, name, phone, email, school, interest, lead_type, is_handled, created_at')
        .eq('session_id', selectedId!).order('created_at', { ascending: true });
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
      return {
        total: total ?? 0, avg,
        rate: total ? Math.round(((resolvedCount ?? 0) / total) * 100) : 0,
        top: [...schools.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
        failed: (logs ?? []).filter((l) => l.failed).slice(0, 20),
      };
    },
    refetchInterval: 60000,
  });

  const sessions = sessionsQ.data ?? [];
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.id.toLowerCase().includes(q) || s.language?.toLowerCase().includes(q) || s.customer?.name?.toLowerCase().includes(q) || s.customer?.phone?.toLowerCase().includes(q) || s.customer?.email?.toLowerCase().includes(q) || s.customer?.school?.toLowerCase().includes(q) || format(new Date(s.updated_at), 'PPp').toLowerCase().includes(q));
  }, [sessions, filter]);
  const selected = sessions.find((s) => s.id === selectedId);
  const metrics = metricsQ.data;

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
    try {
      await adminAction({ action: 'delete_message', messageId: id });
      await refresh();
      toast.success('Message permanently deleted');
    } catch (e) { toast.error((e as Error).message); }
  }

  async function deleteConversation() {
    if (!selectedId || !window.confirm('Permanently delete this entire conversation and its messages? Related leads and technical logs will be retained. This cannot be undone.')) return;
    try {
      await adminAction({ action: 'delete_session', sessionId: selectedId });
      setSelectedId(null);
      await refresh();
      toast.success('Conversation permanently deleted');
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Chat conversations</h2>
          <p className="text-sm text-muted-foreground">Review complete customer transcripts, submitted details and chatbot performance.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refresh()} disabled={sessionsQ.isFetching || metricsQ.isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${sessionsQ.isFetching ? 'animate-spin' : ''}`} />Refresh
        </Button>
      </div>

      {metrics && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total conversations</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{metrics.total}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Average response time</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{(metrics.avg / 1000).toFixed(1)}s</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Resolution rate</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{metrics.rate}%</CardContent></Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.7fr)]">
        <Card className="min-w-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Conversation inbox</CardTitle>
            <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search conversations…" className="pl-8" /></div>
          </CardHeader>
          <CardContent className="max-h-[70vh] space-y-2 overflow-y-auto">
            {sessionsQ.isLoading && <Loader2 className="mx-auto h-5 w-5 animate-spin" />}
            {!sessionsQ.isLoading && filtered.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No conversations found.</p>}
            {filtered.map((s) => (
              <button key={s.id} onClick={() => setSelectedId(s.id)} className={`w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted/60 ${selectedId === s.id ? 'border-primary bg-primary/5' : 'border-border'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{format(new Date(s.updated_at), 'PPp')}</span>
                  <Badge variant={s.resolved ? 'secondary' : 'outline'}>{s.resolved ? 'Resolved' : 'Open'}</Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{s.message_count} messages</span><span>·</span><span>{s.language || 'Language unknown'}</span>
                  {s.lead_captured && <Badge variant="outline">Details submitted</Badge>}
                </div>
                {s.customer && <p className="mt-1 truncate text-xs font-medium text-foreground">{s.customer.name || 'Customer'}{s.customer.phone ? ` · ${s.customer.phone}` : ''}</p>}
                <p className="mt-1 truncate font-mono text-[10px] text-muted-foreground">{s.id}</p>
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          {!selected && <Card><CardContent className="flex min-h-64 flex-col items-center justify-center gap-2 text-center text-muted-foreground"><MessageSquare className="h-8 w-8" /><p className="text-sm">Select a conversation to read its full transcript.</p></CardContent></Card>}
          {selected && (
            <>
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="text-base">Conversation details</CardTitle>
                    <CardDescription className="mt-1 break-all font-mono text-[10px]">{selected.id}</CardDescription>
                    <p className="mt-2 text-xs text-muted-foreground"><Clock className="mr-1 inline h-3 w-3" />Started {format(new Date(selected.created_at), 'PPp')} · Updated {format(new Date(selected.updated_at), 'PPp')}</p>
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => void deleteConversation()}><Trash2 className="mr-2 h-4 w-4" />Delete conversation</Button>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Full message history</CardTitle><CardDescription>Messages are shown oldest to newest. Each message can be deleted individually.</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  {messagesQ.isLoading && <Loader2 className="mx-auto h-5 w-5 animate-spin" />}
                  {messagesQ.error && <p role="alert" className="text-sm text-destructive">Could not load transcript: {(messagesQ.error as Error).message}</p>}
                  {!messagesQ.isLoading && messagesQ.data?.length === 0 && <p className="text-sm text-muted-foreground">No messages remain in this conversation.</p>}
                  {messagesQ.data?.map((m) => (
                    <div key={m.id} className={`group flex min-w-0 gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`min-w-0 max-w-[92%] rounded-xl border px-3 py-2 ${m.role === 'user' ? 'border-primary/20 bg-primary/5' : 'bg-muted/50'}`}>
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-semibold uppercase">{m.role === 'user' ? 'Customer' : 'Patrichia assistant'}</span>
                          <span>{format(new Date(m.created_at), 'PPp')}</span>
                        </div>
                        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.content}</div>
                        {Array.isArray(m.meta?.cards) && <details className="mt-2 text-xs text-muted-foreground"><summary className="cursor-pointer">View attached cards</summary><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-2 text-[10px]">{JSON.stringify(m.meta?.cards, null, 2)}</pre></details>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive" title="Permanently delete message" onClick={() => void deleteMessage(m.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm flex items-center gap-2"><UserRound className="h-4 w-4" /> Customer details submitted</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {leadsQ.isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {!leadsQ.isLoading && leadsQ.data?.length === 0 && <p className="text-sm text-muted-foreground">No customer details were submitted in this conversation.</p>}
                  {leadsQ.data?.map((lead) => (
                    <div key={lead.id} className="rounded-lg border p-3 text-sm">
                      <p className="font-medium">{lead.name || 'Name not provided'} {lead.phone ? `· ${lead.phone}` : ''}</p>
                      {lead.email && <p className="text-muted-foreground">{lead.email}</p>}
                      {lead.school && <p className="text-muted-foreground">School: {lead.school}</p>}
                      <p className="mt-1 whitespace-pre-wrap break-words">{lead.interest}</p>
                      <div className="mt-2 flex flex-wrap gap-2"><Badge variant="outline">{lead.lead_type || 'general'}</Badge><Badge variant={lead.is_handled ? 'secondary' : 'outline'}>{lead.is_handled ? 'Handled' : 'Needs follow-up'}</Badge><span className="text-xs text-muted-foreground">{format(new Date(lead.created_at), 'PPp')}</span></div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {metrics && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-sm">Top queried schools</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{metrics.top.length ? metrics.top.map(([school, count]) => <div key={school} className="flex justify-between capitalize"><span>{school}</span><Badge variant="secondary">{count}</Badge></div>) : <p className="text-muted-foreground">No school searches yet.</p>}</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Failed queries</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">{metrics.failed.length ? metrics.failed.map((f, i) => <div key={i} className="border-b pb-2"><p className="font-medium">{f.query_preview}</p><p className="text-xs text-muted-foreground">{format(new Date(f.created_at), 'PPp')} · {f.error || 'Unknown error'}</p></div>) : <p className="text-muted-foreground">No recorded failures.</p>}</CardContent></Card>
        </div>
      )}
    </div>
  );
}
