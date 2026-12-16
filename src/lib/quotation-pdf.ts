import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import storeLogo from '@/assets/logo-with-patrichia-256.png';

export interface QuotationRFQDetails {
  reference?: string;
  website?: string;
  specification?: string;
  fabric?: string;
  gsm?: string;
  branding?: string;
  production_lead_time?: string;
  delivery_period?: string;
  moq?: string;
  sample_availability?: string;
  sample_cost?: string | number;
  payment_terms?: string;
  delivery_charge?: string | number;
  setup_charge?: string | number;
  branding_charge?: string | number;
  other_charges?: string | number;
  other_charges_note?: string;
  vat_rate?: string | number;
  vat_amount?: string | number;
  tax_details?: string;
  disclaimer?: string;
}

export interface QuotationPDFData {
  share_token?: string;
  quote_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  staff_name?: string | null;
  created_at: string;
  valid_until?: string | null;
  notes?: string | null;
  rfq_details?: QuotationRFQDetails | null;
  subtotal: number;
  discount: number;
  total: number;
  items: {
    product_name: string;
    size?: string | null;
    color?: string | null;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
}

const STORE_PHONE = '0726075180';
const STORE_LOCATION = 'Uhuru Market, Store F47';
const STORE_NAME = "Patrichia's Store";
const STORE_TAGLINE = 'Quality School Uniforms · Nairobi, Kenya';

// #0B1736 navy, #D4AF37 gold
const NAVY: [number, number, number] = [11, 23, 54];
const GOLD: [number, number, number] = [212, 175, 55];
const INK: [number, number, number] = [30, 30, 40];
const MUTED: [number, number, number] = [110, 110, 125];

let cachedLogo: string | null = null;
async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogo) return cachedLogo;
  try {
    const res = await fetch(storeLogo);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        cachedLogo = fr.result as string;
        resolve(cachedLogo);
      };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Build a premium navy + gold branded PDF for a quotation.
 * Returns a Blob so the caller can upload / download / print.
 */
