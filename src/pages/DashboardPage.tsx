import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  Wrench,
  Droplets,
  Package,
  Users,
  Car,
  AlertTriangle,
  Wallet,
  ShoppingBag,
  ShoppingCart,
  ReceiptIndianRupee,
  Plus,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { getDB } from '../db/database';
import { computeCustomerOutstandingMap, computePnL, computeSupplierPayableMap } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import type { Customer, ExpenseRecord, InventoryItem, Invoice, JobCard, PaymentRecord, Purchase, SalesReturn, Vehicle } from '../types/erp';
import { formatCurrencyStrict, getTodayISO } from '../utils/format';

const CHART_COLORS = ['#F97316', '#60A5FA', '#10B981', '#F59E0B', '#EF4444', '#CBD5E1'];

export const DashboardPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, setActivePage } = useApp();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [returns, setReturns] = useState<SalesReturn[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [custDue, setCustDue] = useState<Record<string, number>>({});
  const [supDue, setSupDue] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const db = await getDB();
    const [c, v, j, inv, ret, pur, exp, pay, items, cd, sd] = await Promise.all([
      db.getAll('customers'),
      db.getAll('vehicles'),
      db.getAll('jobCards'),
      db.getAll('invoices'),
      db.getAll('salesReturns'),
      db.getAll('purchases'),
      db.getAll('expenses'),
      db.getAll('payments'),
      db.getAll('inventory'),
      computeCustomerOutstandingMap(),
      computeSupplierPayableMap(),
    ]);
    setCustomers(c);
    setVehicles(v);
    setJobs(j);
    setInvoices(inv);
    setReturns(ret);
    setPurchases(pur);
    setExpenses(exp);
    setPayments(pay);
    setInventory(items);
    setCustDue(cd);
    setSupDue(sd);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const today = getTodayISO();

  const metrics = useMemo(() => {
    const todayInvs = invoices.filter((i) => i.date === today && i.status !== 'cancelled');
    const todayIncome = todayInvs.reduce((s, i) => s + i.grandTotalPaise, 0);
    const todayParts = todayInvs.reduce((s, i) => s + i.sparePartsTotalPaise + i.bearingTotalPaise, 0);
    const todayLabour = todayInvs.reduce((s, i) => s + i.labourTotalPaise, 0);
    const todayOil = todayInvs.reduce((s, i) => s + i.oilTotalPaise, 0);

    const todayNewVehicles = jobs.filter((j) => j.arrivalDate === today).length;
    const inProgress = jobs.filter((j) =>
      ['વાહન આવેલ છે', 'તપાસ ચાલુ', 'અંદાજ આપેલ', 'ગ્રાહકની મંજૂરી બાકી', 'રિપેરિંગ ચાલુ', 'પાર્ટ્સની રાહમાં', 'ટેસ્ટિંગ ચાલુ'].includes(j.status)
    ).length;
    const ready = jobs.filter((j) => j.status === 'ડિલિવરી માટે તૈયાર' || j.status === 'રિપેરિંગ પૂર્ણ').length;
    const deliveryPending = jobs.filter((j) => j.status !== 'ડિલિવરી પૂર્ણ' && j.status !== 'રદ થયેલ').length;

    const configured = inventory.filter((i) => i.isStockConfigured);
    const totalStockVal = configured.reduce((s, i) => s + Math.round(i.currentQty * (i.avgCostPaise ?? i.purchaseRatePaise ?? 0)), 0);
    const lowStock = configured.filter((i) => i.minStock !== null && i.currentQty > 0 && i.currentQty <= i.minStock);
    const outOfStock = configured.filter((i) => i.currentQty <= 0);

    const totalReceivables = Object.values(custDue).reduce((s, v) => s + (v > 0 ? v : 0), 0);
    const totalPayables = Object.values(supDue).reduce((s, v) => s + (v > 0 ? v : 0), 0);

    const totalPurchase = purchases.filter((p) => p.status !== 'draft').reduce((s, p) => s + p.totalPaise, 0);
    const totalSales = invoices.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.grandTotalPaise, 0);
    const pnl = computePnL(invoices, returns, expenses, payments);

    return {
      todayIncome,
      todayParts,
      todayLabour,
      todayOil,
      todayNewVehicles,
      inProgress,
      ready,
      deliveryPending,
      totalCustomers: customers.length,
      totalStockItems: inventory.length,
      configuredCount: configured.length,
      totalStockVal,
      lowStock,
      outOfStock,
      totalReceivables,
      totalPayables,
      totalPurchase,
      totalSales,
      totalExpenses: pnl.operatingExpensesPaise,
      netProfit: pnl.netOperatingProfitPaise,
    };
  }, [invoices, jobs, inventory, customers, custDue, supDue, purchases, returns, expenses, payments, today]);

  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; વેચાણ: number; મજૂરી: number }> = {};
    invoices.filter((i) => i.status !== 'cancelled').forEach((inv) => {
      const m = inv.date.slice(0, 7);
      if (!map[m]) map[m] = { month: m, વેચાણ: 0, મજૂરી: 0 };
      map[m].વેચાણ += Math.round((inv.sparePartsTotalPaise + inv.oilTotalPaise + inv.bearingTotalPaise) / 100);
      map[m].મજૂરી += Math.round(inv.labourTotalPaise / 100);
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }, [invoices]);

  const vehicleTypeData = useMemo(() => {
    const map: Record<string, number> = {};
    vehicles.forEach((v) => { map[v.vehicleType] = (map[v.vehicleType] ?? 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [vehicles]);

  const fastMoving = useMemo(
    () => inventory.filter((i) => i.soldQty > 0).sort((a, b) => b.soldQty - a.soldQty).slice(0, 5),
    [inventory]
  );

  const pendingCustomers = useMemo(
    () => customers.filter((c) => (custDue[c.id] ?? 0) > 0).sort((a, b) => (custDue[b.id] ?? 0) - (custDue[a.id] ?? 0)).slice(0, 5),
    [customers, custDue]
  );

  const kpi = (label: string, val: string, icon: React.ReactNode, bg: string, color: string) => (
    <div className="kpi-card">
      <div className="kpi-label">
        <span>{label}</span>
        <div className="kpi-icon-box" style={{ background: bg, color }}>{icon}</div>
      </div>
      <div className="kpi-value">{val}</div>
    </div>
  );

  return (
    <div>
      {/* Hero Banner */}
      <div
        className="card"
        style={{
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
          background: 'linear-gradient(135deg, #1f2937 0%, #111827 100%)',
          color: '#f8fafc',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img
            src={settings.logoDataUrl || './logo.png'}
            alt="તુલસી ઓટો એન્ડ પાર્ટ"
            style={{ width: 58, height: 58, borderRadius: 14, objectFit: 'cover', border: '1px solid rgba(249,115,22,0.4)' }}
          />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
              {settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}
            </h1>
            <div style={{ fontSize: '0.84rem', color: '#f97316', fontWeight: 600 }}>
              રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સનો સંપૂર્ણ હિસાબ
            </div>
          </div>
        </div>
        <div className="flex-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setActivePage('job_cards')}>
            <Plus size={15} /> નવું જોબ કાર્ડ
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActivePage('counter_sales')}>
            <ShoppingCart size={15} /> POS વેચાણ
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActivePage('purchases')}>
            <ShoppingBag size={15} /> ખરીદી
          </button>
        </div>
      </div>

      {/* Today's Revenue KPIs */}
      <h3 style={{ margin: '8px 0 10px', fontSize: '0.96rem', color: 'var(--text-secondary)' }}>આજનો વ્યવસાય</h3>
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        {kpi('આજની કુલ આવક', formatCurrencyStrict(metrics.todayIncome, privacyMode), <TrendingUp size={16} />, 'var(--accent-soft)', 'var(--accent)')}
        {kpi('આજનું સ્પેરપાર્ટ્સ વેચાણ', formatCurrencyStrict(metrics.todayParts, privacyMode), <Package size={16} />, 'var(--info-soft)', 'var(--info)')}
        {kpi('આજની રિપેરિંગ મજૂરી', formatCurrencyStrict(metrics.todayLabour, privacyMode), <Wrench size={16} />, 'var(--success-soft)', 'var(--success)')}
        {kpi('આજનું ઓઈલ વેચાણ', formatCurrencyStrict(metrics.todayOil, privacyMode), <Droplets size={16} />, 'var(--warning-soft)', 'var(--warning)')}
      </div>

      {/* Workshop Status KPIs */}
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        {kpi('આજના નવા વાહનો', String(metrics.todayNewVehicles), <Car size={16} />, 'var(--info-soft)', 'var(--info)')}
        {kpi('રિપેરિંગ ચાલુ વાહનો', String(metrics.inProgress), <Clock size={16} />, 'var(--warning-soft)', 'var(--warning)')}
        {kpi('તૈયાર વાહનો', String(metrics.ready), <CheckCircle2 size={16} />, 'var(--success-soft)', 'var(--success)')}
        {kpi('ડિલિવરી બાકી વાહનો', String(metrics.deliveryPending), <Wrench size={16} />, 'var(--accent-soft)', 'var(--accent)')}
      </div>

      {/* Overall Business & Inventory KPIs */}
      <h3 style={{ margin: '8px 0 10px', fontSize: '0.96rem', color: 'var(--text-secondary)' }}>કુલ સ્થિતિ (વાસ્તવિક આંકડા)</h3>
      <div className="kpi-grid-dense" style={{ marginBottom: 16 }}>
        {kpi('કુલ ગ્રાહકો', String(metrics.totalCustomers), <Users size={15} />, 'var(--info-soft)', 'var(--info)')}
        {kpi('કુલ સ્ટોક વસ્તુઓ', String(metrics.totalStockItems), <Package size={15} />, 'var(--accent-soft)', 'var(--accent)')}
        {kpi('કુલ સ્ટોક કિંમત', formatCurrencyStrict(metrics.totalStockVal, privacyMode), <Package size={15} />, 'var(--success-soft)', 'var(--success)')}
        {kpi('ઓછો સ્ટોક', String(metrics.lowStock.length), <AlertTriangle size={15} />, 'var(--warning-soft)', 'var(--warning)')}
        {kpi('સ્ટોક ખાલી વસ્તુઓ', String(metrics.outOfStock.length), <AlertTriangle size={15} />, 'var(--danger-soft)', 'var(--danger)')}
        {kpi('ગ્રાહકો પાસેથી બાકી', formatCurrencyStrict(metrics.totalReceivables, privacyMode), <Wallet size={15} />, 'var(--danger-soft)', 'var(--danger)')}
        {kpi('સપ્લાયરોને બાકી', formatCurrencyStrict(metrics.totalPayables, privacyMode), <ShoppingBag size={15} />, 'var(--warning-soft)', 'var(--warning)')}
        {kpi('કુલ ખરીદી', formatCurrencyStrict(metrics.totalPurchase, privacyMode), <ShoppingBag size={15} />, 'var(--info-soft)', 'var(--info)')}
        {kpi('કુલ વેચાણ', formatCurrencyStrict(metrics.totalSales, privacyMode), <TrendingUp size={15} />, 'var(--success-soft)', 'var(--success)')}
        {kpi('કુલ ખર્ચ', formatCurrencyStrict(metrics.totalExpenses, privacyMode), <ReceiptIndianRupee size={15} />, 'var(--danger-soft)', 'var(--danger)')}
      </div>

      <div className="kpi-card" style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div>
          <div className="kpi-label">કુલ ચોખ્ખો નફો (Net Operating Profit — GST અલગ)</div>
          <div className={`kpi-value ${metrics.netProfit >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontSize: '1.75rem' }}>
            {formatCurrencyStrict(metrics.netProfit, privacyMode)}
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActivePage('accounting')}>
          સંપૂર્ણ હિસાબ જુઓ
        </button>
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h4 style={{ margin: '0 0 12px' }}>માસિક આવક (પાર્ટ્સ vs મજૂરી)</h4>
          {monthlyData.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              <div className="field-hint">હજી કોઈ બિલ બનેલ નથી. વાસ્તવિક બિલ બન્યા પછી ગ્રાફ દેખાશે.</div>
            </div>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(203,213,225,0.12)" />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #334155', borderRadius: 8, color: '#fff' }} />
                  <Bar dataKey="વેચાણ" fill="#F97316" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="મજૂરી" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h4 style={{ margin: '0 0 12px' }}>વાહન પ્રકાર પ્રમાણે વિગત</h4>
          {vehicleTypeData.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              <div className="field-hint">વાહનો નોંધ્યા પછી ચાર્ટ આપમેળે બનશે.</div>
            </div>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={vehicleTypeData} dataKey="value" nameKey="name" outerRadius={80} label>
                    {vehicleTypeData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #334155', borderRadius: 8, color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Actionable Lists */}
      <div className="grid-3">
        <div className="card">
          <h4 style={{ margin: '0 0 10px' }}>ઓછો સ્ટોક એલર્ટ</h4>
          {metrics.lowStock.length === 0 && metrics.outOfStock.length === 0 ? (
            <div className="field-hint">હાલ કોઈ ઓછા/ખાલી સ્ટોકનું એલર્ટ નથી. ({metrics.configuredCount} સેટ કરેલ વસ્તુઓ)</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[...metrics.outOfStock, ...metrics.lowStock].slice(0, 5).map((i) => (
                <div key={i.id} className="flex-between">
                  <span style={{ fontSize: '0.86rem' }}>{i.name}</span>
                  <span className={`badge ${i.currentQty <= 0 ? 'badge-red' : 'badge-amber'}`}>{i.currentQty} {i.unit}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h4 style={{ margin: '0 0 10px' }}>ઝડપથી વેચાતો સ્ટોક</h4>
          {fastMoving.length === 0 ? (
            <div className="field-hint">વેચાણ શરૂ થયા પછી અહીં દેખાશે.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {fastMoving.map((i) => (
                <div key={i.id} className="flex-between">
                  <span style={{ fontSize: '0.86rem' }}>{i.name}</span>
                  <span className="badge badge-green">{i.soldQty} {i.unit}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h4 style={{ margin: '0 0 10px' }}>બાકી ગ્રાહક ઉઘરાણી</h4>
          {pendingCustomers.length === 0 ? (
            <div className="field-hint">હાલ કોઈ બાકી ઉઘરાણી નથી.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {pendingCustomers.map((c) => (
                <div key={c.id} className="flex-between">
                  <span style={{ fontSize: '0.86rem' }}>{c.name}</span>
                  <strong className="text-danger">{formatCurrencyStrict(custDue[c.id], privacyMode)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
