import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '@/hooks/useStaffAuth';
import { useGeneralProducts, usePricingChart } from '@/hooks/useProductCache';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Trash2, Plus, Save } from 'lucide-react';
import { StaffLayout } from '@/components/layout/StaffLayout';
import { toast } from 'sonner';
import { normalizePhone, isValidKePhone } from '@/lib/phone';
import { downloadQuotation, printQuotation, whatsappQuotation, type QuotationPDFData } from '@/lib/quotation-pdf';
import { getStockInfo } from '@/lib/stock';

interface Line {
  product_id?: string | null;
  product_name: string;
  size: string;
  color: string;
  unit_price: number;
  quantity: number;
}
type ColourSizeRow = { size: string; quantity: number; unit_price: number };
type ColourGroup = { product_name: string; color: string; rows: ColourSizeRow[] };
type RfqDetails = {
  reference: string; website: string; specification: string; fabric: string; gsm: string;
  branding: string; production_lead_time: string; delivery_period: string; moq: string;
  sample_availability: string; sample_cost: string; payment_terms: string; delivery_charge: string;
  setup_charge: string; branding_charge: string; other_charges: string; other_charges_note: string;
  vat_rate: string; tax_details: string; disclaimer: string;
};
const emptyRfq: RfqDetails = {
  reference: '', website: '', specification: '', fabric: '', gsm: '', branding: '',
  production_lead_time: '', delivery_period: '', moq: '', sample_availability: '',
  sample_cost: '', payment_terms: '', delivery_charge: '0', setup_charge: '0',
  branding_charge: '0', other_charges: '0', other_charges_note: '', vat_rate: '16',
  tax_details: '', disclaimer: 'This quotation is for evaluation purposes only and does not constitute a purchase order.',
};
const amount = (v: string) => Math.max(0, Math.round(Number(v) || 0));

