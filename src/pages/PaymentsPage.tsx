import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, Plus, Printer, MessageCircle, Search, Download } from 'lucide-react';
import { getDB } from '../db/database';
import { computeCustomerOutstandingMap, computeSupplierPayableMap, paymentModeToAccountId, recordPayment } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { PAYMENT_MODES } from '../data/catalogs';
import type { Customer, Invoice, JobCard, PaymentCategory, PaymentMode, PaymentRecord, Purchase, Supplier } from '../types/erp';
import { buildPaymentReminderMessage, buildWhatsAppUrl, formatCurrencyStrict, formatDateDDMMYYYY, getTodayISO, rupeesToPaiseZero } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

export const PaymentsPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [custDueMap, setCustDueMap] = useState<Record<string, number>>({});
  const [supDueMap, setSupDueMap] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const [category, setCategory] = useState<PaymentCategory>('customer_old_due');
  const [partyId, setPartyId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [purchaseId, setPurchaseId] = useState('');
  const [jobCardId, setJobCardId] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('રોકડ');
  const [date, setDate] = useState(getTodayISO());
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    const db = await getDB();
    const [p, c, s, inv, pur, j, cd, sd] = await Promise.all([
      db.getAll('payments'),
      db.getAll('customers'),
      db.getAll('suppliers'),
      db.getAll('invoices'),
      db.getAll('purchases'),
      db.getAll('jobCards'),
      computeCustomerOutstandingMap(),
      computeSupplierPayableMap(),
    ]);
    setPayments(p.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCustomers(c);
    setSuppliers(s);
    setInvoices(inv);
    setPurchases(pur);
    setJobs(j);
    setCustDueMap(cd);
    setSupDueMap(sd);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const isCustomerCat = ['customer_invoice', 'customer_advance', 'customer_old_due', 'customer_refund'].includes(category);
  const isSupplierCat = ['supplier_purchase', 'supplier_refund'].includes(category);
  const direction = ['customer_refund', 'supplier_purchase'].includes(category) ? 'out' : 'in';

  const handleSave = async () => {
    const amt = rupeesToPaiseZero(amount);
    if (amt <= 0) { notify('માન્ય રકમ દાખલ કરો.', 'error'); return; }
    if ((isCustomerCat || isSupplierCat) && !partyId) { notify('પાર્ટી પસંદ કરો.', 'error'); return; }
    const partyName = isCustomerCat
      ? customers.find((c) => c.id === partyId)?.name || ''
      : isSupplierCat
      ? suppliers.find((s) => s.id === partyId)?.name || ''
      : 'દુકાન';
    try {
      const rec = await recordPayment({
        date,
        direction,
        category,
        partyType: isCustomerCat ? 'customer' : isSupplierCat ? 'supplier' : 'shop',
        partyId: partyId || null,
        partyName,
        invoiceId: invoiceId || null,
        purchaseId: purchaseId || null,
        jobCardId: jobCardId || null,
        amountPaise: amt,
        paymentMode: mode === 'ઉધાર' ? 'રોકડ' : mode,
        accountId: paymentModeToAccountId(mode === 'ઉધાર' ? 'રોકડ' : mode),
        referenceNumber: refNo.trim(),
        notes: notes.trim(),
      });
      notify(`રસીદ / ચુકવણી ${rec.id} નોંધાઈ ગઈ.`, 'success');
      setModalOpen(false);
      setAmount('');
      setRefNo('');
      setNotes('');
      setPrintDoc({ kind: 'receipt', data: rec });
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const totalReceivable = Object.values(custDueMap).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  const totalPayable = Object.values(supDueMap).reduce((s, v) => s + (v > 0 ? v : 0), 0);

  const filtered = payments.filter((p) =>
    `${p.id} ${p.partyName} ${p.paymentMode} ${p.referenceNumber} ${p.notes}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Wallet size={22} color="var(--accent)" /> ચુકવણી અને ખાતાવહી</h1>
          <p className="page-subtitle">ગ્રાહક ઉઘરાણી, સપ્લાયર ચુકવણી, એડવાન્સ અને રિફંડ</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> નવી ચુકવણી / રસીદ
        </button>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <div className="kpi-card">
          <div className="kpi-label">ગ્રાહકો પાસેથી બાકી લેણા</div>
          <div className="kpi-value text-danger">{formatCurrencyStrict(totalReceivable, privacyMode)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">સપ્લાયરોને ચૂકવવાની બાકી</div>
          <div className="kpi-value text-warning">{formatCurrencyStrict(totalPayable, privacyMode)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">કુલ રસીદો (આવક)</div>
          <div className="kpi-value text-success">
            {formatCurrencyStrict(payments.filter((p) => p.direction === 'in' && p.category !== 'account_transfer').reduce((s, p) => s + p.amountPaise, 0), privacyMode)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">કુલ ચુકવણી (જાવક)</div>
          <div className="kpi-value">
            {formatCurrencyStrict(payments.filter((p) => p.direction === 'out' && p.category !== 'account_transfer').reduce((s, p) => s + p.amountPaise, 0), privacyMode)}
          </div>
        </div>
      </div>

      {/* Pending Customer Reminders */}
      {customers.some((c) => (custDueMap[c.id] ?? 0) > 0) && (
        <div className="card" style={{ marginBottom: 14 }}>
          <h4 style={{ margin: '0 0 10px' }}>બાકી ઉઘરાણી WhatsApp યાદ</h4>
          <div className="flex-row">
            {customers
              .filter((c) => (custDueMap[c.id] ?? 0) > 0)
              .slice(0, 8)
              .map((c) => (
                <a
                  key={c.id}
                  href={buildWhatsAppUrl(c.whatsapp || c.mobile, buildPaymentReminderMessage(settings.shopNameGu, c.name, custDueMap[c.id]))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-success-ghost btn-sm"
                >
                  <MessageCircle size={14} /> {c.name}: {formatCurrencyStrict(custDueMap[c.id], privacyMode)}
                </a>
              ))}
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="રસીદ નં., પાર્ટી, પદ્ધતિ અથવા સંદર્ભ..." />
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr><th>રસીદ નં.</th><th>તારીખ</th><th>પાર્ટી</th><th>પ્રકાર</th><th>પદ્ધતિ</th><th className="text-right">રકમ</th><th /></tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-muted">કોઈ ચુકવણી નોંધ નથી.</td></tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.id}</strong></td>
                  <td>{formatDateDDMMYYYY(p.date)}</td>
                  <td>{p.partyName}</td>
                  <td><span className={`badge ${p.direction === 'in' ? 'badge-green' : 'badge-amber'}`}>{p.direction === 'in' ? 'આવક' : 'જાવક'}</span></td>
                  <td>{p.paymentMode}</td>
                  <td className={`text-right num ${p.direction === 'in' ? 'text-success' : 'text-danger'}`} style={{ fontWeight: 700 }}>
                    {p.direction === 'in' ? '+' : '-'}{formatCurrencyStrict(p.amountPaise, privacyMode)}
                  </td>
                  <td className="text-right">
                    <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-icon" disabled={exporting} onClick={() => downloadPdf({ kind: 'receipt', data: p })} title="📥 PDF ડાઉનલોડ"><Download size={15} color="var(--success)" /></button>
                      <button type="button" className="btn-icon" onClick={() => setPrintDoc({ kind: 'receipt', data: p })} title="પ્રિવ્યૂ / પ્રિન્ટ"><Printer size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="નવી ચુકવણી / રસીદ નોંધો"
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field span-full">
            <label>વ્યવહાર પ્રકાર</label>
            <select className="select" value={category} onChange={(e) => { setCategory(e.target.value as PaymentCategory); setPartyId(''); setInvoiceId(''); setPurchaseId(''); setJobCardId(''); }}>
              <option value="customer_old_due">ગ્રાહક જૂની બાકી વસૂલાત (આવક)</option>
              <option value="customer_invoice">ગ્રાહક બિલ ચુકવણી (આવક)</option>
              <option value="customer_advance">ગ્રાહક એડવાન્સ (જોબ કાર્ડ માટે)</option>
              <option value="supplier_purchase">સપ્લાયરને ચુકવણી (જાવક)</option>
              <option value="customer_refund">ગ્રાહક રિફંડ (જાવક)</option>
              <option value="supplier_refund">સપ્લાયર રિફંડ (આવક)</option>
              <option value="other_income">અન્ય આવક</option>
            </select>
          </div>
          <div className="field">
            <label>તારીખ</label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label>ચુકવણી પદ્ધતિ</label>
            <select className="select" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.filter((m) => m !== 'ઉધાર').map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          {isCustomerCat && (
            <div className="field span-full">
              <label>ગ્રાહક</label>
              <select className="select" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                <option value="">પસંદ કરો...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} (બાકી: {formatCurrencyStrict(custDueMap[c.id] ?? 0)})</option>)}
              </select>
            </div>
          )}
          {category === 'customer_invoice' && partyId && (
            <div className="field span-full">
              <label>બિલ (વૈકલ્પિક)</label>
              <select className="select" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
                <option value="">પસંદ કરો</option>
                {invoices.filter((i) => i.customerId === partyId && i.duePaise > 0).map((i) => (
                  <option key={i.id} value={i.id}>{i.id} — બાકી: {formatCurrencyStrict(i.duePaise)}</option>
                ))}
              </select>
            </div>
          )}
          {category === 'customer_advance' && partyId && (
            <div className="field span-full">
              <label>જોબ કાર્ડ</label>
              <select className="select" value={jobCardId} onChange={(e) => setJobCardId(e.target.value)}>
                <option value="">પસંદ કરો</option>
                {jobs.filter((j) => j.customerId === partyId && !j.invoiceId).map((j) => (
                  <option key={j.id} value={j.id}>{j.id} — {j.vehicleNumber}</option>
                ))}
              </select>
            </div>
          )}
          {isSupplierCat && (
            <div className="field span-full">
              <label>સપ્લાયર</label>
              <select className="select" value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                <option value="">પસંદ કરો...</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} (બાકી: {formatCurrencyStrict(supDueMap[s.id] ?? 0)})</option>)}
              </select>
            </div>
          )}
          {category === 'supplier_purchase' && partyId && (
            <div className="field span-full">
              <label>ખરીદી બિલ (વૈકલ્પિક)</label>
              <select className="select" value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)}>
                <option value="">પસંદ કરો</option>
                {purchases.filter((p) => p.supplierId === partyId && p.duePaise > 0).map((p) => (
                  <option key={p.id} value={p.id}>{p.id} — બાકી: {formatCurrencyStrict(p.duePaise)}</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label>રકમ (₹) <span className="req">*</span></label>
            <input className="input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label>સંદર્ભ નં. (UTR / ચેક નં.)</label>
            <input className="input" value={refNo} onChange={(e) => setRefNo(e.target.value)} />
          </div>
          <div className="field span-full">
            <label>નોંધ</label>
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      </Modal>

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
