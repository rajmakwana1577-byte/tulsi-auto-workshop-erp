import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type {
  Invoice,
  JobCard,
  PaymentRecord,
  PrinterFormat,
  Purchase,
  PurchaseReturn,
  ShopSettings,
} from '../types/erp';
import { formatCurrencyStrict, formatDateDDMMYYYY, formatNumberIN, getTodayISO } from './format';

export type PrintDocData =
  | { kind: 'invoice'; data: Invoice; isEstimate?: boolean }
  | { kind: 'job_card'; data: JobCard; isDeliveryNote?: boolean; isEstimate?: boolean }
  | { kind: 'receipt'; data: PaymentRecord }
  | { kind: 'purchase'; data: Purchase }
  | { kind: 'purchase_return'; data: PurchaseReturn; supplierName?: string }
  | {
      kind: 'ledger';
      title: string;
      subtitle: string;
      partyId?: string;
      filePrefix?: string;
      rows: { date: string; ref: string; desc: string; debit: number; credit: number; balance: number }[];
    }
  | {
      kind: 'table';
      title: string;
      subtitle: string;
      fileSlug?: string;
      headers: string[];
      rows: string[][];
      footerRow?: string[];
      rightAlignCols?: number[];
      preferLandscape?: boolean;
    };

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeSlug(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || getTodayISO();
}

