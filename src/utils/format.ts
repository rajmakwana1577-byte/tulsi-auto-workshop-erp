import * as XLSX from 'xlsx';

/** Integer-paise conversion helpers to avoid floating point errors */
export function rupeesToPaise(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'string' ? Number(value.trim()) : value;
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100);
}

export function rupeesToPaiseZero(value: string | number | null | undefined): number {
  return rupeesToPaise(value) ?? 0;
}

export function paiseToRupees(paise: number | null | undefined): number {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return 0;
  return paise / 100;
}

export function paiseToInputString(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '';
  return (paise / 100).toString();
}

/** Format Indian numbering system with ₹ symbol */
export function formatCurrency(
  paise: number | null | undefined,
  privacyMasked = false,
  blankLabel = 'સેટ નથી'
): string {
  if (paise === null || paise === undefined) return blankLabel;
  if (privacyMasked) return '₹ ••••';
  const rupees = paise / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
  return `₹${formatted}`;
}

export function formatCurrencyStrict(paise: number, privacyMasked = false): string {
  if (privacyMasked) return '₹ ••••';
  const rupees = paise / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
  return `₹${formatted}`;
}

export function formatNumberIN(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

/** Date & Time in Asia/Kolkata timezone, DD/MM/YYYY format */
export function getTodayISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getNowTimeIST(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function formatDateDDMMYYYY(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const [y, m, d] = clean.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

/** Indian Financial Year (April 1 to March 31) */
export function getFinancialYearRange(referenceDateISO?: string): { start: string; end: string; label: string } {
  const iso = referenceDateISO || getTodayISO();
  const [yearStr, monthStr] = iso.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    start: `${startYear}-04-01`,
    end: `${endYear}-03-31`,
    label: `FY ${startYear}-${String(endYear).slice(-2)}`,
  };
}

export function getCurrentMonthRange(): { start: string; end: string } {
  const today = getTodayISO();
  const [y, m] = today.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${y}-${String(m).padStart(2, '0')}-01`,
    end: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

/** Accurate Oil Litre / Millilitre conversions */
export function litresToMl(litres: number): number {
  return Math.round(litres * 1000);
}

export function mlToLitres(ml: number): number {
  return Number((ml / 1000).toFixed(3));
}

export function formatOilQuantity(ml: number | null | undefined): string {
  if (ml === null || ml === undefined) return 'સેટ નથી';
  if (Math.abs(ml) >= 1000) {
    return `${formatNumberIN(ml / 1000, 3)} લિટર (${formatNumberIN(ml, 0)} ml)`;
  }
  return `${formatNumberIN(ml, 0)} ml`;
}

/** WhatsApp URL builder (never claims automatic delivery) */
export function buildWhatsAppUrl(mobile: string, message: string): string {
  const digits = mobile.replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildPaymentReminderMessage(
  shopName: string,
  customerName: string,
  duePaise: number,
  extraNote?: string
): string {
  const header = shopName ? `${shopName} તરફથી નમસ્કાર` : 'નમસ્કાર';
  const amount = formatCurrencyStrict(duePaise, false);
  return `${header} ${customerName},\nઆપની ખાતાવહી મુજબ કુલ બાકી રકમ ${amount} છે.${extraNote ? `\n${extraNote}` : ''}\nકૃપા કરીને અનુકૂળ સમયે ચુકવણી કરવા વિનંતી.\nઆભાર!`;
}

export function buildServiceReminderMessage(
  shopName: string,
  customerName: string,
  vehicleNumber: string,
  nextDate?: string,
  nextKm?: number | null
): string {
  const header = shopName ? `${shopName}` : 'તુલસી ઓટો એન્ડ પાર્ટ';
  const parts = [`${header} તરફથી નમસ્કાર ${customerName},`];
  parts.push(`આપના વાહન નં. ${vehicleNumber} ની આગામી સર્વિસ માટે યાદ અપાવીએ છીએ.`);
  if (nextDate) parts.push(`સર્વિસ તારીખ: ${formatDateDDMMYYYY(nextDate)}`);
  if (nextKm) parts.push(`કિલોમીટર: ${formatNumberIN(nextKm, 0)} km`);
  parts.push('આપની સુવિધા મુજબ વર્કશોપ પર પધારવા વિનંતી. આભાર!');
  return parts.join('\n');
}

/** Export array of objects to Excel (.xlsx) or CSV */
export function exportToExcel(rows: Record<string, unknown>[], filename: string, sheetName = 'Report'): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportToCSV(rows: Record<string, unknown>[], filename: string): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Simple non-cryptographic SHA-256 hash for local device convenience PIN lock */
export async function hashPin(pin: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`tulsi_auto_erp:${pin}`);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(`tulsi_auto_erp:${pin}`);
}

export function genLocalId(prefix = 'LN'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Tax calculation helper for inclusive / exclusive GST in integer paise */
export function calculateLineTax(
  qty: number,
  ratePaise: number,
  discountPaise: number,
  gstRate: number,
  isInclusive: boolean
): { taxablePaise: number; taxPaise: number; totalPaise: number } {
  const grossPaise = Math.max(0, Math.round(qty * ratePaise) - discountPaise);
  if (!gstRate || gstRate <= 0) {
    return { taxablePaise: grossPaise, taxPaise: 0, totalPaise: grossPaise };
  }
  if (isInclusive) {
    const taxablePaise = Math.round((grossPaise * 100) / (100 + gstRate));
    const taxPaise = grossPaise - taxablePaise;
    return { taxablePaise, taxPaise, totalPaise: grossPaise };
  } else {
    const taxPaise = Math.round((grossPaise * gstRate) / 100);
    return { taxablePaise: grossPaise, taxPaise, totalPaise: grossPaise + taxPaise };
  }
}