export async function buildQuotationPDF(q: QuotationPDFData): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Navy header band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 110, 'F');

  // Gold accent line under header
  doc.setFillColor(...GOLD);
  doc.rect(0, 110, pageW, 3, 'F');

  // Logo
  const logo = await getLogoDataUrl();
  if (logo) {
    try { doc.addImage(logo, 'PNG', margin, 24, 62, 62); } catch { /* ignore */ }
  }

  // Brand text
  doc.setTextColor(...GOLD);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text(STORE_NAME, margin + 78, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(230, 220, 190);
  doc.text(STORE_TAGLINE, margin + 78, 68);
  doc.text(`${STORE_LOCATION}  ·  ${STORE_PHONE}`, margin + 78, 82);

  // QUOTATION label right-aligned
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...GOLD);
  doc.text(q.rfq_details ? 'SUPPLY QUOTATION' : 'QUOTATION', pageW - margin, 52, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(230, 220, 190);
  doc.text(`No. ${q.quote_number}`, pageW - margin, 68, { align: 'right' });
  doc.text(new Date(q.created_at).toLocaleDateString(), pageW - margin, 82, { align: 'right' });

  // Customer + meta blocks
  let y = 145;
  doc.setTextColor(...MUTED);
  doc.setFontSize(8);
  doc.text('BILLED TO', margin, y);
  doc.text('QUOTATION DETAILS', pageW / 2 + 10, y);

  y += 14;
  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(q.customer_name, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(q.customer_phone, margin, y + 14);
  if (q.customer_email) doc.text(q.customer_email, margin, y + 28);

  const metaX = pageW / 2 + 10;
  doc.setFontSize(10);
  doc.text(`Issued: ${new Date(q.created_at).toLocaleDateString()}`, metaX, y);
  if (q.valid_until) doc.text(`Valid until: ${new Date(q.valid_until).toLocaleDateString()}`, metaX, y + 14);
  if (q.staff_name) doc.text(`Prepared by: ${q.staff_name}`, metaX, y + 28);

  // Items table
  const bodyRows = q.items.map((it, i) => [
    String(i + 1),
    `${it.product_name}${it.size ? ` · ${it.size}` : ''}${it.color ? ` (${it.color})` : ''}`,
    String(it.quantity),
    `Ksh ${it.unit_price.toLocaleString()}`,
    `Ksh ${it.line_total.toLocaleString()}`,
  ]);

  autoTable(doc, {
    startY: y + 55,
    head: [['#', 'Item', 'Qty', 'Unit', 'Total']],
    body: bodyRows.length ? bodyRows : [['', 'No items', '', '', '']],
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: GOLD, fontStyle: 'bold', fontSize: 10 },
    bodyStyles: { fontSize: 10, textColor: INK },
    alternateRowStyles: { fillColor: [250, 248, 240] },
    columnStyles: {
      0: { cellWidth: 28, halign: 'center' },
      2: { halign: 'right', cellWidth: 45 },
      3: { halign: 'right', cellWidth: 80 },
      4: { halign: 'right', cellWidth: 90 },
    },
    margin: { left: margin, right: margin },
  });

  // RFQ specification and commercial information (standard quotation layout remains unchanged).
  if (q.rfq_details) {
    const r = q.rfq_details;
    const detailRows: string[][] = [
      ['RFQ / Item reference', r.reference || '—'],
      ['Customer website', r.website || '—'],
      ['Product specification', r.specification || '—'],
      ['Fabric composition', r.fabric || '—'],
      ['Fabric GSM', r.gsm || '—'],
      ['Branding / customization', r.branding || '—'],
      ['Production lead time', r.production_lead_time || '—'],
      ['Delivery period', r.delivery_period || '—'],
      ['Minimum order quantity', r.moq || '—'],
      ['Sample availability', r.sample_availability || '—'],
      ['Sample cost', r.sample_cost ? `Ksh ${Number(r.sample_cost).toLocaleString()}` : '—'],
      ['Payment terms', r.payment_terms || '—'],
      ['Tax details', r.tax_details || '—'],
      ['RFQ disclaimer', r.disclaimer || '—'],
    ];
    // @ts-expect-error jspdf-autotable augments doc with lastAutoTable
    const detailStart = (doc.lastAutoTable?.finalY ?? y + 100) + 18;
    autoTable(doc, {
      startY: detailStart,
      head: [['RFQ SPECIFICATIONS & COMMERCIAL TERMS', 'DETAILS']],
      body: detailRows,
      theme: 'grid',
      headStyles: { fillColor: NAVY, textColor: GOLD, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fontSize: 8, textColor: INK, cellPadding: 5 },
      columnStyles: { 0: { cellWidth: 155, fontStyle: 'bold' } },
      margin: { left: margin, right: margin },
    });
  }

  // Totals. Keep the complete pricing block together instead of drawing it below the page.
  // @ts-expect-error jspdf-autotable augments doc with lastAutoTable
  let ty = (doc.lastAutoTable?.finalY ?? y + 100) + 18;
  const pageH = doc.internal.pageSize.getHeight();
  const addContinuationPage = () => {
    doc.addPage();
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageW, 48, 'F');
    doc.setFillColor(...GOLD);
    doc.rect(0, 48, pageW, 2, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...GOLD);
    doc.text(STORE_NAME, margin, 29);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(230, 220, 190);
    doc.text(`Quotation ${q.quote_number} · Continued`, pageW - margin, 29, { align: 'right' });
  };
  if (ty + 190 > pageH - 55) {
    addContinuationPage();
    ty = 78;
  }
  const totalsX = pageW - margin - 220;
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text('Subtotal', totalsX, ty);
  doc.text(`Ksh ${q.subtotal.toLocaleString()}`, pageW - margin, ty, { align: 'right' });
  ty += 16;
  if (q.discount > 0) {
    doc.text('Discount', totalsX, ty);
    doc.text(`- Ksh ${q.discount.toLocaleString()}`, pageW - margin, ty, { align: 'right' });
    ty += 16;
  }

  if (q.rfq_details) {
    const r = q.rfq_details;
    const chargeRows: [string, number][] = [
      ['Branding charge', Number(r.branding_charge) || 0],
      ['Setup charge', Number(r.setup_charge) || 0],
      ['Delivery charge', Number(r.delivery_charge) || 0],
      [r.other_charges_note || 'Other charges', Number(r.other_charges) || 0],
    ];
    chargeRows.forEach(([label, value]) => {
      if (value > 0) {
        doc.text(label, totalsX, ty);
        doc.text(`Ksh ${value.toLocaleString()}`, pageW - margin, ty, { align: 'right' });
        ty += 16;
      }
    });
    const vat = Number(r.vat_amount) || 0;
    doc.text(`VAT (${Number(r.vat_rate) || 0}%)`, totalsX, ty);
    doc.text(`Ksh ${vat.toLocaleString()}`, pageW - margin, ty, { align: 'right' });
    ty += 16;
  }

  // If the pricing lines consumed the remaining space, move the grand total intact.
  if (ty + 40 > pageH - 55) {
    addContinuationPage();
    ty = 78;
  }

  // Grand total row on navy
  doc.setFillColor(...NAVY);
  doc.rect(totalsX - 12, ty - 12, pageW - margin - (totalsX - 12), 30, 'F');
  doc.setTextColor(...GOLD);
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.text('TOTAL', totalsX, ty + 6);
  doc.text(`Ksh ${q.total.toLocaleString()}`, pageW - margin, ty + 6, { align: 'right' });

  // Notes use AutoTable so long text automatically continues onto additional pages.
  if (q.notes) {
    // @ts-expect-error jspdf-autotable augments doc with lastAutoTable
    const notesStart = (doc.lastAutoTable?.finalY ?? ty + 35) + 22;
    autoTable(doc, {
      startY: notesStart,
      head: [['NOTES']],
      body: [[q.notes]],
      theme: 'grid',
      headStyles: { fillColor: NAVY, textColor: GOLD, fontStyle: 'bold', fontSize: 9 },
      bodyStyles: { fillColor: [250, 246, 232], textColor: INK, fontSize: 9, cellPadding: 8, overflow: 'linebreak' },
      margin: { left: margin, right: margin, bottom: 58 },
    });
  }

  // Consistent footer on every page, including pages added automatically by AutoTable.
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    const footerY = pageH - 40;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.6);
    doc.line(margin, footerY - 12, pageW - margin, footerY - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`${STORE_NAME}  ·  ${STORE_LOCATION}  ·  ${STORE_PHONE}`, pageW / 2, footerY, { align: 'center' });
    doc.text(
      q.valid_until
        ? `This quotation is valid until ${new Date(q.valid_until).toLocaleDateString()}.`
        : 'This quotation is valid for 7 days from date of issue.',
      pageW / 2,
      footerY + 12,
      { align: 'center' },
    );
    doc.setFontSize(8);
    doc.text(`Page ${page} of ${pageCount}`, pageW - margin, footerY + 24, { align: 'right' });
  }

  return doc.output('blob');
}