export function buildPdfFilename(doc: PrintDocData): string {
  const today = getTodayISO();
  switch (doc.kind) {
    case 'invoice': {
      if (doc.isEstimate) return `Tulsi-Auto-Estimate-${safeSlug(doc.data.id)}.pdf`;
      if (doc.data.sourceType === 'counter_sale') return `Tulsi-Auto-Counter-Sale-${safeSlug(doc.data.id)}.pdf`;
      return `Tulsi-Auto-Invoice-${safeSlug(doc.data.id)}.pdf`;
    }
    case 'job_card': {
      if (doc.isDeliveryNote) return `Tulsi-Auto-Delivery-Note-${safeSlug(doc.data.id)}.pdf`;
      if (doc.isEstimate) return `Tulsi-Auto-Estimate-${safeSlug(doc.data.id)}.pdf`;
      return `Tulsi-Auto-Job-Card-${safeSlug(doc.data.id)}.pdf`;
    }
    case 'receipt':
      return `Tulsi-Auto-Payment-Receipt-${safeSlug(doc.data.id)}.pdf`;
    case 'purchase':
      return `Tulsi-Auto-Purchase-${safeSlug(doc.data.id)}.pdf`;
    case 'purchase_return':
      return `Tulsi-Auto-Purchase-Return-${safeSlug(doc.data.id)}.pdf`;
    case 'ledger': {
      const prefix = doc.filePrefix || (doc.title.includes('સપ્લાયર') ? 'Supplier-Ledger' : 'Customer-Ledger');
      const ref = doc.partyId ? safeSlug(doc.partyId) : today;
      return `Tulsi-Auto-${prefix}-${ref}.pdf`;
    }
    case 'table': {
      const slug = doc.fileSlug ? safeSlug(doc.fileSlug) : `Report-${today}`;
      return `Tulsi-Auto-${slug}.pdf`;
    }
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Keep URL alive long enough for Android Chrome / PWA download manager
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function resolveLogoSrc(settings: ShopSettings): string {
  if (settings.logoDataUrl) return settings.logoDataUrl;
  // Absolute resolved URL works inside GitHub Pages subpath & PWA standalone mode
  return `${window.location.origin}${import.meta.env.BASE_URL === './' ? '/' : import.meta.env.BASE_URL}logo.png`;
}

function headerHtml(settings: ShopSettings, docTitle: string, isThermal: boolean): string {
  const logoSrc = resolveLogoSrc(settings);
  const contactParts: string[] = [];
  if (settings.address || settings.city) {
    contactParts.push(esc(`${settings.address} ${settings.city}`.trim()));
  }
  if (settings.mobile) {
    contactParts.push(`મો.: ${esc(settings.mobile)}${settings.altMobile ? ` / ${esc(settings.altMobile)}` : ''}`);
  }
  if (settings.gstin) {
    contactParts.push(`<strong>GSTIN:</strong> ${esc(settings.gstin)}`);
  }

  return `
    <div style="
      border-bottom: ${isThermal ? '2px' : '3px'} solid #F97316;
      padding-bottom: ${isThermal ? '6px' : '11px'};
      margin-bottom: ${isThermal ? '8px' : '14px'};
      display: flex;
      flex-direction: ${isThermal ? 'column' : 'row'};
      justify-content: space-between;
      align-items: ${isThermal ? 'center' : 'flex-start'};
      text-align: ${isThermal ? 'center' : 'left'};
      gap: ${isThermal ? '5px' : '12px'};
    ">
      <div style="display:flex;align-items:center;gap:${isThermal ? '6px' : '12px'};flex-direction:${isThermal ? 'column' : 'row'};">
        <img src="${esc(logoSrc)}" crossorigin="anonymous" alt="Logo"
          style="width:${isThermal ? '34px' : '54px'};height:${isThermal ? '34px' : '54px'};border-radius:10px;object-fit:cover;border:1px solid #CBD5E1;display:block;" />
        <div>
          <div style="font-size:${isThermal ? '13px' : '21px'};font-weight:800;color:#111827;line-height:1.25;">
            ${esc(settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ')}
          </div>
          <div style="font-size:${isThermal ? '9.5px' : '12px'};font-weight:700;color:#F97316;margin-top:2px;">
            ${esc(settings.taglineGu || 'રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સ')}
          </div>
          ${contactParts.map((line) => `<div style="font-size:${isThermal ? '8.5px' : '10.5px'};color:#334155;margin-top:1px;">${line}</div>`).join('')}
        </div>
      </div>
      <div style="
        background:#111827;
        color:#FFFFFF;
        padding:${isThermal ? '3px 10px' : '6px 14px'};
        border-radius:6px;
        font-size:${isThermal ? '10px' : '12.5px'};
        font-weight:700;
        white-space:nowrap;
        align-self:${isThermal ? 'center' : 'flex-start'};
      ">${esc(docTitle)}</div>
    </div>
  `;
}

function footerHtml(settings: ShopSettings, pageNum?: number, totalPages?: number, isThermal = false): string {
  const pageBadge = pageNum && totalPages ? `<span style="font-weight:700;color:#111827;">પાનું ${pageNum} / ${totalPages}</span>` : '';
  return `
    <div style="
      margin-top: ${isThermal ? '10px' : '14px'};
      padding-top: ${isThermal ? '6px' : '8px'};
      border-top: 1px solid #CBD5E1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: ${isThermal ? '8px' : '10px'};
      color: #475569;
      gap: 8px;
    ">
      <span>${esc(settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ')} • ${esc(formatDateDDMMYYYY(getTodayISO()))}</span>
      ${pageBadge}
    </div>
  `;
}

function buildBodyCellStyle(isThermal: boolean, align: 'left' | 'right' | 'center' = 'left'): string {
  return `border:1px solid #CBD5E1;padding:${isThermal ? '3px 4px' : '6px 8px'};font-size:${isThermal ? '8.5px' : '11px'};color:#111827;text-align:${align};word-break:break-word;vertical-align:top;line-height:1.4;`;
}

function buildHeadCellStyle(isThermal: boolean, align: 'left' | 'right' | 'center' = 'left'): string {
  return `border:1px solid #111827;background:#111827;color:#FFFFFF;padding:${isThermal ? '3px 4px' : '7px 8px'};font-size:${isThermal ? '8.5px' : '11px'};font-weight:700;text-align:${align};vertical-align:middle;line-height:1.35;`;
}

function summaryRow(k: string, v: string, opts?: { bold?: boolean; color?: string; fontSize?: string }): string {
  return `<div style="display:flex;justify-content:space-between;gap:8px;padding:2.5px 0;font-weight:${opts?.bold ? '800' : '500'};color:${opts?.color ?? '#111827'};font-size:${opts?.fontSize ?? 'inherit'};">
    <span>${esc(k)}</span><span style="font-variant-numeric:tabular-nums;white-space:nowrap;">${esc(v)}</span>
  </div>`;
}

function renderSingleDocHtml(doc: PrintDocData, settings: ShopSettings, format: PrinterFormat): string {
  const isThermal = format === '80mm' || format === '58mm';

  if (doc.kind === 'invoice') {
    const inv = doc.data;
    const title = doc.isEstimate
      ? 'રિપેરિંગનો અંદાજ'
      : inv.isGstBill
      ? 'GST ટેક્સ બિલ'
      : inv.sourceType === 'counter_sale'
      ? 'સ્પેરપાર્ટ્સ વેચાણ બિલ'
      : 'ગ્રાહકનું બિલ';

    const rowsHtml = inv.lines
      .map(
        (l, idx) => `
      <tr style="background:${idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">
        ${isThermal ? '' : `<td style="${buildBodyCellStyle(false, 'center')}">${idx + 1}</td>`}
        <td style="${buildBodyCellStyle(isThermal, 'left')}">
          <div style="font-weight:700;">${esc(l.name)}</div>
          ${l.partNumber ? `<div style="font-size:0.86em;color:#475569;">Part: ${esc(l.partNumber)}</div>` : ''}
          ${!isThermal && l.hsnSac ? `<div style="font-size:0.86em;color:#475569;">HSN/SAC: ${esc(l.hsnSac)}</div>` : ''}
        </td>
        <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(formatNumberIN(l.quantity))} ${esc(l.unit)}</td>
        <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(formatCurrencyStrict(l.ratePaise))}</td>
        ${!isThermal && inv.isGstBill ? `<td style="${buildBodyCellStyle(false, 'right')}">${l.gstRate || 0}%<div style="font-size:0.85em;color:#475569;">${esc(formatCurrencyStrict(l.taxPaise))}</div></td>` : ''}
        ${!isThermal && inv.discountTotalPaise > 0 ? `<td style="${buildBodyCellStyle(false, 'right')}">${l.discountPaise > 0 ? esc(formatCurrencyStrict(l.discountPaise)) : '—'}</td>` : ''}
        <td style="${buildBodyCellStyle(isThermal, 'right')}font-weight:700;">${esc(formatCurrencyStrict(l.lineTotalPaise))}</td>
      </tr>`
      )
      .join('');

    return `
      ${headerHtml(settings, title, isThermal)}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;font-size:${isThermal ? '9px' : '11.5px'};background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:${isThermal ? '6px' : '10px 12px'};">
        <div>
          <div><strong>બિલ નં.:</strong> ${esc(inv.id)}</div>
          <div><strong>તારીખ:</strong> ${esc(formatDateDDMMYYYY(inv.date))}</div>
          ${inv.jobCardId ? `<div><strong>જોબ કાર્ડ:</strong> ${esc(inv.jobCardId)}</div>` : ''}
          <div><strong>ચુકવણી:</strong> ${esc(inv.paymentMode)}</div>
        </div>
        <div style="text-align:${isThermal ? 'left' : 'right'};">
          <div><strong>ગ્રાહક:</strong> ${esc(inv.customerName)}</div>
          ${inv.customerMobile ? `<div><strong>મોબાઇલ:</strong> ${esc(inv.customerMobile)}</div>` : ''}
          ${inv.vehicleNumber ? `<div><strong>વાહન નં.:</strong> ${esc(inv.vehicleNumber)}</div>` : ''}
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;table-layout:auto;">
        <thead>
          <tr>
            ${isThermal ? '' : `<th style="${buildHeadCellStyle(false, 'center')}width:34px;">#</th>`}
            <th style="${buildHeadCellStyle(isThermal, 'left')}">વિગત</th>
            <th style="${buildHeadCellStyle(isThermal, 'right')}">જથ્થો</th>
            <th style="${buildHeadCellStyle(isThermal, 'right')}">ભાવ</th>
            ${!isThermal && inv.isGstBill ? `<th style="${buildHeadCellStyle(false, 'right')}">GST</th>` : ''}
            ${!isThermal && inv.discountTotalPaise > 0 ? `<th style="${buildHeadCellStyle(false, 'right')}">ડિસ્કા.</th>` : ''}
            <th style="${buildHeadCellStyle(isThermal, 'right')}">કુલ</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex;justify-content:${isThermal ? 'stretch' : 'flex-end'};">
        <div style="width:${isThermal ? '100%' : '290px'};border:1px solid #CBD5E1;border-radius:6px;padding:${isThermal ? '6px' : '10px 12px'};font-size:${isThermal ? '9.5px' : '11.5px'};background:#F8FAFC;">
          ${inv.sparePartsTotalPaise > 0 ? summaryRow('સ્પેરપાર્ટ્સ', formatCurrencyStrict(inv.sparePartsTotalPaise)) : ''}
          ${inv.oilTotalPaise > 0 ? summaryRow('એન્જિન ઓઈલ', formatCurrencyStrict(inv.oilTotalPaise)) : ''}
          ${inv.bearingTotalPaise > 0 ? summaryRow('બેરિંગ', formatCurrencyStrict(inv.bearingTotalPaise)) : ''}
          ${inv.labourTotalPaise > 0 ? summaryRow('રિપેરિંગ મજૂરી', formatCurrencyStrict(inv.labourTotalPaise)) : ''}
          ${inv.discountTotalPaise > 0 ? summaryRow('કુલ ડિસ્કાઉન્ટ', `-${formatCurrencyStrict(inv.discountTotalPaise)}`, { color: '#B45309' }) : ''}
          ${inv.gstTotalPaise > 0 ? summaryRow('લાગુ GST', formatCurrencyStrict(inv.gstTotalPaise)) : ''}
          <div style="border-top:2px solid #111827;border-bottom:2px solid #111827;margin:5px 0;padding:4px 0;">
            ${summaryRow('અંતિમ કુલ રકમ', formatCurrencyStrict(inv.grandTotalPaise), { bold: true, fontSize: isThermal ? '11px' : '13.5px' })}
          </div>
          ${inv.advanceAdjustedPaise > 0 ? summaryRow('એડવાન્સ જમા', formatCurrencyStrict(inv.advanceAdjustedPaise)) : ''}
          ${summaryRow('મળેલ રકમ', formatCurrencyStrict(inv.paidPaise), { color: '#059669', bold: true })}
          ${summaryRow('બાકી રકમ', formatCurrencyStrict(inv.duePaise), { color: inv.duePaise > 0 ? '#DC2626' : '#059669', bold: true })}
        </div>
      </div>
      ${inv.notes ? `<div style="margin-top:8px;font-size:${isThermal ? '8.5px' : '10.5px'};color:#334155;"><strong>નોંધ:</strong> ${esc(inv.notes)}</div>` : ''}
      <div style="margin-top:${isThermal ? '12px' : '28px'};display:flex;justify-content:space-between;align-items:flex-end;font-size:${isThermal ? '8.5px' : '11px'};color:#475569;">
        <span style="max-width:${isThermal ? '100%' : '60%'};">${esc(settings.termsAndConditions || 'પધારવા બદલ આભાર!')}</span>
        ${isThermal ? '' : `<div style="text-align:center;border-top:1px solid #111827;padding-top:4px;min-width:160px;font-weight:700;color:#111827;">અધિકૃત સહી</div>`}
      </div>
      ${footerHtml(settings, 1, 1, isThermal)}
    `;
  }

  if (doc.kind === 'job_card') {
    const j = doc.data;
    const title = doc.isDeliveryNote ? 'વાહન ડિલિવરી પાવતી' : doc.isEstimate ? 'રિપેરિંગનો અંદાજ' : 'રિપેરિંગ જોબ કાર્ડ';
    const partsTotal = j.parts.reduce((s, p) => s + p.totalPaise, 0);
    const labourTotal = j.labour.reduce((s, l) => s + l.totalPaise, 0);

    return `
      ${headerHtml(settings, title, isThermal)}
      <div style="display:grid;grid-template-columns:${isThermal ? '1fr' : '1fr 1fr'};gap:6px 14px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:10px;margin-bottom:10px;font-size:${isThermal ? '9px' : '11.5px'};">
        <div><strong>જોબ નં.:</strong> ${esc(j.id)}</div>
        <div><strong>તારીખ / સમય:</strong> ${esc(formatDateDDMMYYYY(j.arrivalDate))} ${esc(j.arrivalTime)}</div>
        <div><strong>ગ્રાહક:</strong> ${esc(j.customerName)}</div>
        <div><strong>વાહન:</strong> ${esc(j.vehicleNumber)} (${esc(j.vehicleType)})</div>
        <div><strong>કિલોમીટર:</strong> ${j.currentKm ? `${esc(formatNumberIN(j.currentKm, 0))} km` : '—'}</div>
        <div><strong>મિકેનિક:</strong> ${esc(j.mechanicName || '—')}</div>
        <div><strong>સ્થિતિ:</strong> ${esc(j.status)}</div>
        <div><strong>અપેક્ષિત ડિલિવરી:</strong> ${esc(formatDateDDMMYYYY(j.expectedDeliveryDate))}</div>
      </div>
      <div style="border:1px solid #CBD5E1;border-radius:6px;padding:9px 11px;margin-bottom:10px;font-size:${isThermal ? '9px' : '11px'};line-height:1.5;">
        <div><strong>ગ્રાહકની ફરિયાદ:</strong> ${esc(j.complaint || '—')}</div>
        <div><strong>મિકેનિકની તપાસ:</strong> ${esc(j.inspectionNote || '—')}</div>
        <div><strong>રિપેરિંગની વિગત:</strong> ${esc(j.repairDetails || '—')}</div>
        ${j.vehicleCondition ? `<div><strong>વાહનની હાલત:</strong> ${esc(j.vehicleCondition)}</div>` : ''}
      </div>
      ${
        j.parts.length > 0
          ? `<table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
              <thead><tr>
                <th style="${buildHeadCellStyle(isThermal, 'left')}">પાર્ટ્સ / ઓઈલ / બેરિંગ</th>
                <th style="${buildHeadCellStyle(isThermal, 'right')}">જથ્થો</th>
                <th style="${buildHeadCellStyle(isThermal, 'right')}">ભાવ</th>
                <th style="${buildHeadCellStyle(isThermal, 'right')}">રકમ</th>
              </tr></thead>
              <tbody>${j.parts.map((p) => `<tr>
                <td style="${buildBodyCellStyle(isThermal, 'left')}">${esc(p.itemName)}${p.partNumber ? ` (${esc(p.partNumber)})` : ''}</td>
                <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(p.quantity)} ${esc(p.unit)}</td>
                <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(formatCurrencyStrict(p.ratePaise))}</td>
                <td style="${buildBodyCellStyle(isThermal, 'right')}font-weight:700;">${esc(formatCurrencyStrict(p.totalPaise))}</td>
              </tr>`).join('')}</tbody>
            </table>`
          : ''
      }
      ${
        j.labour.length > 0
          ? `<table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
              <thead><tr>
                <th style="${buildHeadCellStyle(isThermal, 'left')}">રિપેરિંગ મજૂરી સેવા</th>
                <th style="${buildHeadCellStyle(isThermal, 'right')}">રકમ</th>
              </tr></thead>
              <tbody>${j.labour.map((l) => `<tr>
                <td style="${buildBodyCellStyle(isThermal, 'left')}">${esc(l.serviceName)}</td>
                <td style="${buildBodyCellStyle(isThermal, 'right')}font-weight:700;">${esc(formatCurrencyStrict(l.totalPaise))}</td>
              </tr>`).join('')}</tbody>
            </table>`
          : ''
      }
      <div style="display:flex;justify-content:${isThermal ? 'stretch' : 'flex-end'};">
        <div style="width:${isThermal ? '100%' : '260px'};background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:8px 11px;font-size:${isThermal ? '9.5px' : '11.5px'};">
          ${summaryRow('પાર્ટ્સ કુલ', formatCurrencyStrict(partsTotal))}
          ${summaryRow('મજૂરી કુલ', formatCurrencyStrict(labourTotal))}
          <div style="border-top:2px solid #111827;margin:4px 0;padding-top:4px;">
            ${summaryRow('અંદાજિત / કુલ રકમ', formatCurrencyStrict(partsTotal + labourTotal), { bold: true })}
          </div>
          ${j.advancePaidPaise > 0 ? summaryRow('એડવાન્સ મળેલ', formatCurrencyStrict(j.advancePaidPaise), { color: '#059669' }) : ''}
        </div>
      </div>
      ${
        j.fuelSafetyCheck?.required
          ? `<div style="margin-top:10px;border:1px solid #F59E0B;background:#FFFBEB;border-radius:6px;padding:8px 10px;font-size:10px;color:#78350F;">
              <strong>CNG/LPG સુરક્ષા ચકાસણી નોંધ:</strong> ટેકનિશિયન: ${esc(j.fuelSafetyCheck.qualifiedTechnicianName || 'નોંધેલ નથી')} •
              લીક તપાસ: ${j.fuelSafetyCheck.leakTestCompleted ? 'પૂર્ણ' : 'બાકી'} •
              સુરક્ષા ચકાસણી: ${j.fuelSafetyCheck.safetyCheckCompleted ? 'પૂર્ણ' : 'બાકી'}
            </div>`
          : ''
      }
      <div style="margin-top:${isThermal ? '16px' : '34px'};display:flex;justify-content:space-between;font-size:${isThermal ? '8.5px' : '11px'};font-weight:700;color:#111827;">
        <div style="border-top:1px solid #111827;padding-top:4px;min-width:${isThermal ? '80px' : '150px'};text-align:center;">ગ્રાહકની સહી</div>
        <div style="border-top:1px solid #111827;padding-top:4px;min-width:${isThermal ? '80px' : '150px'};text-align:center;">વર્કશોપ અધિકારીની સહી</div>
      </div>
      ${footerHtml(settings, 1, 1, isThermal)}
    `;
  }

  if (doc.kind === 'receipt') {
    const p = doc.data;
    const title = p.partyType === 'supplier' ? 'સપ્લાયર ચુકવણી રસીદ' : 'ચુકવણીની રસીદ';
    return `
      ${headerHtml(settings, title, isThermal)}
      <div style="border:1px solid #CBD5E1;border-radius:8px;padding:${isThermal ? '8px' : '16px'};background:#F8FAFC;font-size:${isThermal ? '9.5px' : '12.5px'};">
        ${summaryRow('રસીદ નંબર', p.id, { bold: true })}
        ${summaryRow('તારીખ', formatDateDDMMYYYY(p.date))}
        ${summaryRow('પાર્ટીનું નામ', p.partyName, { bold: true })}
        ${summaryRow('વ્યવહાર પ્રકાર', p.direction === 'in' ? 'રકમ મળી (આવક)' : 'રકમ ચૂકવી (જાવક)')}
        ${summaryRow('ચુકવણી પદ્ધતિ', p.paymentMode)}
        ${p.invoiceId ? summaryRow('સંબંધિત બિલ', p.invoiceId) : ''}
        ${p.purchaseId ? summaryRow('સંબંધિત ખરીદી', p.purchaseId) : ''}
        ${p.referenceNumber ? summaryRow('સંદર્ભ નં.', p.referenceNumber) : ''}
        ${p.notes ? `<div style="margin-top:6px;color:#334155;"><strong>નોંધ:</strong> ${esc(p.notes)}</div>` : ''}
        <div style="border-top:2px solid #F97316;margin-top:10px;padding-top:8px;">
          ${summaryRow(p.direction === 'in' ? 'મળેલ રકમ' : 'ચૂકવેલ રકમ', formatCurrencyStrict(p.amountPaise), { bold: true, fontSize: isThermal ? '12px' : '16px', color: '#111827' })}
        </div>
      </div>
      <div style="margin-top:${isThermal ? '16px' : '38px'};display:flex;justify-content:space-between;font-size:${isThermal ? '8.5px' : '11px'};font-weight:700;color:#111827;">
        <div style="border-top:1px solid #111827;padding-top:4px;min-width:${isThermal ? '75px' : '140px'};text-align:center;">ચુકવનારની સહી</div>
        <div style="border-top:1px solid #111827;padding-top:4px;min-width:${isThermal ? '75px' : '140px'};text-align:center;">અધિકૃત સહી</div>
      </div>
      ${footerHtml(settings, 1, 1, isThermal)}
    `;
  }

  if (doc.kind === 'purchase') {
    const pur = doc.data;
    return `
      ${headerHtml(settings, 'માલ ખરીદી બિલ', isThermal)}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:10px;margin-bottom:10px;font-size:${isThermal ? '9px' : '11.5px'};">
        <div>
          <div><strong>ખરીદી નં.:</strong> ${esc(pur.id)}</div>
          <div><strong>તારીખ:</strong> ${esc(formatDateDDMMYYYY(pur.date))}</div>
          <div><strong>સ્થિતિ:</strong> ${esc(pur.status)}</div>
        </div>
        <div style="text-align:${isThermal ? 'left' : 'right'};">
          <div><strong>સપ્લાયર:</strong> ${esc(pur.supplierName)}</div>
          <div><strong>બિલ નં.:</strong> ${esc(pur.supplierBillNumber || '—')}</div>
          <div><strong>પદ્ધતિ:</strong> ${esc(pur.paymentMode)}</div>
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <thead><tr>
          <th style="${buildHeadCellStyle(isThermal, 'left')}">વસ્તુ</th>
          <th style="${buildHeadCellStyle(isThermal, 'right')}">જથ્થો</th>
          <th style="${buildHeadCellStyle(isThermal, 'right')}">ભાવ</th>
          ${isThermal ? '' : `<th style="${buildHeadCellStyle(false, 'right')}">GST</th>`}
          <th style="${buildHeadCellStyle(isThermal, 'right')}">કુલ</th>
        </tr></thead>
        <tbody>${pur.lines.map((l) => `<tr>
          <td style="${buildBodyCellStyle(isThermal, 'left')}">${esc(l.itemName)}${l.partNumber ? ` (${esc(l.partNumber)})` : ''}</td>
          <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(l.receivedQty)} ${esc(l.unit)}</td>
          <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(formatCurrencyStrict(l.ratePaise))}</td>
          ${isThermal ? '' : `<td style="${buildBodyCellStyle(false, 'right')}">${esc(formatCurrencyStrict(l.taxPaise))}</td>`}
          <td style="${buildBodyCellStyle(isThermal, 'right')}font-weight:700;">${esc(formatCurrencyStrict(l.lineTotalPaise))}</td>
        </tr>`).join('')}</tbody>
      </table>
      <div style="display:flex;justify-content:flex-end;">
        <div style="width:${isThermal ? '100%' : '270px'};background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:8px 12px;font-size:${isThermal ? '9.5px' : '11.5px'};">
          ${summaryRow('પેટા કુલ', formatCurrencyStrict(pur.subtotalPaise))}
          ${pur.taxPaise > 0 ? summaryRow('GST', formatCurrencyStrict(pur.taxPaise)) : ''}
          ${pur.transportPaise > 0 ? summaryRow('ટ્રાન્સપોર્ટ', formatCurrencyStrict(pur.transportPaise)) : ''}
          ${pur.otherChargesPaise > 0 ? summaryRow('અન્ય ખર્ચ', formatCurrencyStrict(pur.otherChargesPaise)) : ''}
          <div style="border-top:2px solid #111827;margin:4px 0;padding-top:4px;">
            ${summaryRow('કુલ ખરીદી', formatCurrencyStrict(pur.totalPaise), { bold: true })}
          </div>
          ${summaryRow('ચૂકવેલ રકમ', formatCurrencyStrict(pur.paidPaise), { color: '#059669' })}
          ${summaryRow('બાકી રકમ', formatCurrencyStrict(pur.duePaise), { color: pur.duePaise > 0 ? '#D97706' : '#059669', bold: true })}
        </div>
      </div>
      ${footerHtml(settings, 1, 1, isThermal)}
    `;
  }

  if (doc.kind === 'purchase_return') {
    const ret = doc.data;
    return `
      ${headerHtml(settings, 'ખરીદી રિટર્ન', isThermal)}
      <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:10px;margin-bottom:10px;font-size:11.5px;">
        <div><strong>રિટર્ન નં.:</strong> ${esc(ret.id)} | <strong>તારીખ:</strong> ${esc(formatDateDDMMYYYY(ret.date))}</div>
        <div><strong>મૂળ ખરીદી:</strong> ${esc(ret.purchaseId)} | <strong>ક્રેડિટ નોટ:</strong> ${esc(ret.creditNoteNumber || '—')}</div>
        ${doc.supplierName ? `<div><strong>સપ્લાયર:</strong> ${esc(doc.supplierName)}</div>` : ''}
        <div><strong>કારણ:</strong> ${esc(ret.reason)}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:10px;">
        <thead><tr>
          <th style="${buildHeadCellStyle(isThermal, 'left')}">વસ્તુ</th>
          <th style="${buildHeadCellStyle(isThermal, 'right')}">જથ્થો</th>
          <th style="${buildHeadCellStyle(isThermal, 'right')}">ભાવ</th>
          <th style="${buildHeadCellStyle(isThermal, 'right')}">કુલ</th>
        </tr></thead>
        <tbody>${ret.lines.map((l) => `<tr>
          <td style="${buildBodyCellStyle(isThermal, 'left')}">${esc(l.itemName)}</td>
          <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(l.qty)} ${esc(l.unit)}</td>
          <td style="${buildBodyCellStyle(isThermal, 'right')}">${esc(formatCurrencyStrict(l.ratePaise))}</td>
          <td style="${buildBodyCellStyle(isThermal, 'right')}font-weight:700;">${esc(formatCurrencyStrict(l.totalPaise))}</td>
        </tr>`).join('')}</tbody>
      </table>
      <div style="text-align:right;font-weight:800;font-size:13px;">કુલ રિટર્ન રકમ: ${esc(formatCurrencyStrict(ret.totalPaise))}</div>
      ${footerHtml(settings, 1, 1, isThermal)}
    `;
  }

  // Fallback handled by paginated renderer
  return '';
}

function buildPaginatedTablePages(doc: Extract<PrintDocData, { kind: 'ledger' | 'table' }>, settings: ShopSettings, format: PrinterFormat): string[] {
  const isThermal = format === '80mm' || format === '58mm';
  const isLandscape = format === 'a4_landscape';

  const headers =
    doc.kind === 'ledger'
      ? ['તારીખ', 'સંદર્ભ', 'વિગત', 'ઉધાર', 'જમા', 'બાકી']
      : doc.headers;

  const allRows: string[][] =
    doc.kind === 'ledger'
      ? doc.rows.map((r) => [
          formatDateDDMMYYYY(r.date),
          r.ref,
          r.desc,
          r.debit ? formatCurrencyStrict(r.debit) : '—',
          r.credit ? formatCurrencyStrict(r.credit) : '—',
          formatCurrencyStrict(r.balance),
        ])
      : doc.rows;

  const rightCols =
    doc.kind === 'ledger'
      ? [3, 4, 5]
      : doc.rightAlignCols ?? [];

  const rowsPerPage = isThermal ? Math.max(allRows.length, 1) : isLandscape ? 19 : 25;
  const chunks: string[][][] = [];
  if (allRows.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < allRows.length; i += rowsPerPage) {
      chunks.push(allRows.slice(i, i + rowsPerPage));
    }
  }

  const totalPages = chunks.length;

  return chunks.map((chunk, pageIdx) => {
    const pageNum = pageIdx + 1;
    const isLast = pageNum === totalPages;

    const thead = `<thead><tr>${headers
      .map((h, ci) => `<th style="${buildHeadCellStyle(isThermal, rightCols.includes(ci) ? 'right' : 'left')}">${esc(h)}</th>`)
      .join('')}</tr></thead>`;

    const tbodyRows =
      chunk.length === 0
        ? `<tr><td colspan="${Math.max(1, headers.length)}" style="${buildBodyCellStyle(isThermal, 'center')}padding:16px;color:#64748B;">આ સમયગાળા માટે કોઈ માહિતી ઉપલબ્ધ નથી.</td></tr>`
        : chunk
            .map(
              (row, ri) =>
                `<tr style="background:${ri % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">${row
                  .map((val, ci) => {
                    const align = rightCols.includes(ci) ? 'right' : 'left';
                    const isBold = doc.kind === 'ledger' && ci === 5;
                    return `<td style="${buildBodyCellStyle(isThermal, align)}${isBold ? 'font-weight:700;' : ''}">${esc(val)}</td>`;
                  })
                  .join('')}</tr>`
            )
            .join('');

    const footerRowHtml =
      isLast && doc.kind === 'table' && doc.footerRow
        ? `<tfoot><tr style="background:#FFF7ED;font-weight:800;">${doc.footerRow
            .map((val, ci) => `<td style="${buildBodyCellStyle(isThermal, rightCols.includes(ci) ? 'right' : 'left')}border-top:2px solid #F97316;font-weight:800;">${esc(val)}</td>`)
            .join('')}</tr></tfoot>`
        : '';

    const ledgerSummary =
      isLast && doc.kind === 'ledger' && doc.rows.length > 0
        ? (() => {
            const totalDebit = doc.rows.reduce((s, r) => s + r.debit, 0);
            const totalCredit = doc.rows.reduce((s, r) => s + r.credit, 0);
            const closing = doc.rows[doc.rows.length - 1]?.balance ?? 0;
            return `<div style="display:flex;justify-content:flex-end;margin-top:10px;">
              <div style="width:${isThermal ? '100%' : '280px'};background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:8px 12px;font-size:${isThermal ? '9.5px' : '11.5px'};">
                ${summaryRow('કુલ ઉધાર', formatCurrencyStrict(totalDebit))}
                ${summaryRow('કુલ જમા', formatCurrencyStrict(totalCredit), { color: '#059669' })}
                <div style="border-top:2px solid #111827;margin-top:4px;padding-top:4px;">
                  ${summaryRow('અંતિમ બાકી', formatCurrencyStrict(closing), { bold: true, color: closing > 0 ? '#DC2626' : '#059669' })}
                </div>
              </div>
            </div>`;
          })()
        : '';

    return `
      ${headerHtml(settings, doc.title, isThermal)}
      <div style="font-size:${isThermal ? '8.5px' : '11px'};color:#334155;margin-bottom:8px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <span>${esc(doc.subtitle)}</span>
        ${totalPages > 1 ? `<strong>પાનું ${pageNum} / ${totalPages}</strong>` : ''}
      </div>
      <table style="width:100%;border-collapse:collapse;table-layout:auto;">
        ${thead}
        <tbody>${tbodyRows}</tbody>
        ${footerRowHtml}
      </table>
      ${ledgerSummary}
      ${footerHtml(settings, pageNum, totalPages, isThermal)}
    `;
  });
}

async function renderHtmlToCanvas(html: string, widthPx: number): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${widthPx}px`;
  host.style.background = '#FFFFFF';
  host.style.color = '#111827';
  host.style.fontFamily = "'Noto Sans Gujarati', 'Inter', system-ui, sans-serif";
  host.style.padding = widthPx <= 320 ? '10px' : '22px';
  host.style.boxSizing = 'border-box';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';
  host.innerHTML = html;

  document.body.appendChild(host);

  try {
    // Wait for any images (logo) to finish decoding
    const imgs = Array.from(host.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) return resolve();
            img.onload = () => resolve();
            img.onerror = () => {
              img.style.display = 'none';
              resolve();
            };
          })
      )
    );

    const canvas = await html2canvas(host, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#FFFFFF',
      logging: false,
      width: widthPx,
      windowWidth: widthPx,
    });
    return canvas;
  } finally {
    document.body.removeChild(host);
  }
}

