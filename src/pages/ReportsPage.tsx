import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Printer, FileSpreadsheet } from 'lucide-react';
import { getDB } from '../db/database';
import { computeCustomerOutstandingMap, computePnL, computeSupplierPayableMap } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import type { Customer, ExpenseRecord, InventoryItem, Invoice, JobCard, PaymentRecord, Purchase, PurchaseReturn, SalesReturn, Supplier } from '../types/erp';
import { exportToCSV, exportToExcel, formatCurrencyStrict, formatDateDDMMYYYY, getCurrentMonthRange, getFinancialYearRange, getTodayISO } from '../utils/format';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

type ReportKey =
  | 'daily_sales'
  | 'monthly_sales'
  | 'yearly_sales'
  | 'daily_labour'
  | 'mechanic_revenue'
  | 'rickshaw_repair'
  | 'bike_repair'
  | 'oil_sales'
  | 'bearing_sales'
  | 'parts_sales'
  | 'brand_sales'
  | 'purchase_report'
  | 'sales_returns'
  | 'purchase_returns'
  | 'stock_report'
  | 'stock_valuation'
  | 'low_stock'
  | 'out_of_stock'
  | 'dead_stock'
  | 'customer_outstanding'
  | 'supplier_payable'
  | 'daily_rojmela'
  | 'pnl_summary'
  | 'gst_summary';

const REPORT_LIST: { key: ReportKey; label: string }[] = [
  { key: 'daily_sales', label: 'આજનું વેચાણ' },
  { key: 'monthly_sales', label: 'માસિક વેચાણ' },
  { key: 'yearly_sales', label: 'વાર્ષિક વેચાણ (FY)' },
  { key: 'daily_labour', label: 'રોજની મજૂરી આવક' },
  { key: 'mechanic_revenue', label: 'મિકેનિક પ્રમાણે આવક' },
  { key: 'rickshaw_repair', label: 'રિક્ષા રિપેરિંગ રિપોર્ટ' },
  { key: 'bike_repair', label: 'બાઈક રિપેરિંગ રિપોર્ટ' },
  { key: 'oil_sales', label: 'ઓઈલ વેચાણ રિપોર્ટ' },
  { key: 'bearing_sales', label: 'બેરિંગ વેચાણ રિપોર્ટ' },
  { key: 'parts_sales', label: 'પાર્ટ્સ પ્રમાણે વેચાણ' },
  { key: 'brand_sales', label: 'બ્રાન્ડ પ્રમાણે વેચાણ' },
  { key: 'purchase_report', label: 'ખરીદી રિપોર્ટ' },
  { key: 'sales_returns', label: 'વેચાણ રિટર્ન' },
  { key: 'purchase_returns', label: 'ખરીદી રિટર્ન' },
  { key: 'stock_report', label: 'સ્ટોક રિપોર્ટ' },
  { key: 'stock_valuation', label: 'સ્ટોક કિંમત રિપોર્ટ' },
  { key: 'low_stock', label: 'ઓછો સ્ટોક રિપોર્ટ' },
  { key: 'out_of_stock', label: 'ખાલી સ્ટોક રિપોર્ટ' },
  { key: 'dead_stock', label: 'ડેડ સ્ટોક રિપોર્ટ' },
  { key: 'customer_outstanding', label: 'ગ્રાહક ઉધારી રિપોર્ટ' },
  { key: 'supplier_payable', label: 'સપ્લાયર બાકી રકમ' },
  { key: 'daily_rojmela', label: 'દૈનિક રોજમેળ' },
  { key: 'pnl_summary', label: 'નફા-નુકસાન રિપોર્ટ' },
  { key: 'gst_summary', label: 'GST Summary' },
];