export async function downloadQuotationPDF(q: QuotationPDFData) {
  const blob = await buildQuotationPDF(q);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${q.quote_number}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function openQuotationPDF(q: QuotationPDFData) {
  const blob = await buildQuotationPDF(q);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const STORE_SITE_URL = 'https://patrichiasstore-url.vercel.app';

function waNumber(phone: string) {
  const digits = String(phone).replace(/[^0-9]/g, '');
  return digits.startsWith('254') ? digits : '254' + digits.replace(/^0/, '');
}

export function whatsappQuotationLink(q: QuotationPDFData) {
  if (!q.share_token) throw new Error('Quotation sharing link is unavailable');
  const viewUrl = `${STORE_SITE_URL}/quotation/${q.share_token}`;
  const msg =
    `Hello ${q.customer_name}, here is your quotation *${q.quote_number}* from ${STORE_NAME}.\n\n` +
    `Total: Ksh ${q.total.toLocaleString()}\n` +
    (q.valid_until ? `Valid until: ${new Date(q.valid_until).toLocaleDateString()}\n` : '') +
    `\n*View quotation:*\n${viewUrl}\n\n` +
    `Open the link, then press Download quotation PDF.\n\n` +
    `To order, call ${STORE_PHONE}.`;
  window.open(`https://wa.me/${waNumber(q.customer_phone)}?text=${encodeURIComponent(msg)}`, '_blank');
}

// ---- Back-compat aliases so existing imports keep working ----
export const downloadQuotation = downloadQuotationPDF;
export const printQuotation = openQuotationPDF;
export async function whatsappQuotation(q: QuotationPDFData) {
  whatsappQuotationLink(q);
}