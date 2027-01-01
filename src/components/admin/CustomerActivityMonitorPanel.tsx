import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity, Eye, MousePointerClick, Package, School, Search, ShoppingCart, MessageCircle, Phone, Radio } from 'lucide-react';
import { ActivityRadar } from '@/components/admin/ActivityRadar';

type CustomerEvent = {
  visitor_id: string;
  event_type: string;
  page: string | null;
  school: string | null;
  metadata: Record<string, unknown> | null;
  device_type: string | null;
  created_at: string;
};

const labels: Record<string, string> = {
  page_view: 'Page viewed',
  school_viewed: 'School viewed',
  product_viewed: 'Product viewed',
  search: 'Search',
  add_to_cart: 'Added to cart',
  checkout_started: 'Checkout started',
  order_completed: 'Order placed',
  chatbot_opened: 'Chatbot opened',
  chatbot_message_sent: 'Chatbot message',
  whatsapp_click: 'WhatsApp click',
  call_click: 'Phone click',
  click: 'Page interaction',
  time_on_page: 'Time on page',
};

const icons: Record<string, typeof Activity> = {
  page_view: Eye,
  school_viewed: School,
  product_viewed: Package,
  search: Search,
  add_to_cart: ShoppingCart,
  checkout_started: ShoppingCart,
  order_completed: ShoppingCart,
  whatsapp_click: MessageCircle,
  call_click: Phone,
  click: MousePointerClick,
};

export function CustomerActivityMonitorPanel() {
  const [eventType, setEventType] = useState('all');
  const [search, setSearch] = useState('');
  const eventsQuery = useQuery({
    queryKey: ['monitor-customer-activity'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('visitor_feed', {
        _since: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        _limit: 120,
      });
      if (error) throw error;
      return (data ?? []) as CustomerEvent[];
    },
    refetchInterval: 10000,
  });

  const events = eventsQuery.data ?? [];
  const filtered = useMemo(() => events.filter((event) => {
    const matchesType = eventType === 'all' || event.event_type === eventType;
    const haystack = [
      event.event_type, event.page ?? '', event.school ?? '',
      String(event.metadata?.name ?? ''), String(event.metadata?.query ?? ''),
    ].join(' ').toLowerCase();
    return matchesType && haystack.includes(search.toLowerCase());
  }), [events, eventType, search]);

  const eventTypes = Array.from(new Set(events.map((event) => event.event_type))).sort();
  const radarSignals = events.slice(0, 36).map((event, index) => ({
    id: `${event.visitor_id}-${event.event_type}-${event.created_at}-${index}`,
    label: labels[event.event_type] ?? event.event_type,
    category: event.event_type,
    occurredAt: event.created_at,
  }));

  return (
    <div className="space-y-4">
      <ActivityRadar
        title="CUSTOMER ACTIVITY RADAR"
        description="Live storefront navigation and product interactions from recorded visitor events"
        signals={radarSignals}
        live
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" />Customer navigation stream</CardTitle>
          <CardDescription>Anonymous visitor events from the last 24 hours. Refreshes automatically every 10 seconds.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search page, school or product…" />
            <Select value={eventType} onValueChange={setEventType}>
              <SelectTrigger><SelectValue placeholder="All event types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All event types</SelectItem>
                {eventTypes.map((type) => <SelectItem key={type} value={type}>{labels[type] ?? type}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {eventsQuery.isError && <p role="alert" className="text-sm text-destructive">Customer activity could not be loaded. Check admin analytics permissions and the visitor feed service.</p>}
          <div className="max-h-[620px] divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {eventsQuery.isLoading && <p className="p-5 text-sm text-muted-foreground">Loading recorded customer events…</p>}
            {!eventsQuery.isLoading && filtered.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No matching customer events in the last 24 hours.</p>}
            {filtered.map((event, index) => {
              const Icon = icons[event.event_type] ?? Activity;
              return (
                <div key={`${event.visitor_id}-${event.created_at}-${index}`} className="flex min-w-0 items-start gap-3 px-3 py-3 sm:px-4">
                  <div className="mt-0.5 rounded-lg bg-muted p-2"><Icon className="h-4 w-4 text-primary" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{labels[event.event_type] ?? event.event_type}</span>
                      <Badge variant="outline" className="text-[10px]">{event.device_type ?? 'device unknown'}</Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {String(event.metadata?.name ?? event.metadata?.query ?? event.page ?? 'Storefront interaction')}
                    </p>
                    {event.school && <p className="mt-0.5 text-xs text-muted-foreground">School: {event.school}</p>}
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">Visitor {event.visitor_id.slice(0, 8)}… · {new Date(event.created_at).toLocaleString()}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] leading-relaxed text-muted-foreground">Visitor identifiers are anonymous first-party IDs. This stream records site interactions; it does not reveal a visitor’s identity or confirm that a phone call connected.</p>
        </CardContent>
      </Card>
    </div>
  );
}