export const ReportsPage: React.FC = () => {
  const { privacyMode, dataVersion, notify } = useApp();
  const [selected, setSelected] = useState<ReportKey>('daily_sales');
  const fy = getFinancialYearRange();
  const [startDate, setStartDate] = useState(fy.start);
  const [endDate, setEndDate] = useState(fy.end);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [sReturns, setSReturns] = useState<SalesReturn[]>([]);
  const [pReturns, setPReturns] = useState<PurchaseReturn[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [custDue, setCustDue] = useState<Record<string, number>>({});
  const [supDue, setSupDue] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const db = await getDB();
    const [inv, pur, sr, pr, j, it, c, s, exp, pay, cd, sd] = await Promise.all([
      db.getAll('invoices'), db.getAll('purchases'), db.getAll('salesReturns'), db.getAll('purchaseReturns'),
      db.getAll('jobCards'), db.getAll('inventory'), db.getAll('customers'), db.getAll('suppliers'),
      db.getAll('expenses'), db.getAll('payments'), computeCustomerOutstandingMap(), computeSupplierPayableMap(),
    ]);
    setInvoices(inv); setPurchases(pur); setSReturns(sr); setPReturns(pr);
    setJobs(j); setInventory(it); setCustomers(c); setSuppliers(s);
    setExpenses(exp); setPayments(pay); setCustDue(cd); setSupDue(sd);
  }, []);

  useEffect(() => { load(); }, [load, dataVersion]);

  const inRange = (d: string) => (!startDate || d >= startDate) && (!endDate || d <= endDate);

  const reportData = useMemo((): { headers: string[]; rows: string[][] } => {
    const today = getTodayISO();
    const activeInv = invoices.filter((i) => i.status !== 'cancelled');
    const rangeInv = activeInv.filter((i) => inRange(i.date));

    switch (selected) {
      case 'daily_sales':
        return {
          headers: ['બિલ નં.', 'ગ્રાહક', 'વાહન', 'કુલ રકમ', 'મળેલ', 'બાકી'],
          rows: activeInv.filter((i) => i.date === today).map((i) => [i.id, i.customerName, i.vehicleNumber || 'કાઉન્ટર', formatCurrencyStrict(i.grandTotalPaise), formatCurrencyStrict(i.paidPaise), formatCurrencyStrict(i.duePaise)]),
        };
      case 'monthly_sales':
      case 'yearly_sales':
        return {
          headers: ['તારીખ', 'બિલ નં.', 'ગ્રાહક', 'પાર્ટ્સ', 'ઓઈલ', 'મજૂરી', 'કુલ'],
          rows: rangeInv.map((i) => [formatDateDDMMYYYY(i.date), i.id, i.customerName, formatCurrencyStrict(i.sparePartsTotalPaise + i.bearingTotalPaise), formatCurrencyStrict(i.oilTotalPaise), formatCurrencyStrict(i.labourTotalPaise), formatCurrencyStrict(i.grandTotalPaise)]),
        };
      case 'daily_labour':
        return {
          headers: ['તારીખ', 'બિલ નં.', 'ગ્રાહક', 'મજૂરી રકમ'],
          rows: rangeInv.filter((i) => i.labourTotalPaise > 0).map((i) => [formatDateDDMMYYYY(i.date), i.id, i.customerName, formatCurrencyStrict(i.labourTotalPaise)]),
        };
      case 'mechanic_revenue': {
        const m: Record<string, { jobs: number; rev: number }> = {};
        jobs.filter((j) => inRange(j.arrivalDate)).forEach((j) => {
          const k = j.mechanicName || 'અન્ય';
          if (!m[k]) m[k] = { jobs: 0, rev: 0 };
          m[k].jobs++;
          m[k].rev += j.labour.reduce((s, l) => s + l.totalPaise, 0);
        });
        return { headers: ['મિકેનિક', 'જોબ સંખ્યા', 'મજૂરી આવક'], rows: Object.entries(m).map(([k, v]) => [k, String(v.jobs), formatCurrencyStrict(v.rev)]) };
      }
      case 'rickshaw_repair':
        return {
          headers: ['જોબ નં.', 'તારીખ', 'વાહન', 'ગ્રાહક', 'સ્થિતિ'],
          rows: jobs.filter((j) => j.vehicleType.includes('રિક્ષા') && inRange(j.arrivalDate)).map((j) => [j.id, formatDateDDMMYYYY(j.arrivalDate), j.vehicleNumber, j.customerName, j.status]),
        };
      case 'bike_repair':
        return {
          headers: ['જોબ નં.', 'તારીખ', 'વાહન', 'ગ્રાહક', 'સ્થિતિ'],
          rows: jobs.filter((j) => !j.vehicleType.includes('રિક્ષા') && inRange(j.arrivalDate)).map((j) => [j.id, formatDateDDMMYYYY(j.arrivalDate), j.vehicleNumber, j.customerName, j.status]),
        };
      case 'oil_sales':
      case 'bearing_sales':
      case 'parts_sales': {
        const typeKey = selected === 'oil_sales' ? 'oil' : selected === 'bearing_sales' ? 'bearing' : 'spare_part';
        const agg: Record<string, { qty: number; amt: number }> = {};
        rangeInv.forEach((i) => i.lines.filter((l) => l.lineType === typeKey).forEach((l) => {
          if (!agg[l.name]) agg[l.name] = { qty: 0, amt: 0 };
          agg[l.name].qty += l.quantity;
          agg[l.name].amt += l.lineTotalPaise;
        }));
        return { headers: ['વસ્તુ', 'વેચાયેલ જથ્થો', 'વેચાણ રકમ'], rows: Object.entries(agg).map(([k, v]) => [k, String(v.qty), formatCurrencyStrict(v.amt)]) };
      }
      case 'brand_sales': {
        const agg: Record<string, number> = {};
        rangeInv.forEach((i) => i.lines.forEach((l) => {
          if (!l.itemId) return;
          const b = inventory.find((x) => x.id === l.itemId)?.brand || 'બ્રાન્ડ વગર';
          agg[b] = (agg[b] ?? 0) + l.lineTotalPaise;
        }));
        return { headers: ['બ્રાન્ડ', 'કુલ વેચાણ'], rows: Object.entries(agg).map(([k, v]) => [k, formatCurrencyStrict(v)]) };
      }
      case 'purchase_report':
        return {
          headers: ['PUR નં.', 'તારીખ', 'સપ્લાયર', 'કુલ', 'બાકી'],
          rows: purchases.filter((p) => inRange(p.date)).map((p) => [p.id, formatDateDDMMYYYY(p.date), p.supplierName, formatCurrencyStrict(p.totalPaise), formatCurrencyStrict(p.duePaise)]),
        };
      case 'sales_returns':
        return {
          headers: ['ID', 'તારીખ', 'બિલ નં.', 'રકમ', 'કારણ'],
          rows: sReturns.filter((r) => inRange(r.date)).map((r) => [r.id, formatDateDDMMYYYY(r.date), r.invoiceId, formatCurrencyStrict(r.totalPaise), r.reason]),
        };
      case 'purchase_returns':
        return {
          headers: ['ID', 'તારીખ', 'ખરીદી નં.', 'ક્રેડિટ નોટ', 'રકમ'],
          rows: pReturns.filter((r) => inRange(r.date)).map((r) => [r.id, formatDateDDMMYYYY(r.date), r.purchaseId, r.creditNoteNumber || '—', formatCurrencyStrict(r.totalPaise)]),
        };
      case 'stock_report':
        return {
          headers: ['SKU', 'વસ્તુ', 'બ્રાન્ડ', 'સ્ટોક', 'એકમ'],
          rows: inventory.map((i) => [i.id, i.name, i.brand || '—', i.isStockConfigured ? String(i.currentQty) : 'સેટ નથી', i.unit]),
        };
      case 'stock_valuation':
        return {
          headers: ['SKU', 'વસ્તુ', 'સ્ટોક', 'સરેરાશ ભાવ', 'કુલ કિંમત'],
          rows: inventory.filter((i) => i.isStockConfigured).map((i) => {
            const cost = i.avgCostPaise ?? i.purchaseRatePaise ?? 0;
            return [i.id, i.name, `${i.currentQty} ${i.unit}`, formatCurrencyStrict(cost), formatCurrencyStrict(Math.round(i.currentQty * cost))];
          }),
        };
      case 'low_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'હાલનો સ્ટોક', 'ઓછામાં ઓછો'],
          rows: inventory.filter((i) => i.isStockConfigured && i.minStock !== null && i.currentQty > 0 && i.currentQty <= i.minStock).map((i) => [i.id, i.name, `${i.currentQty} ${i.unit}`, String(i.minStock)]),
        };
      case 'out_of_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'કેટેગરી'],
          rows: inventory.filter((i) => i.isStockConfigured && i.currentQty <= 0).map((i) => [i.id, i.name, i.subCategory]),
        };
      case 'dead_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'હાલનો સ્ટોક'],
          rows: inventory.filter((i) => i.isStockConfigured && i.currentQty > 0 && i.soldQty === 0).map((i) => [i.id, i.name, `${i.currentQty} ${i.unit}`]),
        };
      case 'customer_outstanding':
        return {
          headers: ['ID', 'ગ્રાહક', 'મોબાઇલ', 'બાકી રકમ'],
          rows: customers.filter((c) => (custDue[c.id] ?? 0) > 0).map((c) => [c.id, c.name, c.mobile, formatCurrencyStrict(custDue[c.id])]),
        };
      case 'supplier_payable':
        return {
          headers: ['ID', 'સપ્લાયર', 'મોબાઇલ', 'ચૂકવવાની બાકી'],
          rows: suppliers.filter((s) => (supDue[s.id] ?? 0) > 0).map((s) => [s.id, s.name, s.mobile, formatCurrencyStrict(supDue[s.id])]),
        };
      case 'daily_rojmela':
        return {
          headers: ['તારીખ', 'રસીદ', 'પાર્ટી', 'પ્રકાર', 'પદ્ધતિ', 'રકમ'],
          rows: payments.filter((p) => inRange(p.date)).map((p) => [formatDateDDMMYYYY(p.date), p.id, p.partyName, p.direction === 'in' ? 'આવક' : 'જાવક', p.paymentMode, formatCurrencyStrict(p.amountPaise)]),
        };
      case 'pnl_summary': {
        const pnl = computePnL(invoices, sReturns, expenses, payments, startDate, endDate);
        return {
          headers: ['વિગત', 'રકમ'],
          rows: [
            ['કુલ વેચાણ (Gross Sales)', formatCurrencyStrict(pnl.grossSalesPaise)],
            ['વેચાણ રિટર્ન', formatCurrencyStrict(pnl.salesReturnsPaise)],
            ['ચોખ્ખું વેચાણ (Net Sales)', formatCurrencyStrict(pnl.netSalesPaise)],
            ['મજૂરી આવક', formatCurrencyStrict(pnl.labourRevenuePaise)],
            ['COGS (પડતર)', formatCurrencyStrict(pnl.cogsPaise)],
            ['કુલ નફો (Gross Profit)', formatCurrencyStrict(pnl.grossProfitPaise)],
            ['દુકાન અને પગાર ખર્ચ', formatCurrencyStrict(pnl.operatingExpensesPaise)],
            ['ચોખ્ખો નફો (Net Profit)', formatCurrencyStrict(pnl.netOperatingProfitPaise)],
          ],
        };
      }
      case 'gst_summary': {
        const outGst = rangeInv.reduce((s, i) => s + i.gstTotalPaise, 0);
        const inGst = purchases.filter((p) => inRange(p.date)).reduce((s, p) => s + p.taxPaise, 0);
        return {
          headers: ['વિગત', 'રકમ'],
          rows: [
            ['આઉટપુટ GST (વેચાણ પર)', formatCurrencyStrict(outGst)],
            ['ઇનપુટ GST (ખરીદી પર)', formatCurrencyStrict(inGst)],
            ['ચોખ્ખો GST તફાવત', formatCurrencyStrict(outGst - inGst)],
          ],
        };
      }
      default:
        return { headers: [], rows: [] };
    }
  }, [selected, invoices, purchases, sReturns, pReturns, jobs, inventory, customers, suppliers, expenses, payments, custDue, supDue, startDate, endDate]);

  const toObjects = () =>
    reportData.rows.map((row) => {
      const obj: Record<string, string> = {};
      reportData.headers.forEach((h, i) => { obj[h] = row[i] ?? ''; });
      return obj;
    });

  const label = REPORT_LIST.find((r) => r.key === selected)?.label ?? '';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><BarChart3 size={22} color="var(--accent)" /> વ્યવસાય રિપોર્ટ</h1>
          <p className="page-subtitle">ભારતીય નાણાકીય વર્ષ (એપ્રિલ–માર્ચ) • Excel, CSV અને PDF નિકાસ</p>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => { exportToExcel(toObjects(), `tulsi-${selected}-${getTodayISO()}`, label); notify('Excel ફાઇલ ડાઉનલોડ થઈ.', 'success'); }}
          >
            <FileSpreadsheet size={15} /> Excel
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => { exportToCSV(toObjects(), `tulsi-${selected}-${getTodayISO()}`); notify('CSV ફાઇલ ડાઉનલોડ થઈ.', 'success'); }}
          >
            <Download size={15} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setPrintDoc({ kind: 'table', title: label, subtitle: `${formatDateDDMMYYYY(startDate)} થી ${formatDateDDMMYYYY(endDate)}`, headers: reportData.headers, rows: reportData.rows })}
          >
            <Printer size={15} /> PDF / પ્રિન્ટ
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="form-grid-3">
          <div className="field">
            <label>રિપોર્ટ પસંદ કરો</label>
            <select className="select" value={selected} onChange={(e) => setSelected(e.target.value as ReportKey)}>
              {REPORT_LIST.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label>શરૂઆતની તારીખ</label>
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="field">
            <label>અંતિમ તારીખ</label>
            <input className="input" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <div className="flex-row" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const t = getTodayISO(); setStartDate(t); setEndDate(t); }}>આજે</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const m = getCurrentMonthRange(); setStartDate(m.start); setEndDate(m.end); }}>ચાલુ મહિનો</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const f = getFinancialYearRange(); setStartDate(f.start); setEndDate(f.end); }}>{fy.label}</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>{reportData.headers.map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {reportData.rows.length === 0 ? (
              <tr><td colSpan={Math.max(1, reportData.headers.length)} className="text-center text-muted">આ સમયગાળા માટે કોઈ માહિતી નથી.</td></tr>
            ) : (
              reportData.rows.slice(0, 300).map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>{privacyMode && cell.startsWith('₹') ? '₹ ••••' : cell}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
