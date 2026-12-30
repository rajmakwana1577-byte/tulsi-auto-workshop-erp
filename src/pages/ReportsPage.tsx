import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Loader2, Printer, Share2 } from 'lucide-react';
import { getDB } from '../db/database';
import { computeCustomerOutstandingMap, computePnL, computeSupplierPayableMap } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { VEHICLE_TYPES } from '../data/catalogs';
import type {
  Customer,
  Employee,
  ExpenseRecord,
  InventoryItem,
  Invoice,
  JobCard,
  PaymentRecord,
  Purchase,
  PurchaseReturn,
  SalesReturn,
  StockMovement,
  Supplier,
} from '../types/erp';
import {
  exportToCSV,
  exportToExcel,
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  getCurrentMonthRange,
  getFinancialYearRange,
  getTodayISO,
} from '../utils/format';
import { usePdfExport } from '../utils/usePdfExport';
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
  | 'spare_parts_stock'
  | 'oil_stock'
  | 'bearing_stock'
  | 'stock_valuation'
  | 'stock_movements'
  | 'low_stock'
  | 'out_of_stock'
  | 'dead_stock'
  | 'customer_outstanding'
  | 'supplier_payable'
  | 'daily_rojmela'
  | 'income_expense'
  | 'cash_ledger'
  | 'bank_ledger'
  | 'employee_salary'
  | 'pnl_summary'
  | 'gst_summary';

const REPORT_LIST: { key: ReportKey; label: string; slug: string }[] = [
  { key: 'daily_sales', label: 'આજનું વેચાણ', slug: 'Daily-Sales' },
  { key: 'monthly_sales', label: 'માસિક વેચાણ', slug: 'Monthly-Sales' },
  { key: 'yearly_sales', label: 'વાર્ષિક વેચાણ (FY)', slug: 'Yearly-Sales' },
  { key: 'daily_labour', label: 'રિપેરિંગ મજૂરી રિપોર્ટ', slug: 'Labour-Report' },
  { key: 'mechanic_revenue', label: 'મિકેનિક પ્રમાણે આવક', slug: 'Mechanic-Revenue' },
  { key: 'rickshaw_repair', label: 'રિક્ષા રિપેરિંગ રિપોર્ટ', slug: 'Rickshaw-Repair' },
  { key: 'bike_repair', label: 'બાઈક રિપેરિંગ રિપોર્ટ', slug: 'Bike-Repair' },
  { key: 'oil_sales', label: 'ઓઈલ વેચાણ રિપોર્ટ', slug: 'Oil-Sales' },
  { key: 'bearing_sales', label: 'બેરિંગ વેચાણ રિપોર્ટ', slug: 'Bearing-Sales' },
  { key: 'parts_sales', label: 'પાર્ટ્સ પ્રમાણે વેચાણ', slug: 'Parts-Sales' },
  { key: 'brand_sales', label: 'બ્રાન્ડ પ્રમાણે વેચાણ', slug: 'Brand-Sales' },
  { key: 'purchase_report', label: 'ખરીદી રિપોર્ટ', slug: 'Purchase-Report' },
  { key: 'sales_returns', label: 'વેચાણ રિટર્ન', slug: 'Sales-Returns' },
  { key: 'purchase_returns', label: 'ખરીદી રિટર્ન', slug: 'Purchase-Returns' },
  { key: 'stock_report', label: 'સંપૂર્ણ સ્ટોક રિપોર્ટ', slug: 'Stock-Report' },
  { key: 'spare_parts_stock', label: 'સ્પેરપાર્ટ્સ સ્ટોક', slug: 'Spare-Parts-Stock' },
  { key: 'oil_stock', label: 'ઓઈલ સ્ટોક', slug: 'Oil-Stock' },
  { key: 'bearing_stock', label: 'બેરિંગ સ્ટોક', slug: 'Bearing-Stock' },
  { key: 'stock_valuation', label: 'સ્ટોક મૂલ્ય રિપોર્ટ', slug: 'Stock-Valuation' },
  { key: 'stock_movements', label: 'સ્ટોક આવક-જાવક રિપોર્ટ', slug: 'Stock-Movements' },
  { key: 'low_stock', label: 'ઓછો સ્ટોક રિપોર્ટ', slug: 'Low-Stock' },
  { key: 'out_of_stock', label: 'ખાલી સ્ટોક રિપોર્ટ', slug: 'Out-Of-Stock' },
  { key: 'dead_stock', label: 'ડેડ સ્ટોક રિપોર્ટ', slug: 'Dead-Stock' },
  { key: 'customer_outstanding', label: 'ગ્રાહક ઉધારી રિપોર્ટ', slug: 'Customer-Outstanding' },
  { key: 'supplier_payable', label: 'સપ્લાયર બાકી રકમ', slug: 'Supplier-Payable' },
  { key: 'daily_rojmela', label: 'દૈનિક રોજમેળ', slug: 'Daily-Rojmela' },
  { key: 'income_expense', label: 'આવક અને ખર્ચ રિપોર્ટ', slug: 'Income-Expense' },
  { key: 'cash_ledger', label: 'રોકડ ખાતાવહી', slug: 'Cash-Ledger' },
  { key: 'bank_ledger', label: 'બેંક ખાતાવહી', slug: 'Bank-Ledger' },
  { key: 'employee_salary', label: 'કર્મચારી પગાર રિપોર્ટ', slug: 'Employee-Salary' },
  { key: 'pnl_summary', label: 'નફા-નુકસાન રિપોર્ટ', slug: 'Profit-Loss' },
  { key: 'gst_summary', label: 'GST રિપોર્ટ', slug: 'GST-Summary' },
];