/** Generate a real binary application/pdf Blob using HarfBuzz-shaped Gujarati rendering */
export async function generatePdfBlob(
  doc: PrintDocData,
  settings: ShopSettings,
  format: PrinterFormat = 'a4'
): Promise<{ blob: Blob; filename: string; pageCount: number }> {
  const effectiveFormat: PrinterFormat =
    format === 'a4' && doc.kind === 'table' && (doc.preferLandscape || doc.headers.length >= 7)
      ? 'a4_landscape'
      : format;

  const isThermal = effectiveFormat === '80mm' || effectiveFormat === '58mm';
  const isLandscape = effectiveFormat === 'a4_landscape';

  const widthPx =
    effectiveFormat === '58mm'
      ? 220
      : effectiveFormat === '80mm'
      ? 302
      : isLandscape
      ? 1122
      : 794;

  const pagesHtml =
    doc.kind === 'ledger' || doc.kind === 'table'
      ? buildPaginatedTablePages(doc, settings, effectiveFormat)
      : [renderSingleDocHtml(doc, settings, effectiveFormat)];

  let pdf: jsPDF;

  if (isThermal) {
    const widthMm = effectiveFormat === '58mm' ? 58 : 80;
    const canvas = await renderHtmlToCanvas(pagesHtml[0], widthPx);
    const heightMm = Math.max(80, Math.ceil((canvas.height * widthMm) / canvas.width) + 4);
    pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [widthMm, heightMm],
      compress: true,
    });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, widthMm, (canvas.height * widthMm) / canvas.width);
  } else {
    pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 6;
    const printableW = pageW - margin * 2;
    const printableH = pageH - margin * 2;

    let addedFirst = false;
    for (const html of pagesHtml) {
      const canvas = await renderHtmlToCanvas(html, widthPx);
      const scaledH = (canvas.height * printableW) / canvas.width;

      if (scaledH <= printableH) {
        if (addedFirst) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', margin, margin, printableW, scaledH);
        addedFirst = true;
      } else {
        // Safety slice if a single invoice/job card exceeds one A4 height
        const sliceCanvas = document.createElement('canvas');
        const ctx = sliceCanvas.getContext('2d');
        const pxPerMm = canvas.width / printableW;
        const slicePxH = Math.floor(printableH * pxPerMm);
        let y = 0;
        while (y < canvas.height) {
          const curH = Math.min(slicePxH, canvas.height - y);
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = curH;
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, sliceCanvas.width, curH);
            ctx.drawImage(canvas, 0, y, canvas.width, curH, 0, 0, canvas.width, curH);
          }
          if (addedFirst) pdf.addPage();
          pdf.addImage(sliceCanvas.toDataURL('image/jpeg', 0.93), 'JPEG', margin, margin, printableW, curH / pxPerMm);
          addedFirst = true;
          y += curH;
        }
      }
    }
  }

  const rawBlob = pdf.output('blob');
  const blob = new Blob([rawBlob], { type: 'application/pdf' });
  const filename = buildPdfFilename(doc);
  return { blob, filename, pageCount: pdf.getNumberOfPages() };
}

/** Generate and trigger direct .pdf download (NO window.print!) */
export async function downloadPdfDocument(
  doc: PrintDocData,
  settings: ShopSettings,
  format: PrinterFormat = 'a4'
): Promise<{ filename: string; sizeBytes: number; pageCount: number }> {
  const { blob, filename, pageCount } = await generatePdfBlob(doc, settings, format);
  downloadBlob(blob, filename);
  return { filename, sizeBytes: blob.size, pageCount };
}

/** Native Web Share API with real PDF File; falls back cleanly to direct download */
export async function sharePdfDocument(
  doc: PrintDocData,
  settings: ShopSettings,
  format: PrinterFormat = 'a4'
): Promise<{ shared: boolean; filename: string }> {
  const { blob, filename } = await generatePdfBlob(doc, settings, format);
  const file = new File([blob], filename, { type: 'application/pdf' });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({
        title: filename.replace(/\.pdf$/i, ''),
        text: `${settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'} - PDF દસ્તાવેજ`,
        files: [file],
      });
      return { shared: true, filename };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        return { shared: false, filename };
      }
    }
  }
  downloadBlob(blob, filename);
  return { shared: false, filename };
}
