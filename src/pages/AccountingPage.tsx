import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ArrowLeftRight, CheckCircle2, AlertTriangle, Printer, Download } from 'lucide-react';
import { getDB } from '../db/database';
import { computeAccountBalances, computeCustomerOutstandingMap, computePnL, computeSupplierPayableMap, recordPayment } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import type { ExpenseRecord, InventoryItem, Invoice, JournalEntry, LedgerAccount, PaymentRecord, SalesReturn } from '../types/erp';
import { formatCurrencyStrict, formatDateDDMMYYYY, getTodayISO, rupeesToPaiseZero } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

export const AccountingPage: React.FC = () => {
  const { privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [tab, setTab] = useState<'overview' | 'rojmela' | 'journal' | 'pnl'>('overview');
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [returns, setReturns] = useState<SalesReturn[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [receivables, setReceivables] = useState(0);
  const [payables, setPayables] = useState(0);
  const [rojmelaDate, setRojmelaDate] = useState(getTodayISO());
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAcc, setFromAcc] = useState('ACC-CASH');
  const [toAcc, setToAcc] = useState('ACC-BANK');
  const [tAmt, setTAmt] = useState('');
  const [tNote, setTNote] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const load = useCallback(async () => {
    const db = await getDB();
    const [acc, jrn, inv, ret, exp, pay, items, cd, sd] = await Promise.all([
      db.getAll('accounts'),
      db.getAll('journalEntries'),
      db.getAll('invoices'),
      db.getAll('salesReturns'),
      db.getAll('expenses'),
      db.getAll('payments'),
      db.getAll('inventory'),
      computeCustomerOutstandingMap(),
      computeSupplierPayableMap(),
    ]);
    setAccounts(acc.sort((a, b) => a.code.localeCompare(b.code)));
    setEntries(jrn.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setInvoices(inv);
    setReturns(ret);
    setExpenses(exp);
    setPayments(pay);
    setInventory(items);
    setReceivables(Object.values(cd).reduce((s, v) => s + (v > 0 ? v : 0), 0));
    setPayables(Object.values(sd).reduce((s, v) => s + (v > 0 ? v : 0), 0));
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const balances = useMemo(() => computeAccountBalances(accounts, entries), [accounts, entries]);
  const pnl = useMemo(() => computePnL(invoices, returns, expenses, payments), [invoices, returns, expenses, payments]);
  const closingStockVal = useMemo(
    () => inventory.filter((i) => i.isStockConfigured).reduce((s, i) => s + Math.round(i.currentQty * (i.avgCostPaise ?? i.purchaseRatePaise ?? 0)), 0),
    [inventory]
  );

  const totalDebits = useMemo(() => entries.reduce((s, e) => s + e.totalDebitPaise, 0), [entries]);
  const totalCredits = useMemo(() => entries.reduce((s, e) => s + e.totalCreditPaise, 0), [entries]);
  const isBalanced = totalDebits === totalCredits;

  const handleTransfer = async () => {
    const amt = rupeesToPaiseZero(tAmt);
    if (amt <= 0 || fromAcc === toAcc) { notify('માન્ય ખાતું અને રકમ પસંદ કરો.', 'error'); return; }
    await recordPayment({
      date: getTodayISO(),
      direction: 'out',
      category: 'account_transfer',
      partyType: 'shop',
      partyId: null,
      partyName: 'ખાતા ટ્રાન્સફર',
      invoiceId: null,
      purchaseId: null,
      jobCardId: null,
      amountPaise: amt,
      paymentMode: fromAcc === 'ACC-CASH' ? 'રોકડ' : fromAcc === 'ACC-UPI' ? 'UPI' : 'બેંક ટ્રાન્સફર',
      accountId: fromAcc,
      toAccountId: toAcc,
      referenceNumber: '',
      notes: tNote.trim() || 'ખાતા વચ્ચે ટ્રાન્સફર',
    });
    notify('ખાતા ટ્રાન્સફર નોંધાયું (આવક કે ખર્ચમાં ગણાતું નથી).', 'success');
    setTransferOpen(false);
    setTAmt('');
    setTNote('');
    bumpDataVersion();
  };

  const rojmelaRows = payments.filter((p) => p.date === rojmelaDate);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><BookOpen size={22} color="var(--accent)" /> સંપૂર્ણ હિસાબ કિતાબ</h1>
          <p className="page-subtitle">ડબલ-એન્ટ્રી લેજર • રોજમેળ • નફા-નુકસાન પત્રક</p>
        </div>
        <div className="flex-row">
          <span className={`badge ${isBalanced ? 'badge-green' : 'badge-red'}`}>
            {isBalanced ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {isBalanced ? 'ડબલ-એન્ટ્રી સંતુલિત' : 'મેળ ખાતી નથી'}
          </span>
          <button type="button" className="btn btn-primary" onClick={() => setTransferOpen(true)}>
            <ArrowLeftRight size={16} /> ખાતા ટ્રાન્સફર
          </button>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>ખાતાવહી</button>
        <button type="button" className={`tab-btn ${tab === 'rojmela' ? 'active' : ''}`} onClick={() => setTab('rojmela')}>રોજમેળ</button>
        <button type="button" className={`tab-btn ${tab === 'pnl' ? 'active' : ''}`} onClick={() => setTab('pnl')}>નફા-નુકસાન</button>
        <button type="button" className={`tab-btn ${tab === 'journal' ? 'active' : ''}`} onClick={() => setTab('journal')}>જનરલ લેજર ({entries.length})</button>
      </div>

      {tab === 'overview' && (
        <div className="grid-3">
          {accounts.map((acc) => (
            <div key={acc.id} className="kpi-card">
              <div className="kpi-label">
                <span>{acc.nameGu}</span>
                <span className="badge badge-muted">{acc.code}</span>
              </div>
              <div className="kpi-value">{formatCurrencyStrict(balances[acc.id] ?? 0, privacyMode)}</div>
              <div className="field-hint">{acc.nameEn}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'rojmela' && (
        <div>
          <div className="toolbar">
            <label style={{ fontWeight: 600 }}>તારીખ:</label>
            <input className="input" style={{ maxWidth: 180 }} type="date" value={rojmelaDate} onChange={(e) => setRojmelaDate(e.target.value)} />
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>રસીદ</th><th>પાર્ટી</th><th>પદ્ધતિ</th><th>નોંધ</th><th className="text-right">આવક</th><th className="text-right">જાવક</th></tr></thead>
              <tbody>
                {rojmelaRows.length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-muted">આ તારીખે કોઈ રોજમેળ વ્યવહાર નથી.</td></tr>
                ) : (
                  rojmelaRows.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.id}</strong></td>
                      <td>{p.partyName}</td>
                      <td>{p.paymentMode}</td>
                      <td>{p.notes}</td>
                      <td className="text-right num text-success">{p.direction === 'in' ? formatCurrencyStrict(p.amountPaise, privacyMode) : '—'}</td>
                      <td className="text-right num text-danger">{p.direction === 'out' ? formatCurrencyStrict(p.amountPaise, privacyMode) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>નફા-નુકસાન પત્રક (GST અને ટ્રાન્સફરથી અલગ)</h3>
            <div className="flex-row">
              <button
                type="button"
                className="btn btn-success btn-sm"
                disabled={exporting}
                onClick={() =>
                  downloadPdf({
                    kind: 'table',
                    title: 'નફા-નુકસાન પત્રક',
                    subtitle: `તારીખ: ${formatDateDDMMYYYY(getTodayISO())}`,
                    fileSlug: `Profit-Loss-${getTodayISO()}`,
                    headers: ['વિગત', 'રકમ'],
                    rightAlignCols: [1],
                    rows: [
                      ['કુલ વેચાણ (Gross Sales)', formatCurrencyStrict(pnl.grossSalesPaise)],
                      ['વેચાણ રિટર્ન (Sales Returns)', formatCurrencyStrict(pnl.salesReturnsPaise)],
                      ['ચોખ્ખું વેચાણ (Net Sales)', formatCurrencyStrict(pnl.netSalesPaise)],
                      ['રિપેરિંગ મજૂરી આવક', formatCurrencyStrict(pnl.labourRevenuePaise)],
                      ['વેચેલા માલની પડતર (COGS)', formatCurrencyStrict(pnl.cogsPaise)],
                      ['કુલ નફો (Gross Profit)', formatCurrencyStrict(pnl.grossProfitPaise)],
                      ['દુકાન અને પગાર ખર્ચ', formatCurrencyStrict(pnl.operatingExpensesPaise)],
                      ['ચોખ્ખો નફો (Net Operating Profit)', formatCurrencyStrict(pnl.netOperatingProfitPaise)],
                      ['GST અલગ રાખેલ', formatCurrencyStrict(pnl.gstCollectedPaise)],
                      ['મળેલ રોકડ/બેંક આવક', formatCurrencyStrict(pnl.actualCashReceivedPaise)],
                      ['ગ્રાહક બાકી લેણા', formatCurrencyStrict(receivables)],
                      ['સપ્લાયર બાકી દેવા', formatCurrencyStrict(payables)],
                      ['ક્લોઝિંગ સ્ટોક કિંમત', formatCurrencyStrict(closingStockVal)],
                    ],
                  })
                }
              >
                <Download size={15} /> 📥 PDF ડાઉનલોડ
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setPrintDoc({
                    kind: 'table',
                    title: 'નફા-નુકસાન પત્રક',
                    subtitle: `તારીખ: ${formatDateDDMMYYYY(getTodayISO())}`,
                    fileSlug: `Profit-Loss-${getTodayISO()}`,
                    headers: ['વિગત', 'રકમ'],
                    rightAlignCols: [1],
                    rows: [
                      ['કુલ વેચાણ (Gross Sales)', formatCurrencyStrict(pnl.grossSalesPaise)],
                      ['વેચાણ રિટર્ન (Sales Returns)', formatCurrencyStrict(pnl.salesReturnsPaise)],
                      ['ચોખ્ખું વેચાણ (Net Sales)', formatCurrencyStrict(pnl.netSalesPaise)],
                      ['રિપેરિંગ મજૂરી આવક', formatCurrencyStrict(pnl.labourRevenuePaise)],
                      ['વેચેલા માલની પડતર (COGS)', formatCurrencyStrict(pnl.cogsPaise)],
                      ['કુલ નફો (Gross Profit)', formatCurrencyStrict(pnl.grossProfitPaise)],
                      ['દુકાન અને પગાર ખર્ચ', formatCurrencyStrict(pnl.operatingExpensesPaise)],
                      ['ચોખ્ખો નફો (Net Operating Profit)', formatCurrencyStrict(pnl.netOperatingProfitPaise)],
                      ['GST અલગ રાખેલ', formatCurrencyStrict(pnl.gstCollectedPaise)],
                      ['મળેલ રોકડ/બેંક આવક', formatCurrencyStrict(pnl.actualCashReceivedPaise)],
                      ['ગ્રાહક બાકી લેણા', formatCurrencyStrict(receivables)],
                      ['સપ્લાયર બાકી દેવા', formatCurrencyStrict(payables)],
                      ['ક્લોઝિંગ સ્ટોક કિંમત', formatCurrencyStrict(closingStockVal)],
                    ],
                  })
                }
              >
                <Printer size={15} /> 🖨️ પ્રિન્ટ
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                <tr><td>કુલ વેચાણ (Gross Sales — GST વગર)</td><td className="text-right num">{formatCurrencyStrict(pnl.grossSalesPaise, privacyMode)}</td></tr>
                <tr><td>વેચાણ રિટર્ન (Sales Returns)</td><td className="text-right num text-danger">-{formatCurrencyStrict(pnl.salesReturnsPaise, privacyMode)}</td></tr>
                <tr><td><strong>ચોખ્ખું વેચાણ (Net Sales)</strong></td><td className="text-right num"><strong>{formatCurrencyStrict(pnl.netSalesPaise, privacyMode)}</strong></td></tr>
                <tr><td>રિપેરિંગ મજૂરી આવક (Labour Revenue)</td><td className="text-right num">{formatCurrencyStrict(pnl.labourRevenuePaise, privacyMode)}</td></tr>
                <tr><td>વેચેલા માલની પડતર (COGS — Weighted Avg.)</td><td className="text-right num text-warning">-{formatCurrencyStrict(pnl.cogsPaise, privacyMode)}</td></tr>
                <tr style={{ background: 'var(--bg-surface)' }}><td><strong>કુલ નફો (Gross Profit)</strong></td><td className="text-right num text-info"><strong>{formatCurrencyStrict(pnl.grossProfitPaise, privacyMode)}</strong></td></tr>
                <tr><td>દુકાન અને પગાર ખર્ચ (Operating Expenses)</td><td className="text-right num text-danger">-{formatCurrencyStrict(pnl.operatingExpensesPaise, privacyMode)}</td></tr>
                <tr style={{ background: 'var(--bg-surface)' }}><td><strong>ચોખ્ખો નફો (Net Operating Profit)</strong></td><td className={`text-right num ${pnl.netOperatingProfitPaise >= 0 ? 'text-success' : 'text-danger'}`}><strong>{formatCurrencyStrict(pnl.netOperatingProfitPaise, privacyMode)}</strong></td></tr>
                <tr><td>એકત્રિત GST (આવકથી અલગ)</td><td className="text-right num">{formatCurrencyStrict(pnl.gstCollectedPaise, privacyMode)}</td></tr>
                <tr><td>ખરેખર મળેલ રોકડ / UPI / બેંક આવક</td><td className="text-right num text-success">{formatCurrencyStrict(pnl.actualCashReceivedPaise, privacyMode)}</td></tr>
                <tr><td>ગ્રાહકો પાસેથી બાકી લેણા</td><td className="text-right num text-danger">{formatCurrencyStrict(receivables, privacyMode)}</td></tr>
                <tr><td>સપ્લાયરોને ચૂકવવાની બાકી</td><td className="text-right num text-warning">{formatCurrencyStrict(payables, privacyMode)}</td></tr>
                <tr><td>ક્લોઝિંગ સ્ટોક કિંમત</td><td className="text-right num">{formatCurrencyStrict(closingStockVal, privacyMode)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'journal' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>JRN</th><th>તારીખ</th><th>વિગત</th><th>ખાતું</th><th className="text-right">ઉધાર</th><th className="text-right">જમા</th></tr></thead>
            <tbody>
              {entries.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted">કોઈ જનરલ એન્ટ્રી નથી.</td></tr>
              ) : (
                entries.slice(0, 120).flatMap((e) =>
                  e.lines.map((l, idx) => (
                    <tr key={`${e.id}-${idx}`}>
                      <td>{idx === 0 ? <strong>{e.id}</strong> : ''}</td>
                      <td>{idx === 0 ? formatDateDDMMYYYY(e.date) : ''}</td>
                      <td>{idx === 0 ? e.description : ''}</td>
                      <td>{l.accountName}</td>
                      <td className="text-right num">{l.debitPaise ? formatCurrencyStrict(l.debitPaise, privacyMode) : '—'}</td>
                      <td className="text-right num">{l.creditPaise ? formatCurrencyStrict(l.creditPaise, privacyMode) : '—'}</td>
                    </tr>
                  ))
                )
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="ખાતા વચ્ચે રકમ ટ્રાન્સફર"
        size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setTransferOpen(false)}>રદ કરો</button><button type="button" className="btn btn-primary" onClick={handleTransfer}>ટ્રાન્સફર કરો</button></>}
      >
        <div className="field" style={{ marginBottom: 10 }}>
          <label>કયા ખાતામાંથી</label>
          <select className="select" value={fromAcc} onChange={(e) => setFromAcc(e.target.value)}>
            <option value="ACC-CASH">રોકડ ખાતું</option>
            <option value="ACC-BANK">બેંક ખાતું</option>
            <option value="ACC-UPI">UPI ખાતું</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 10 }}>
          <label>કયા ખાતામાં</label>
          <select className="select" value={toAcc} onChange={(e) => setToAcc(e.target.value)}>
            <option value="ACC-BANK">બેંક ખાતું</option>
            <option value="ACC-CASH">રોકડ ખાતું</option>
            <option value="ACC-UPI">UPI ખાતું</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 10 }}>
          <label>રકમ (₹)</label>
          <input className="input" type="number" min="0.01" step="0.01" value={tAmt} onChange={(e) => setTAmt(e.target.value)} />
        </div>
        <div className="field"><label>નોંધ</label><input className="input" value={tNote} onChange={(e) => setTNote(e.target.value)} /></div>
      </Modal>

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