export const ReportsPage: React.FC = () => {
  const { privacyMode, dataVersion, notify } = useApp();
  const { exporting, downloadPdf, sharePdf } = usePdfExport();
  const fy = getFinancialYearRange();
  const today = getTodayISO();

  const [selected, setSelected] = useState<ReportKey>('daily_sales');
  // Default to today's actual date for "આજનું વેચાણ"
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [customerFilter, setCustomerFilter] = useState('');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [sReturns, setSReturns] = useState<SalesReturn[]>([]);
  const [pReturns, setPReturns] = useState<PurchaseReturn[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [custDue, setCustDue] = useState<Record<string, number>>({});
  const [supDue, setSupDue] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const db = await getDB();
    const [inv, pur, sr, pr, j, it, mv, c, s, emp, exp, pay, cd, sd] = await Promise.all([
      db.getAll('invoices'),
      db.getAll('purchases'),
      db.getAll('salesReturns'),
      db.getAll('purchaseReturns'),
      db.getAll('jobCards'),
      db.getAll('inventory'),
      db.getAll('stockMovements'),
      db.getAll('customers'),
      db.getAll('suppliers'),
      db.getAll('employees'),
      db.getAll('expenses'),
      db.getAll('payments'),
      computeCustomerOutstandingMap(),
      computeSupplierPayableMap(),
    ]);
    setInvoices(inv);
    setPurchases(pur);
    setSReturns(sr);
    setPReturns(pr);
    setJobs(j);
    setInventory(it);
    setMovements(mv.sort((a, b) => b.date.localeCompare(a.date)));
    setCustomers(c);
    setSuppliers(s);
    setEmployees(emp);
    setExpenses(exp);
    setPayments(pay);
    setCustDue(cd);
    setSupDue(sd);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const handleSelectReport = (key: ReportKey) => {
    setSelected(key);
    if (key === 'daily_sales' || key === 'daily_rojmela') {
      const t = getTodayISO();
      setStartDate(t);
      setEndDate(t);
    } else if (key === 'monthly_sales') {
      const m = getCurrentMonthRange();
      setStartDate(m.start);
      setEndDate(m.end);
    } else if (key === 'yearly_sales' || key === 'pnl_summary' || key === 'gst_summary') {
      const f = getFinancialYearRange();
      setStartDate(f.start);
      setEndDate(f.end);
    }
  };

  const inRange = (d: string) => (!startDate || d >= startDate) && (!endDate || d <= endDate);
  const matchesSearch = (parts: (string | number | undefined | null)[]) => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return true;
    return parts.join(' ').toLowerCase().includes(q);
  };

  const reportData = useMemo((): {
    headers: string[];
    rows: string[][];
    footerRow?: string[];
    rightAlignCols?: number[];
  } => {
    const activeInv = invoices.filter((i) => i.status !== 'cancelled');
    const rangeInv = activeInv.filter((i) => {
      if (!inRange(i.date)) return false;
      if (customerFilter && i.customerId !== customerFilter) return false;
      if (paymentStatusFilter && i.status !== paymentStatusFilter) return false;
      return matchesSearch([i.id, i.customerName, i.vehicleNumber, i.jobCardId]);
    });

    const filteredJobs = jobs.filter((j) => {
      if (!inRange(j.arrivalDate)) return false;
      if (customerFilter && j.customerId !== customerFilter) return false;
      if (vehicleTypeFilter && j.vehicleType !== vehicleTypeFilter) return false;
      return matchesSearch([j.id, j.customerName, j.vehicleNumber, j.mechanicName]);
    });

    const filteredInventory = inventory.filter((i) => {
      if (categoryFilter && i.category !== categoryFilter) return false;
      return matchesSearch([i.id, i.name, i.brand, i.partNumber, i.bearingNumber, i.subCategory]);
    });

    switch (selected) {
      case 'daily_sales': {
        const g = rangeInv.reduce((s, i) => s + i.grandTotalPaise, 0);
        const p = rangeInv.reduce((s, i) => s + i.paidPaise, 0);
        const d = rangeInv.reduce((s, i) => s + i.duePaise, 0);
        return {
          headers: ['બિલ નં.', 'તારીખ', 'ગ્રાહક', 'વાહન', 'કુલ રકમ', 'મળેલ', 'બાકી'],
          rows: rangeInv.map((i) => [
            i.id,
            formatDateDDMMYYYY(i.date),
            i.customerName,
            i.vehicleNumber || 'કાઉન્ટર',
            formatCurrencyStrict(i.grandTotalPaise),
            formatCurrencyStrict(i.paidPaise),
            formatCurrencyStrict(i.duePaise),
          ]),
          footerRow: ['કુલ', '', `${rangeInv.length} બિલ`, '', formatCurrencyStrict(g), formatCurrencyStrict(p), formatCurrencyStrict(d)],
          rightAlignCols: [4, 5, 6],
        };
      }
      case 'monthly_sales':
      case 'yearly_sales': {
        const parts = rangeInv.reduce((s, i) => s + i.sparePartsTotalPaise + i.bearingTotalPaise, 0);
        const oil = rangeInv.reduce((s, i) => s + i.oilTotalPaise, 0);
        const lab = rangeInv.reduce((s, i) => s + i.labourTotalPaise, 0);
        const tot = rangeInv.reduce((s, i) => s + i.grandTotalPaise, 0);
        return {
          headers: ['તારીખ', 'બિલ નં.', 'ગ્રાહક', 'પાર્ટ્સ', 'ઓઈલ', 'મજૂરી', 'કુલ'],
          rows: rangeInv.map((i) => [
            formatDateDDMMYYYY(i.date),
            i.id,
            i.customerName,
            formatCurrencyStrict(i.sparePartsTotalPaise + i.bearingTotalPaise),
            formatCurrencyStrict(i.oilTotalPaise),
            formatCurrencyStrict(i.labourTotalPaise),
            formatCurrencyStrict(i.grandTotalPaise),
          ]),
          footerRow: ['કુલ', '', `${rangeInv.length} બિલ`, formatCurrencyStrict(parts), formatCurrencyStrict(oil), formatCurrencyStrict(lab), formatCurrencyStrict(tot)],
          rightAlignCols: [3, 4, 5, 6],
        };
      }
      case 'daily_labour': {
        const list = rangeInv.filter((i) => i.labourTotalPaise > 0);
        const sum = list.reduce((s, i) => s + i.labourTotalPaise, 0);
        return {
          headers: ['તારીખ', 'બિલ નં.', 'ગ્રાહક', 'વાહન', 'મજૂરી રકમ'],
          rows: list.map((i) => [formatDateDDMMYYYY(i.date), i.id, i.customerName, i.vehicleNumber || '—', formatCurrencyStrict(i.labourTotalPaise)]),
          footerRow: ['કુલ', '', '', `${list.length} બિલ`, formatCurrencyStrict(sum)],
          rightAlignCols: [4],
        };
      }
      case 'mechanic_revenue': {
        const m: Record<string, { jobs: number; rev: number }> = {};
        filteredJobs.forEach((j) => {
          const k = j.mechanicName || 'અન્ય';
          if (!m[k]) m[k] = { jobs: 0, rev: 0 };
          m[k].jobs++;
          m[k].rev += j.labour.reduce((s, l) => s + l.totalPaise, 0);
        });
        const entries = Object.entries(m);
        return {
          headers: ['મિકેનિક', 'જોબ સંખ્યા', 'મજૂરી આવક'],
          rows: entries.map(([k, v]) => [k, String(v.jobs), formatCurrencyStrict(v.rev)]),
          footerRow: ['કુલ', String(entries.reduce((s, [, v]) => s + v.jobs, 0)), formatCurrencyStrict(entries.reduce((s, [, v]) => s + v.rev, 0))],
          rightAlignCols: [1, 2],
        };
      }
      case 'rickshaw_repair':
        return {
          headers: ['જોબ નં.', 'તારીખ', 'વાહન', 'ગ્રાહક', 'મિકેનિક', 'સ્થિતિ'],
          rows: filteredJobs.filter((j) => j.vehicleType.includes('રિક્ષા')).map((j) => [j.id, formatDateDDMMYYYY(j.arrivalDate), j.vehicleNumber, j.customerName, j.mechanicName || '—', j.status]),
        };
      case 'bike_repair':
        return {
          headers: ['જોબ નં.', 'તારીખ', 'વાહન', 'ગ્રાહક', 'મિકેનિક', 'સ્થિતિ'],
          rows: filteredJobs.filter((j) => !j.vehicleType.includes('રિક્ષા')).map((j) => [j.id, formatDateDDMMYYYY(j.arrivalDate), j.vehicleNumber, j.customerName, j.mechanicName || '—', j.status]),
        };
      case 'oil_sales':
      case 'bearing_sales':
      case 'parts_sales': {
        const typeKey = selected === 'oil_sales' ? 'oil' : selected === 'bearing_sales' ? 'bearing' : 'spare_part';
        const agg: Record<string, { qty: number; amt: number }> = {};
        rangeInv.forEach((i) =>
          i.lines
            .filter((l) => l.lineType === typeKey)
            .forEach((l) => {
              if (!agg[l.name]) agg[l.name] = { qty: 0, amt: 0 };
              agg[l.name].qty += l.quantity;
              agg[l.name].amt += l.lineTotalPaise;
            })
        );
        const entries = Object.entries(agg);
        return {
          headers: ['વસ્તુ', 'વેચાયેલ જથ્થો', 'વેચાણ રકમ'],
          rows: entries.map(([k, v]) => [k, String(v.qty), formatCurrencyStrict(v.amt)]),
          footerRow: ['કુલ', String(entries.reduce((s, [, v]) => s + v.qty, 0)), formatCurrencyStrict(entries.reduce((s, [, v]) => s + v.amt, 0))],
          rightAlignCols: [1, 2],
        };
      }
      case 'brand_sales': {
        const agg: Record<string, number> = {};
        rangeInv.forEach((i) =>
          i.lines.forEach((l) => {
            if (!l.itemId) return;
            const b = inventory.find((x) => x.id === l.itemId)?.brand || 'બ્રાન્ડ વગર';
            agg[b] = (agg[b] ?? 0) + l.lineTotalPaise;
          })
        );
        const entries = Object.entries(agg);
        return {
          headers: ['બ્રાન્ડ', 'કુલ વેચાણ'],
          rows: entries.map(([k, v]) => [k, formatCurrencyStrict(v)]),
          footerRow: ['કુલ', formatCurrencyStrict(entries.reduce((s, [, v]) => s + v, 0))],
          rightAlignCols: [1],
        };
      }
      case 'purchase_report': {
        const list = purchases.filter((p) => inRange(p.date) && matchesSearch([p.id, p.supplierName, p.supplierBillNumber]));
        return {
          headers: ['PUR નં.', 'તારીખ', 'સપ્લાયર', 'બિલ નં.', 'કુલ', 'બાકી'],
          rows: list.map((p) => [p.id, formatDateDDMMYYYY(p.date), p.supplierName, p.supplierBillNumber || '—', formatCurrencyStrict(p.totalPaise), formatCurrencyStrict(p.duePaise)]),
          footerRow: ['કુલ', '', `${list.length} બિલ`, '', formatCurrencyStrict(list.reduce((s, p) => s + p.totalPaise, 0)), formatCurrencyStrict(list.reduce((s, p) => s + p.duePaise, 0))],
          rightAlignCols: [4, 5],
        };
      }
      case 'sales_returns': {
        const list = sReturns.filter((r) => inRange(r.date));
        return {
          headers: ['ID', 'તારીખ', 'બિલ નં.', 'રકમ', 'કારણ'],
          rows: list.map((r) => [r.id, formatDateDDMMYYYY(r.date), r.invoiceId, formatCurrencyStrict(r.totalPaise), r.reason]),
          footerRow: ['કુલ', '', `${list.length} રિટર્ન`, formatCurrencyStrict(list.reduce((s, r) => s + r.totalPaise, 0)), ''],
          rightAlignCols: [3],
        };
      }
      case 'purchase_returns': {
        const list = pReturns.filter((r) => inRange(r.date));
        return {
          headers: ['ID', 'તારીખ', 'ખરીદી નં.', 'ક્રેડિટ નોટ', 'રકમ'],
          rows: list.map((r) => [r.id, formatDateDDMMYYYY(r.date), r.purchaseId, r.creditNoteNumber || '—', formatCurrencyStrict(r.totalPaise)]),
          footerRow: ['કુલ', '', '', `${list.length} રિટર્ન`, formatCurrencyStrict(list.reduce((s, r) => s + r.totalPaise, 0))],
          rightAlignCols: [4],
        };
      }
      case 'stock_report':
        return {
          headers: ['SKU', 'વસ્તુ', 'બ્રાન્ડ', 'Part No.', 'સ્ટોક', 'એકમ'],
          rows: filteredInventory.map((i) => [i.id, i.name, i.brand || '—', i.bearingNumber || i.partNumber || '—', i.isStockConfigured ? String(i.currentQty) : 'સેટ નથી', i.unit]),
          rightAlignCols: [4],
        };
      case 'spare_parts_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'કેટેગરી', 'બ્રાન્ડ', 'સ્ટોક', 'એકમ'],
          rows: filteredInventory.filter((i) => i.category === 'bike_part' || i.category === 'rickshaw_part').map((i) => [i.id, i.name, i.subCategory, i.brand || '—', i.isStockConfigured ? String(i.currentQty) : 'સેટ નથી', i.unit]),
          rightAlignCols: [4],
        };
      case 'oil_stock':
        return {
          headers: ['SKU', 'ઓઈલ નામ', 'SAE / ગ્રેડ', 'બ્રાન્ડ', 'સ્ટોક', 'એકમ'],
          rows: filteredInventory.filter((i) => i.category === 'oil_lubricant' || i.category === 'consumable').map((i) => [i.id, i.name, i.saeGrade || '—', i.brand || '—', i.isStockConfigured ? String(i.currentQty) : 'સેટ નથી', i.unit]),
          rightAlignCols: [4],
        };
      case 'bearing_stock':
        return {
          headers: ['SKU', 'બેરિંગ નં.', 'બ્રાન્ડ', 'સીલ', 'ક્લિયરન્સ', 'સ્ટોક'],
          rows: filteredInventory.filter((i) => i.category === 'bearing').map((i) => [i.id, i.bearingNumber || i.name, i.brand || '—', i.sealType || '—', i.clearanceGrade || '—', i.isStockConfigured ? `${i.currentQty} ${i.unit}` : 'સેટ નથી']),
          rightAlignCols: [5],
        };
      case 'stock_valuation': {
        const list = filteredInventory.filter((i) => i.isStockConfigured);
        const totalVal = list.reduce((s, i) => s + Math.round(i.currentQty * (i.avgCostPaise ?? i.purchaseRatePaise ?? 0)), 0);
        return {
          headers: ['SKU', 'વસ્તુ', 'સ્ટોક', 'સરેરાશ ભાવ', 'કુલ કિંમત'],
          rows: list.map((i) => {
            const cost = i.avgCostPaise ?? i.purchaseRatePaise ?? 0;
            return [i.id, i.name, `${i.currentQty} ${i.unit}`, formatCurrencyStrict(cost), formatCurrencyStrict(Math.round(i.currentQty * cost))];
          }),
          footerRow: ['કુલ', `${list.length} વસ્તુ`, '', '', formatCurrencyStrict(totalVal)],
          rightAlignCols: [2, 3, 4],
        };
      }
      case 'stock_movements': {
        const list = movements.filter((m) => inRange(m.date) && matchesSearch([m.id, m.itemId, m.itemName, m.referenceId, m.reason]));
        return {
          headers: ['તારીખ', 'MOV ID', 'વસ્તુ', 'પ્રકાર', 'જથ્થો', 'પછીનો સ્ટોક', 'સંદર્ભ'],
          rows: list.map((m) => [formatDateDDMMYYYY(m.date), m.id, m.itemName, m.type, `${m.quantity > 0 ? '+' : ''}${m.quantity} ${m.unit}`, `${m.balanceAfter} ${m.unit}`, m.referenceId]),
          rightAlignCols: [4, 5],
        };
      }
      case 'low_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'હાલનો સ્ટોક', 'ઓછામાં ઓછો'],
          rows: filteredInventory.filter((i) => i.isStockConfigured && i.minStock !== null && i.currentQty > 0 && i.currentQty <= i.minStock).map((i) => [i.id, i.name, `${i.currentQty} ${i.unit}`, String(i.minStock)]),
          rightAlignCols: [2, 3],
        };
      case 'out_of_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'કેટેગરી'],
          rows: filteredInventory.filter((i) => i.isStockConfigured && i.currentQty <= 0).map((i) => [i.id, i.name, i.subCategory]),
        };
      case 'dead_stock':
        return {
          headers: ['SKU', 'વસ્તુ', 'હાલનો સ્ટોક'],
          rows: filteredInventory.filter((i) => i.isStockConfigured && i.currentQty > 0 && i.soldQty === 0).map((i) => [i.id, i.name, `${i.currentQty} ${i.unit}`]),
          rightAlignCols: [2],
        };
      case 'customer_outstanding': {
        const list = customers.filter((c) => (custDue[c.id] ?? 0) > 0 && (!customerFilter || c.id === customerFilter) && matchesSearch([c.id, c.name, c.mobile]));
        return {
          headers: ['ID', 'ગ્રાહક', 'મોબાઇલ', 'બાકી રકમ'],
          rows: list.map((c) => [c.id, c.name, c.mobile, formatCurrencyStrict(custDue[c.id])]),
          footerRow: ['કુલ', `${list.length} ગ્રાહક`, '', formatCurrencyStrict(list.reduce((s, c) => s + custDue[c.id], 0))],
          rightAlignCols: [3],
        };
      }
      case 'supplier_payable': {
        const list = suppliers.filter((s) => (supDue[s.id] ?? 0) > 0 && matchesSearch([s.id, s.name, s.mobile]));
        return {
          headers: ['ID', 'સપ્લાયર', 'મોબાઇલ', 'ચૂકવવાની બાકી'],
          rows: list.map((s) => [s.id, s.name, s.mobile, formatCurrencyStrict(supDue[s.id])]),
          footerRow: ['કુલ', `${list.length} સપ્લાયર`, '', formatCurrencyStrict(list.reduce((s, x) => s + supDue[x.id], 0))],
          rightAlignCols: [3],
        };
      }
      case 'daily_rojmela': {
        const list = payments.filter((p) => inRange(p.date) && matchesSearch([p.id, p.partyName, p.paymentMode, p.notes]));
        const inSum = list.filter((p) => p.direction === 'in').reduce((s, p) => s + p.amountPaise, 0);
        const outSum = list.filter((p) => p.direction === 'out').reduce((s, p) => s + p.amountPaise, 0);
        return {
          headers: ['તારીખ', 'રસીદ', 'પાર્ટી', 'પદ્ધતિ', 'આવક', 'જાવક'],
          rows: list.map((p) => [
            formatDateDDMMYYYY(p.date),
            p.id,
            p.partyName,
            p.paymentMode,
            p.direction === 'in' ? formatCurrencyStrict(p.amountPaise) : '—',
            p.direction === 'out' ? formatCurrencyStrict(p.amountPaise) : '—',
          ]),
          footerRow: ['કુલ', '', `${list.length} વ્યવહાર`, '', formatCurrencyStrict(inSum), formatCurrencyStrict(outSum)],
          rightAlignCols: [4, 5],
        };
      }
      case 'income_expense': {
        const incList = payments.filter((p) => inRange(p.date) && p.direction === 'in' && p.category !== 'account_transfer');
        const expList = expenses.filter((e) => inRange(e.date));
        const rows: string[][] = [
          ...incList.map((p) => [formatDateDDMMYYYY(p.date), 'આવક', p.partyName, p.paymentMode, formatCurrencyStrict(p.amountPaise), '—']),
          ...expList.map((e) => [formatDateDDMMYYYY(e.date), 'ખર્ચ', `${e.category}: ${e.description}`, e.paymentMode, '—', formatCurrencyStrict(e.amountPaise)]),
        ];
        const incSum = incList.reduce((s, p) => s + p.amountPaise, 0);
        const expSum = expList.reduce((s, e) => s + e.amountPaise, 0);
        return {
          headers: ['તારીખ', 'પ્રકાર', 'વિગત', 'પદ્ધતિ', 'આવક', 'ખર્ચ'],
          rows,
          footerRow: ['કુલ', '', '', '', formatCurrencyStrict(incSum), formatCurrencyStrict(expSum)],
          rightAlignCols: [4, 5],
        };
      }
      case 'cash_ledger':
      case 'bank_ledger': {
        const targetAcc = selected === 'cash_ledger' ? 'ACC-CASH' : 'ACC-BANK';
        const list = payments.filter(
          (p) => inRange(p.date) && (p.accountId === targetAcc || p.toAccountId === targetAcc)
        ).sort((a, b) => a.date.localeCompare(b.date));
        let bal = 0;
        const rows = list.map((p) => {
          const isIn = (p.direction === 'in' && p.accountId === targetAcc) || p.toAccountId === targetAcc;
          const amt = p.amountPaise;
          bal += isIn ? amt : -amt;
          return [
            formatDateDDMMYYYY(p.date),
            p.id,
            p.partyName,
            isIn ? formatCurrencyStrict(amt) : '—',
            !isIn ? formatCurrencyStrict(amt) : '—',
            formatCurrencyStrict(bal),
          ];
        });
        return {
          headers: ['તારીખ', 'રસીદ', 'વિગત', 'આવક', 'જાવક', 'બાકી'],
          rows,
          footerRow: ['અંતિમ બાકી', '', '', '', '', formatCurrencyStrict(bal)],
          rightAlignCols: [3, 4, 5],
        };
      }
      case 'employee_salary': {
        const salTotal = employees.reduce((s, e) => s + e.salaryPaidTotalPaise, 0);
        const advTotal = employees.reduce((s, e) => s + e.advanceBalancePaise, 0);
        return {
          headers: ['ID', 'કર્મચારી', 'હોદ્દો', 'માસિક પગાર', 'એડવાન્સ', 'ચૂકવેલ પગાર'],
          rows: employees.map((e) => [
            e.id,
            e.name,
            e.role,
            e.monthlySalaryPaise !== null ? formatCurrencyStrict(e.monthlySalaryPaise) : 'સેટ નથી',
            formatCurrencyStrict(e.advanceBalancePaise),
            formatCurrencyStrict(e.salaryPaidTotalPaise),
          ]),
          footerRow: ['કુલ', `${employees.length} સ્ટાફ`, '', '', formatCurrencyStrict(advTotal), formatCurrencyStrict(salTotal)],
          rightAlignCols: [3, 4, 5],
        };
      }
      case 'pnl_summary': {
        const pnl = computePnL(invoices, sReturns, expenses, payments, startDate, endDate);
        return {
          headers: ['વિગત', 'રકમ'],
          rows: [
            ['કુલ વેચાણ (Gross Sales)', formatCurrencyStrict(pnl.grossSalesPaise)],
            ['વેચાણ રિટર્ન', `-${formatCurrencyStrict(pnl.salesReturnsPaise)}`],
            ['ચોખ્ખું વેચાણ (Net Sales)', formatCurrencyStrict(pnl.netSalesPaise)],
            ['રિપેરિંગ મજૂરી આવક', formatCurrencyStrict(pnl.labourRevenuePaise)],
            ['COGS (વેચેલા માલની પડતર)', `-${formatCurrencyStrict(pnl.cogsPaise)}`],
            ['કુલ નફો (Gross Profit)', formatCurrencyStrict(pnl.grossProfitPaise)],
            ['દુકાન અને પગાર ખર્ચ', `-${formatCurrencyStrict(pnl.operatingExpensesPaise)}`],
            ['GST અલગ રાખેલ (આવકમાં નહીં)', formatCurrencyStrict(pnl.gstCollectedPaise)],
          ],
          footerRow: ['ચોખ્ખો નફો (Net Profit)', formatCurrencyStrict(pnl.netOperatingProfitPaise)],
          rightAlignCols: [1],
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
          ],
          footerRow: ['ચોખ્ખો GST તફાવત', formatCurrencyStrict(outGst - inGst)],
          rightAlignCols: [1],
        };
      }
      default:
        return { headers: [], rows: [] };
    }
  }, [
    selected,
    invoices,
    purchases,
    sReturns,
    pReturns,
    jobs,
    inventory,
    movements,
    customers,
    suppliers,
    employees,
    expenses,
    payments,
    custDue,
    supDue,
    startDate,
    endDate,
    customerFilter,
    vehicleTypeFilter,
    categoryFilter,
    paymentStatusFilter,
    searchFilter,
  ]);

  const meta = REPORT_LIST.find((r) => r.key === selected)!;
  const dateSuffix = selected === 'pnl_summary' || selected === 'yearly_sales' ? fy.label.replace(/\s+/g, '') : startDate === endDate ? startDate : `${startDate}-to-${endDate}`;

  const buildReportDoc = (): PrintDocData => ({
    kind: 'table',
    title: meta.label,
    subtitle: `${formatDateDDMMYYYY(startDate)} થી ${formatDateDDMMYYYY(endDate)}${searchFilter ? ` • શોધ: ${searchFilter}` : ''}`,
    fileSlug: `${meta.slug}-${dateSuffix}`,
    headers: reportData.headers,
    rows: reportData.rows,
    footerRow: reportData.footerRow,
    rightAlignCols: reportData.rightAlignCols,
    preferLandscape: reportData.headers.length >= 7,
  });

  const toObjects = () => {
    const out = reportData.rows.map((row) => {
      const obj: Record<string, string> = {};
      reportData.headers.forEach((h, i) => { obj[h] = row[i] ?? ''; });
      return obj;
    });
    if (reportData.footerRow) {
      const foot: Record<string, string> = {};
      reportData.headers.forEach((h, i) => { foot[h] = reportData.footerRow?.[i] ?? ''; });
      out.push(foot);
    }
    return out;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><BarChart3 size={22} color="var(--accent)" /> વ્યવસાય રિપોર્ટ</h1>
          <p className="page-subtitle">32 રિપોર્ટ્સ • ભારતીય નાણાકીય વર્ષ (એપ્રિલ–માર્ચ) • સીધો PDF, Excel, CSV, પ્રિન્ટ અને શેર</p>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              exportToExcel(toObjects(), `Tulsi-Auto-${meta.slug}-${dateSuffix}`, meta.label);
              notify('Excel ફાઇલ ડાઉનલોડ થઈ.', 'success');
            }}
          >
            <FileSpreadsheet size={15} /> Excel
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              exportToCSV(toObjects(), `Tulsi-Auto-${meta.slug}-${dateSuffix}`);
              notify('CSV ફાઇલ ડાઉનલોડ થઈ.', 'success');
            }}
          >
            <Download size={15} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-success btn-sm"
            disabled={exporting}
            onClick={() => downloadPdf(buildReportDoc())}
          >
            {exporting ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            {exporting ? 'PDF તૈયાર...' : '📥 PDF ડાઉનલોડ'}
          </button>
          <button
            type="button"
            className="btn btn-info-ghost btn-sm"
            disabled={exporting}
            onClick={() => sharePdf(buildReportDoc())}
          >
            <Share2 size={15} /> શેર કરો
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setPrintDoc(buildReportDoc())}
          >
            <Printer size={15} /> 🖨️ પ્રિન્ટ
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="form-grid-3">
          <div className="field">
            <label>રિપોર્ટ પસંદ કરો</label>
            <select className="select" value={selected} onChange={(e) => handleSelectReport(e.target.value as ReportKey)}>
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
          <div className="field">
            <label>ગ્રાહક ફિલ્ટર</label>
            <select className="select" value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}>
              <option value="">બધા ગ્રાહકો</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>વાહન પ્રકાર</label>
            <select className="select" value={vehicleTypeFilter} onChange={(e) => setVehicleTypeFilter(e.target.value)}>
              <option value="">બધા વાહન</option>
              {VEHICLE_TYPES.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
            </select>
          </div>
          <div className="field">
            <label>કેટેગરી / ચુકવણી સ્થિતિ</label>
            <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
              <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">બધી કેટેગરી</option>
                <option value="bike_part">બાઈક</option>
                <option value="rickshaw_part">રિક્ષા</option>
                <option value="oil_lubricant">ઓઈલ</option>
                <option value="bearing">બેરિંગ</option>
              </select>
              <select className="select" value={paymentStatusFilter} onChange={(e) => setPaymentStatusFilter(e.target.value)}>
                <option value="">બધી સ્થિતિ</option>
                <option value="paid">ચૂકતે</option>
                <option value="partial">આંશિક</option>
                <option value="unpaid">બાકી</option>
              </select>
            </div>
          </div>
        </div>
        <div className="flex-between" style={{ marginTop: 10 }}>
          <div className="flex-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const t = getTodayISO(); setStartDate(t); setEndDate(t); }}>આજે</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const m = getCurrentMonthRange(); setStartDate(m.start); setEndDate(m.end); }}>ચાલુ મહિનો</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const f = getFinancialYearRange(); setStartDate(f.start); setEndDate(f.end); }}>{fy.label}</button>
          </div>
          <input
            className="input"
            style={{ maxWidth: 260, minHeight: 34 }}
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="રિપોર્ટમાં શોધો..."
          />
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
                    <td key={cIdx} className={reportData.rightAlignCols?.includes(cIdx) ? 'text-right num' : ''}>
                      {privacyMode && cell.includes('₹') ? '₹ ••••' : cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {reportData.footerRow && (
            <tfoot>
              <tr style={{ background: 'var(--bg-surface)', fontWeight: 800 }}>
                {reportData.footerRow.map((cell, cIdx) => (
                  <td key={cIdx} className={reportData.rightAlignCols?.includes(cIdx) ? 'text-right num' : ''}>
                    {privacyMode && cell.includes('₹') ? '₹ ••••' : cell}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