export default function QuotationNew() {
  const navigate = useNavigate();
  const { quotationId } = useParams<{ quotationId: string }>();
  const isEditing = Boolean(quotationId);
  const { staff, isLoading, isStaff } = useStaffAuth();
  const { products } = useGeneralProducts();
  const pricing = usePricingChart();
  const [mode, setMode] = useState<'standard' | 'rfq'>('standard');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState(0);
  const [validUntil, setValidUntil] = useState('');
  const [items, setItems] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);
  const [editLoading, setEditLoading] = useState(Boolean(quotationId));
  const [search, setSearch] = useState('');
  const [rfq, setRfq] = useState<RfqDetails>(emptyRfq);
  const [colourGroups, setColourGroups] = useState<ColourGroup[]>([]);

  useEffect(() => {
    if (!isLoading && !isStaff) navigate('/staff/login', { replace: true });
  }, [isLoading, isStaff, navigate]);

  useEffect(() => {
    if (!isStaff || !quotationId) return;
    let active = true;
    (async () => {
      try {
        const [{ data: quote, error: qe }, { data: savedItems, error: ie }] = await Promise.all([
          supabase.from('quotations').select('*').eq('id', quotationId).single(),
          supabase.from('quotation_items').select('product_id,product_name,size,color,unit_price,quantity').eq('quotation_id', quotationId).order('created_at', { ascending: true }),
        ]);
        if (qe) throw qe; if (ie) throw ie; if (!active) return;
        setCustomerName(quote.customer_name || ''); setCustomerPhone(quote.customer_phone || '');
        setCustomerEmail(quote.customer_email || ''); setNotes(quote.notes || '');
        setDiscount(Number(quote.discount) || 0); setValidUntil(quote.valid_until || '');
        const details = quote.rfq_details as (RfqDetails & { branding_charge_per_item?: number | string }) | null;
        setMode(details ? 'rfq' : 'standard');
        if (details) {
          const count = Math.max(1, (savedItems || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0));
          setRfq({ ...emptyRfq, ...details, branding_charge: String(details.branding_charge_per_item ?? Number(details.branding_charge || 0) / count) });
          const grouped = new Map<string, ColourGroup>();
          (savedItems || []).forEach((item) => { const key = `${item.product_name}|||${item.color || ''}`; const g = grouped.get(key) || { product_name: item.product_name, color: item.color || '', rows: [] }; g.rows.push({ size: item.size || '', quantity: Number(item.quantity) || 1, unit_price: Number(item.unit_price) || 0 }); grouped.set(key, g); });
          setColourGroups(Array.from(grouped.values()));
        } else setItems((savedItems || []).map((item) => ({ product_id: item.product_id, product_name: item.product_name, size: item.size || '', color: item.color || '', unit_price: Number(item.unit_price) || 0, quantity: Number(item.quantity) || 1 })));
      } catch (error) { console.error(error); toast.error('Could not load quotation for editing'); navigate('/staff/quotations'); }
      finally { if (active) setEditLoading(false); }
    })();
    return () => { active = false; };
  }, [isStaff, quotationId, navigate]);

  const pricingOptions = useMemo(() => Object.entries(pricing).map(([name, sizes]) => ({ name, sizes })), [pricing]);
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products).slice(0, 30);
  }, [search, products]);

  const groupedRfqItems: Line[] = colourGroups.flatMap((group) => group.rows.map((row) => ({
    product_name: group.product_name,
    size: row.size,
    color: group.color,
    quantity: row.quantity,
    unit_price: row.unit_price,
  })));
  const quotationItems = mode === 'rfq' ? groupedRfqItems : items;
  const subtotal = quotationItems.reduce((s, it) => s + it.unit_price * it.quantity, 0);
  const totalPieces = quotationItems.reduce((sum, item) => sum + item.quantity, 0);
  const brandingChargeTotal = mode === 'rfq' ? amount(rfq.branding_charge) * totalPieces : 0;
  const charges = mode === 'rfq'
    ? amount(rfq.delivery_charge) + amount(rfq.setup_charge) + brandingChargeTotal + amount(rfq.other_charges)
    : 0;
  const taxable = Math.max(0, subtotal - discount) + charges;
  const vat = mode === 'rfq' ? Math.round(taxable * amount(rfq.vat_rate) / 100) : 0;
  const total = Math.max(0, subtotal - discount) + charges + vat;
  const setRfqField = (key: keyof RfqDetails, value: string) => setRfq((prev) => ({ ...prev, [key]: value }));
  const addColourGroup = () => setColourGroups((prev) => [...prev, { product_name: '', color: '', rows: [{ size: '', quantity: 1, unit_price: 0 }] }]);
  const updateColourGroup = (groupIndex: number, patch: Partial<Pick<ColourGroup, 'product_name' | 'color'>>) =>
    setColourGroups((prev) => prev.map((group, index) => index === groupIndex ? { ...group, ...patch } : group));
  const removeColourGroup = (groupIndex: number) => setColourGroups((prev) => prev.filter((_, index) => index !== groupIndex));
  const addColourSize = (groupIndex: number) => setColourGroups((prev) => prev.map((group, index) => index === groupIndex ? { ...group, rows: [...group.rows, { size: '', quantity: 1, unit_price: 0 }] } : group));
  const updateColourSize = (groupIndex: number, rowIndex: number, patch: Partial<ColourSizeRow>) =>
    setColourGroups((prev) => prev.map((group, index) => index === groupIndex ? { ...group, rows: group.rows.map((row, rIndex) => rIndex === rowIndex ? { ...row, ...patch } : row) } : group));
  const removeColourSize = (groupIndex: number, rowIndex: number) =>
    setColourGroups((prev) => prev.map((group, index) => index === groupIndex ? { ...group, rows: group.rows.filter((_, rIndex) => rIndex !== rowIndex) } : group));

  const addBlankLine = () => setItems((p) => [...p, { product_name: '', size: '', color: '', unit_price: 0, quantity: 1 }]);
  const addProduct = (p: (typeof products)[number]) => {
    const firstSize = p.sizes?.[0];
    setItems((prev) => [...prev, { product_id: p.id, product_name: p.name, size: firstSize?.size || '', color: '', unit_price: firstSize?.price || 0, quantity: 1 }]);
  };
  const addPricing = (name: string, sz: { size: string; price: number }) =>
    setItems((prev) => [...prev, { product_name: name, size: sz.size, color: '', unit_price: sz.price, quantity: 1 }]);
  const updateLine = (i: number, patch: Partial<Line>) =>
    setItems((prev) => prev.map((l, idx) => idx === i ? { ...l, ...patch } : l));
  const removeLine = (i: number) => setItems((prev) => prev.filter((_, idx) => idx !== i));

  const handleSave = async (afterAction?: 'print' | 'whatsapp' | 'download') => {
    if (!customerName.trim()) return toast.error('Customer name required');
    if (!isValidKePhone(customerPhone)) return toast.error('Valid Kenyan phone required');
    if (!quotationItems.length) return toast.error(mode === 'rfq' ? 'Add at least one colour and size row' : 'Add at least one item');
    if (quotationItems.some((i) => !i.product_name.trim() || (mode === 'rfq' && !i.size.trim()) || i.quantity < 1 || i.unit_price < 0 || !Number.isFinite(i.unit_price)))
      return toast.error('Every quotation row needs an item, size, valid price and quantity');
    if (mode === 'rfq' && colourGroups.some((group) => !group.product_name.trim() || !group.color.trim() || group.rows.length === 0 || group.rows.some((row) => !row.size.trim())))
      return toast.error('Complete each colour group and its size rows before saving');
    if (mode === 'rfq' && !rfq.reference.trim()) return toast.error('Enter the RFQ reference or item ID');

    setSaving(true);
    try {
      const phone = normalizePhone(customerPhone);
      let customerId: string | null = null;
      const { data: existing, error: customerLookupError } = await supabase.from('customers').select('id').eq('phone', phone).maybeSingle();
      if (customerLookupError) throw customerLookupError;
      if (existing) {
        customerId = existing.id;
        const { error } = await supabase.from('customers').update({ name: customerName.trim(), email: customerEmail.trim() || null }).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase.from('customers').insert({
          name: customerName.trim(), phone, email: customerEmail.trim() || null, created_by: staff!.user_id,
        }).select('id').single();
        if (error) throw error;
        customerId = inserted?.id ?? null;
      }

      const rfqDetails = mode === 'rfq' ? {
        ...rfq,
        branding_charge: String(brandingChargeTotal),
        branding_charge_per_item: amount(rfq.branding_charge),
        charges_total: charges,
        vat_amount: vat,
        vat_rate: amount(rfq.vat_rate),
        customer_website: rfq.website,
      } : null;

      const payload = { customer_id: customerId, customer_name: customerName.trim(), customer_phone: phone,
        customer_email: customerEmail.trim() || null, staff_user_id: staff!.user_id, staff_name: staff!.full_name,
        status: 'draft', subtotal, discount, total, valid_until: validUntil || null, notes: notes.trim() || null, rfq_details: rfqDetails };
      const { data: quote, error: qErr } = isEditing
        ? await supabase.from('quotations').update(payload as any).eq('id', quotationId!).select('*').single()
        : await supabase.from('quotations').insert(payload as any).select('*').single();
      if (qErr || !quote) throw qErr || new Error('Failed to save quotation');

      const rows = quotationItems.map((it) => ({
        quotation_id: quote.id, product_id: it.product_id ?? null, product_name: it.product_name.trim(),
        size: it.size || null, color: it.color || null, unit_price: it.unit_price,
        quantity: it.quantity, line_total: it.unit_price * it.quantity,
      }));
      if (isEditing) { const { error: de } = await supabase.from('quotation_items').delete().eq('quotation_id', quote.id); if (de) throw de; }
      const { error: iErr } = await supabase.from('quotation_items').insert(rows);
      if (iErr) { if (!isEditing) await supabase.from('quotations').delete().eq('id', quote.id); throw iErr; }
      toast.success(isEditing ? `Quotation ${quote.quote_number} updated` : `Quotation ${quote.quote_number} saved`);
      const pdfData: QuotationPDFData = {
        share_token: quote.share_token, quote_number: quote.quote_number,
        customer_name: quote.customer_name, customer_phone: quote.customer_phone,
        customer_email: quote.customer_email, staff_name: quote.staff_name,
        created_at: quote.created_at, valid_until: quote.valid_until, notes: quote.notes,
        subtotal: quote.subtotal, discount: quote.discount, total: quote.total,
        rfq_details: rfqDetails,
        items: rows.map((r) => ({ product_name: r.product_name, size: r.size, color: r.color, unit_price: r.unit_price, quantity: r.quantity, line_total: r.line_total })),
      };
      if (afterAction === 'print') printQuotation(pdfData);
      else if (afterAction === 'download') downloadQuotation(pdfData);
      else if (afterAction === 'whatsapp') whatsappQuotation(pdfData);
      navigate('/staff/quotations');
    } catch (e) {
      console.error(e);
      toast.error((e as Error).message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || !isStaff || editLoading) return <div className="min-h-screen flex items-center justify-center bg-muted"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" /></div>;

  return (
    <StaffLayout title={isEditing ? "Edit Quotation" : "New Quotation"}>
      <div className="w-full min-w-0 pb-52 sm:pb-32 space-y-6">
        <Card><CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Quotation type</h2>
            <div className="flex gap-2">
              <Button size="sm" variant={mode === 'standard' ? 'default' : 'outline'} onClick={() => setMode('standard')}>Standard</Button>
              <Button size="sm" variant={mode === 'rfq' ? 'default' : 'outline'} onClick={() => setMode('rfq')}>Institutional RFQ</Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{mode === 'rfq' ? 'Detailed bulk supply and manufacturing quotation. Enter sizes and prices manually for this request.' : 'The existing standard quotation workflow.'}</p>
        </CardContent></Card>

        <Card><CardContent className="p-4 space-y-3">
          <h2 className="font-semibold">Customer</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Full name / Organisation</Label><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer or company name" /></div>
            <div><Label>Phone</Label><Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0712 345 678" /></div>
            <div><Label>Email (optional)</Label><Input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="name@example.com" /></div>
            <div><Label>Valid until (optional)</Label><Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></div>
            {mode === 'rfq' && <div className="sm:col-span-2"><Label>Customer website (optional)</Label><Input value={rfq.website} onChange={(e) => setRfqField('website', e.target.value)} placeholder="www.example.com" /></div>}
          </div>
        </CardContent></Card>

        <Card><CardContent className="p-4 space-y-3">
          {mode === 'rfq' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Colour-wise size breakdown</h2>
                <Button variant="outline" size="sm" onClick={addColourGroup}><Plus className="h-4 w-4 mr-1" /> Add Colour</Button>
              </div>
              <p className="text-xs text-muted-foreground">Create a separate group for each colour. Add any sizes, then enter the quantity and unit price for each size. Each row is automatically included in the quotation total.</p>
              {colourGroups.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No colour groups yet. Select “Add Colour” to begin.</p>}
              <div className="space-y-4">
                {colourGroups.map((group, groupIndex) => (
                  <div key={groupIndex} className="rounded-lg border p-3 space-y-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <Label>Product / item</Label>
                        <Input value={group.product_name} onChange={(e) => updateColourGroup(groupIndex, { product_name: e.target.value })} placeholder="e.g. School Tracksuit (2-piece set)" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Label>Colour</Label>
                        <Input value={group.color} onChange={(e) => updateColourGroup(groupIndex, { color: e.target.value })} placeholder="e.g. Maroon" />
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove colour group" onClick={() => removeColourGroup(groupIndex)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                    <div className="space-y-2">
                      {group.rows.map((row, rowIndex) => (
                        <div key={rowIndex} className="grid grid-cols-12 gap-2 items-end rounded-md bg-muted/40 p-2">
                          <div className="col-span-4 sm:col-span-3"><Label className="text-xs">Size</Label><Input value={row.size} onChange={(e) => updateColourSize(groupIndex, rowIndex, { size: e.target.value })} placeholder="e.g. 20" /></div>
                          <div className="col-span-4 sm:col-span-3"><Label className="text-xs">Quantity</Label><Input type="number" min={1} value={row.quantity} onChange={(e) => updateColourSize(groupIndex, rowIndex, { quantity: Math.max(1, parseInt(e.target.value) || 1) })} /></div>
                          <div className="col-span-3 sm:col-span-4"><Label className="text-xs">Unit price (Ksh)</Label><Input type="number" min={0} value={row.unit_price} onChange={(e) => updateColourSize(groupIndex, rowIndex, { unit_price: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /></div>
                          <div className="col-span-1 flex justify-end"><Button type="button" variant="ghost" size="icon" aria-label="Remove size row" onClick={() => removeColourSize(groupIndex, rowIndex)} disabled={group.rows.length === 1}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
                          <div className="col-span-12 text-right text-xs text-muted-foreground">Line total: Ksh {(row.quantity * row.unit_price).toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => addColourSize(groupIndex)}><Plus className="h-4 w-4 mr-1" /> Add Size</Button>
                      <span className="text-sm font-medium">Colour total: Ksh {group.rows.reduce((sum, row) => sum + row.quantity * row.unit_price, 0).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Items and size breakdown</h2><Button variant="outline" size="sm" onClick={addBlankLine}><Plus className="h-4 w-4 mr-1" /> Add New Product / Size</Button></div>
              <p className="text-xs text-muted-foreground">Add one row per size. Sizes, quantities and unit prices are fully editable for every quotation.</p>
              <div className="space-y-2">
                {items.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No items yet — search below or add a new product.</p>}
                {items.map((it, i) => <div key={i} className="grid grid-cols-12 gap-2 items-end border rounded-lg p-2">
                  <div className="col-span-12 sm:col-span-4"><Label className="text-xs">Item</Label><Input value={it.product_name} onChange={(e) => updateLine(i, { product_name: e.target.value })} /></div>
                  <div className="min-w-0 col-span-6 sm:col-span-2"><Label className="text-xs">Size</Label><Input value={it.size} onChange={(e) => updateLine(i, { size: e.target.value })} placeholder="e.g. 20" /></div>
                  <div className="min-w-0 col-span-6 sm:col-span-2"><Label className="text-xs">Colour</Label><Input value={it.color} onChange={(e) => updateLine(i, { color: e.target.value })} /></div>
                  <div className="min-w-0 col-span-6 sm:col-span-1"><Label className="text-xs">Qty</Label><Input type="number" min={1} value={it.quantity} onChange={(e) => updateLine(i, { quantity: Math.max(1, parseInt(e.target.value) || 1) })} /></div>
                  <div className="min-w-0 col-span-6 sm:col-span-2"><Label className="text-xs">Unit price (Ksh)</Label><Input type="number" min={0} value={it.unit_price} onChange={(e) => updateLine(i, { unit_price: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /></div>
                  <div className="col-span-4 sm:col-span-1 flex justify-end"><Button variant="ghost" size="icon" onClick={() => removeLine(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
                  <div className="col-span-12 text-right text-xs text-muted-foreground">Line total: Ksh {(it.unit_price * it.quantity).toLocaleString()}</div>
                </div>)}
              </div>
              <div className="space-y-2 border-t pt-3">
                <Input placeholder="Search products to add…" value={search} onChange={(e) => setSearch(e.target.value)} />
                {search && <div className="max-h-48 overflow-y-auto border rounded-lg divide-y">
                  {filteredProducts.map((p) => { const st = getStockInfo(p.stock_quantity, p.in_stock); return <button key={p.id} onClick={() => addProduct(p)} className="w-full text-left px-3 py-2 hover:bg-muted text-sm flex flex-wrap items-center justify-between gap-2"><span className="min-w-0">+ {p.name} <span className="text-xs text-muted-foreground">Ksh {p.sizes?.[0]?.price ?? 0}</span></span>{st.status === 'out' ? <span className="text-[11px] font-bold">SOLD OUT</span> : st.status === 'low' || st.status === 'few' ? <span className="text-[11px] font-bold">{st.label}</span> : null}</button>; })}
                  {filteredProducts.length === 0 && <div className="px-3 py-2 text-sm text-muted-foreground">No matches</div>}
                </div>}
                {pricingOptions.length > 0 && <details className="border rounded-lg"><summary className="px-3 py-2 text-sm cursor-pointer">Add from pricing chart</summary><div className="max-h-48 overflow-y-auto divide-y">{pricingOptions.map((t) => t.sizes.map((sz) => <button key={`${t.name}-${sz.size}`} onClick={() => addPricing(t.name, sz)} className="w-full text-left px-3 py-2 hover:bg-muted text-sm">+ {t.name} — {sz.size} <span className="text-xs text-muted-foreground">Ksh {sz.price}</span></button>))}</div></details>}
              </div>
            </>
          )}
        </CardContent></Card>

        {mode === 'rfq' && <>
          <Card><CardContent className="p-4 space-y-3">
            <h2 className="font-semibold">RFQ and product specifications</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>RFQ reference / Item ID *</Label><Input value={rfq.reference} onChange={(e) => setRfqField('reference', e.target.value)} placeholder="e.g. RYL-020" /></div>
              <div><Label>Fabric composition</Label><Input value={rfq.fabric} onChange={(e) => setRfqField('fabric', e.target.value)} placeholder="Material composition" /></div>
              <div><Label>Fabric GSM</Label><Input value={rfq.gsm} onChange={(e) => setRfqField('gsm', e.target.value)} placeholder="e.g. 240 GSM" /></div>
              <div><Label>Branding / customization</Label><Input value={rfq.branding} onChange={(e) => setRfqField('branding', e.target.value)} placeholder="Logo, embroidery, printing…" /></div>
              <div><Label>Production lead time</Label><Input value={rfq.production_lead_time} onChange={(e) => setRfqField('production_lead_time', e.target.value)} placeholder="e.g. 14 working days" /></div>
              <div><Label>Delivery period</Label><Input value={rfq.delivery_period} onChange={(e) => setRfqField('delivery_period', e.target.value)} placeholder="Delivery timeframe" /></div>
              <div><Label>Minimum order quantity (MOQ)</Label><Input value={rfq.moq} onChange={(e) => setRfqField('moq', e.target.value)} placeholder="Minimum order quantity" /></div>
              <div><Label>Sample availability</Label><Input value={rfq.sample_availability} onChange={(e) => setRfqField('sample_availability', e.target.value)} placeholder="Available / Not available" /></div>
              <div><Label>Sample cost (Ksh)</Label><Input type="number" min={0} value={rfq.sample_cost} onChange={(e) => setRfqField('sample_cost', e.target.value)} /></div>
              <div><Label>Payment terms</Label><Input value={rfq.payment_terms} onChange={(e) => setRfqField('payment_terms', e.target.value)} placeholder="Deposit and balance terms" /></div>
            </div>
            <div><Label>Technical specification / sample description</Label><Textarea value={rfq.specification} onChange={(e) => setRfqField('specification', e.target.value)} placeholder="Describe the requested sample, construction, fit, trims and other requirements…" /></div>
          </CardContent></Card>

          <Card><CardContent className="p-4 space-y-3">
            <h2 className="font-semibold">Additional charges and tax</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div><Label>Branding charge per piece (Ksh)</Label><Input type="number" min={0} value={rfq.branding_charge} onChange={(e) => setRfqField('branding_charge', e.target.value)} /><p className="text-xs text-muted-foreground">Branding total: Ksh {(amount(rfq.branding_charge) * totalPieces).toLocaleString()} ({totalPieces.toLocaleString()} pieces × Ksh {amount(rfq.branding_charge).toLocaleString()}).</p></div>
              <div><Label>Setup charge (Ksh)</Label><Input type="number" min={0} value={rfq.setup_charge} onChange={(e) => setRfqField('setup_charge', e.target.value)} /></div>
              <div><Label>Delivery charge (Ksh)</Label><Input type="number" min={0} value={rfq.delivery_charge} onChange={(e) => setRfqField('delivery_charge', e.target.value)} /></div>
              <div><Label>Other charges (Ksh)</Label><Input type="number" min={0} value={rfq.other_charges} onChange={(e) => setRfqField('other_charges', e.target.value)} /></div>
              <div><Label>VAT rate (%)</Label><Input type="number" min={0} max={100} value={rfq.vat_rate} onChange={(e) => setRfqField('vat_rate', e.target.value)} /></div>
            </div>
            <div><Label>Other charges description</Label><Input value={rfq.other_charges_note} onChange={(e) => setRfqField('other_charges_note', e.target.value)} placeholder="Describe other charges, if any" /></div>
            <div><Label>Tax notes / applicable taxes</Label><Textarea value={rfq.tax_details} onChange={(e) => setRfqField('tax_details', e.target.value)} placeholder="Tax details, VAT registration or exemptions where applicable" /></div>
          </CardContent></Card>
        </>}

        <Card><CardContent className="p-4 space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Notes for customer</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery info, terms…" /></div>
            <div>
              <Label>Discount (Ksh)</Label><Input type="number" min={0} value={discount} onChange={(e) => setDiscount(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
              {mode === 'rfq' && <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                <div className="flex justify-between"><span>Additional charges</span><span>Ksh {charges.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>VAT ({amount(rfq.vat_rate)}%)</span><span>Ksh {vat.toLocaleString()}</span></div>
              </div>}
              <div className="mt-4 space-y-1 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span>Ksh {subtotal.toLocaleString()}</span></div>
                {discount > 0 && <div className="flex justify-between text-destructive"><span>Discount</span><span>- Ksh {discount.toLocaleString()}</span></div>}
                <div className="flex justify-between font-bold text-lg text-primary"><span>Total</span><span>Ksh {total.toLocaleString()}</span></div>
              </div>
            </div>
          </div>
          {mode === 'rfq' && <div><Label>RFQ disclaimer (editable)</Label><Textarea value={rfq.disclaimer} onChange={(e) => setRfqField('disclaimer', e.target.value)} /></div>}
        </CardContent></Card>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-card border-t p-3 z-30"><div className="w-full min-w-0 max-w-6xl mx-auto grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:justify-end">
        <Button variant="outline" disabled={saving} onClick={() => handleSave()}><Save className="h-4 w-4 mr-1" /> {isEditing ? "Save Changes" : "Save"}</Button>
        <Button variant="outline" disabled={saving} onClick={() => handleSave('print')}>Save & Print</Button>
        <Button variant="outline" disabled={saving} onClick={() => handleSave('download')}>Save & Download</Button>
        <Button disabled={saving} onClick={() => handleSave('whatsapp')}>Save & Send WhatsApp</Button>
      </div></div>
    </StaffLayout>
  );
}
