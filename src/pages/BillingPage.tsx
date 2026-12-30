import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Search, Printer, RotateCcw, Trash2, Download } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { createSalesReturn, finalizeInvoice } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { PAYMENT_MODES } from '../data/catalogs';
import type { Customer, Invoice, InvoiceLine, LabourService, PaymentMode, SalesReturn } from '../types/erp';
import {
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  genLocalId,
  getTodayISO,
  paiseToInputString,
  rupeesToPaiseZero,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

export const BillingPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, bumpDataVersion, notify, pendingInvoiceId, setPendingInvoiceId } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<LabourService[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  // Direct / Labour-only Invoice Modal
  const [directOpen, setDirectOpen] = useState(false);
  const [dCustomerId, setDCustomerId] = useState('');
  const [dLines, setDLines] = useState<InvoiceLine[]>([]);
  const [dServiceId, setDServiceId] = useState('');
  const [dRate, setDRate] = useState('');
  const [dMode, setDMode] = useState<PaymentMode>('રોકડ');
  const [dPaid, setDPaid] = useState('');

  // Return modal
  const [retInv, setRetInv] = useState<Invoice | null>(null);
  const [retItemId, setRetItemId] = useState('');
  const [retQty, setRetQty] = useState('1');
  const [retCond, setRetCond] = useState<'saleable' | 'damaged' | 'used'>('saleable');
  const [retMode, setRetMode] = useState<PaymentMode>('રોકડ');
  const [retReason, setRetReason] = useState('');

  const load = useCallback(async () => {
    const db = await getDB();
    const [inv, c, s] = await Promise.all([
      db.getAll('invoices'),
      db.getAll('customers'),
      db.getAll('labourServices'),
    ]);
    setInvoices(inv.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCustomers(c);
    setServices(s);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  useEffect(() => {
    if (pendingInvoiceId && invoices.length > 0) {
      const target = invoices.find((i) => i.id === pendingInvoiceId);
      if (target) setPrintDoc({ kind: 'invoice', data: target });
      setPendingInvoiceId(null);
    }
  }, [pendingInvoiceId, invoices, setPendingInvoiceId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (!q) return true;
      return `${i.id} ${i.customerName} ${i.vehicleNumber} ${i.jobCardId ?? ''}`.toLowerCase().includes(q);
    });
  }, [invoices, search, statusFilter]);

  const handleCreateLabourBill = async () => {
    if (dLines.length === 0) { notify('ઓછામાં ઓછી એક મજૂરી સેવા ઉમેરો.', 'error'); return; }
    const cust = customers.find((c) => c.id === dCustomerId);
    const total = dLines.reduce((s, l) => s + l.lineTotalPaise, 0);
    const paid = dMode === 'ઉધાર' ? 0 : dPaid !== '' ? Math.min(total, rupeesToPaiseZero(dPaid)) : total;
    const due = Math.max(0, total - paid);
    try {
      const id = await nextSequentialId('invoice', settings.invoicePrefix || 'INV', 4);
      const now = new Date().toISOString();
      const inv: Invoice = {
        id,
        sourceType: 'direct_bill',
        jobCardId: null,
        customerId: cust?.id ?? null,
        customerName: cust?.name || 'વોક-ઇન ગ્રાહક',
        customerMobile: cust?.mobile || '',
        vehicleId: null,
        vehicleNumber: '',
        saleTier: 'retail',
        date: getTodayISO(),
        isGstBill: false,
        isTaxInclusive: false,
        lines: dLines,
        sparePartsTotalPaise: 0,
        oilTotalPaise: 0,
        bearingTotalPaise: 0,
        labourTotalPaise: total,
        otherChargesPaise: 0,
        discountTotalPaise: 0,
        taxableValuePaise: total,
        gstTotalPaise: 0,
        grandTotalPaise: total,
        advanceAdjustedPaise: 0,
        paidPaise: paid,
        duePaise: due,
        paymentMode: dMode,
        status: due === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
        notes: 'માત્ર મજૂરી બિલ',
        createdAt: now,
        updatedAt: now,
      };
      const saved = await finalizeInvoice(inv);
      notify(`બિલ ${saved.id} બની ગયું.`, 'success');
      setDirectOpen(false);
      setDLines([]);
      setDPaid('');
      setPrintDoc({ kind: 'invoice', data: saved });
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSalesReturn = async () => {
    if (!retInv || !retItemId) return;
    const line = retInv.lines.find((l) => l.itemId === retItemId);
    if (!line || !line.itemId) return;
    const q = Number(retQty);
    if (!Number.isFinite(q) || q <= 0 || q > line.quantity) {
      notify('માન્ય જથ્થો દાખલ કરો.', 'error');
      return;
    }
    try {
      const id = await nextSequentialId('salesReturn', 'SRET', 4);
      const ret: SalesReturn = {
        id,
        invoiceId: retInv.id,
        customerId: retInv.customerId,
        date: getTodayISO(),
        lines: [{
          itemId: line.itemId,
          itemName: line.name,
          qty: q,
          unit: line.unit,
          ratePaise: line.ratePaise,
          totalPaise: Math.round(q * line.ratePaise),
          condition: retCond,
        }],
        totalPaise: Math.round(q * line.ratePaise),
        refundMode: retMode,
        reason: retReason.trim() || 'ગ્રાહક રિટર્ન',
        createdAt: new Date().toISOString(),
      };
      await createSalesReturn(ret);
      notify(`વેચાણ રિટર્ન ${id} નોંધાયું (${retCond === 'saleable' ? 'વેચાણલાયક સ્ટોકમાં જમા' : 'નુકસાનગ્રસ્ત સ્ટોકમાં અલગ રાખેલ'}).`, 'success');
      setRetInv(null);
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><FileText size={22} color="var(--accent)" /> ગ્રાહકનું બિલ</h1>
          <p className="page-subtitle">કુલ બિલ: {invoices.length} • A4 PDF અને 58mm / 80mm થર્મલ પ્રિન્ટ સપોર્ટ</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDirectOpen(true)}>
          <Plus size={18} /> માત્ર મજૂરી બિલ
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="બિલ નં., ગ્રાહક, વાહન અથવા જોબ કાર્ડ..." />
        </div>
        <select className="select" style={{ maxWidth: 160 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">બધી સ્થિતિ</option>
          <option value="paid">ચૂકતે</option>
          <option value="partial">આંશિક</option>
          <option value="unpaid">બાકી</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <FileText size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>હજી કોઈ બિલ બનેલ નથી</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>બિલ નં.</th>
                <th>તારીખ</th>
                <th>પ્રકાર</th>
                <th>ગ્રાહક / વાહન</th>
                <th className="text-right">કુલ</th>
                <th className="text-right">બાકી</th>
                <th>સ્થિતિ</th>
                <th className="text-right">ક્રિયા</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.id}</strong></td>
                  <td>{formatDateDDMMYYYY(i.date)}</td>
                  <td>
                    <span className="badge badge-blue">
                      {i.sourceType === 'job_card' ? 'જોબ બિલ' : i.sourceType === 'counter_sale' ? 'કાઉન્ટર' : 'મજૂરી'}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{i.customerName}</div>
                    {i.vehicleNumber && <div className="field-hint">{i.vehicleNumber}</div>}
                  </td>
                  <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(i.grandTotalPaise, privacyMode)}</td>
                  <td className="text-right num" style={{ color: i.duePaise > 0 ? 'var(--danger)' : 'var(--success)' }}>{formatCurrencyStrict(i.duePaise, privacyMode)}</td>
                  <td>
                    <span className={`badge ${i.status === 'paid' ? 'badge-green' : i.status === 'partial' ? 'badge-amber' : 'badge-red'}`}>
                      {i.status === 'paid' ? 'ચૂકતે' : i.status === 'partial' ? 'આંશિક' : 'બાકી'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-icon" disabled={exporting} onClick={() => downloadPdf({ kind: 'invoice', data: i })} title="📥 PDF ડાઉનલોડ"><Download size={15} color="var(--success)" /></button>
                      <button type="button" className="btn-icon" onClick={() => setPrintDoc({ kind: 'invoice', data: i })} title="પ્રિવ્યૂ / પ્રિન્ટ"><Printer size={15} /></button>
                      {i.lines.some((l) => Boolean(l.itemId)) && (
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => {
                            const firstItem = i.lines.find((l) => Boolean(l.itemId));
                            setRetInv(i);
                            setRetItemId(firstItem?.itemId || '');
                            setRetQty('1');
                            setRetCond('saleable');
                            setRetReason('');
                          }}
                          title="વેચાણ રિટર્ન"
                        >
                          <RotateCcw size={15} color="var(--warning)" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Labour-only / Direct Bill Modal */}
      <Modal
        open={directOpen}
        onClose={() => setDirectOpen(false)}
        title="માત્ર મજૂરી બિલ બનાવો"
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDirectOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleCreateLabourBill}>બિલ બનાવો</button>
          </>
        }
      >
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>ગ્રાહક</label>
            <select className="select" value={dCustomerId} onChange={(e) => setDCustomerId(e.target.value)}>
              <option value="">વોક-ઇન ગ્રાહક</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>ચુકવણી પદ્ધતિ</label>
            <select className="select" value={dMode} onChange={(e) => setDMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="field">
            <label>મજૂરી સેવા</label>
            <select
              className="select"
              value={dServiceId}
              onChange={(e) => {
                setDServiceId(e.target.value);
                const s = services.find((x) => x.id === e.target.value);
                if (s) setDRate(paiseToInputString(s.standardRatePaise));
              }}
            >
              <option value="">પસંદ કરો...</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>મજૂરી રકમ (₹)</label>
            <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
              <input className="input" type="number" min="0" step="0.01" value={dRate} onChange={(e) => setDRate(e.target.value)} />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const s = services.find((x) => x.id === dServiceId);
                  if (!s) return;
                  const r = rupeesToPaiseZero(dRate);
                  setDLines((p) => [...p, { id: genLocalId('DL'), lineType: 'labour', serviceId: s.id, name: s.name, partNumber: '', hsnSac: '', quantity: 1, unit: 'સેવા', ratePaise: r, discountPaise: 0, gstRate: 0, taxPaise: 0, lineTotalPaise: r }]);
                  setDServiceId('');
                  setDRate('');
                }}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        </div>
        <div className="table-wrap" style={{ marginBottom: 12 }}>
          <table className="data-table">
            <thead><tr><th>સેવા</th><th className="text-right">રકમ</th><th /></tr></thead>
            <tbody>
              {dLines.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td className="text-right num">{formatCurrencyStrict(l.lineTotalPaise)}</td>
                  <td className="text-right"><button type="button" className="btn-icon" onClick={() => setDLines(dLines.filter((x) => x.id !== l.id))}><Trash2 size={14} color="var(--danger)" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="field">
          <label>મળેલ રકમ (₹ — ખાલી રાખો તો પૂરી)</label>
          <input className="input" type="number" min="0" value={dPaid} onChange={(e) => setDPaid(e.target.value)} disabled={dMode === 'ઉધાર'} />
        </div>
      </Modal>

      {/* Sales Return Modal */}
      {retInv && (
        <Modal
          open={Boolean(retInv)}
          onClose={() => setRetInv(null)}
          title={`વેચાણ રિટર્ન — ${retInv.id}`}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setRetInv(null)}>રદ કરો</button>
              <button type="button" className="btn btn-primary" onClick={handleSalesReturn}>રિટર્ન નોંધો</button>
            </>
          }
        >
          <div className="field" style={{ marginBottom: 10 }}>
            <label>વસ્તુ</label>
            <select className="select" value={retItemId} onChange={(e) => setRetItemId(e.target.value)}>
              {retInv.lines.filter((l) => Boolean(l.itemId)).map((l) => (
                <option key={l.id} value={l.itemId}>{l.name} ({l.quantity} {l.unit})</option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>જથ્થો</label>
            <input className="input" type="number" min="0.01" step="0.01" value={retQty} onChange={(e) => setRetQty(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>વસ્તુની હાલત</label>
            <select className="select" value={retCond} onChange={(e) => setRetCond(e.target.value as typeof retCond)}>
              <option value="saleable">વેચાણલાયક (સારા સ્ટોકમાં જમા થશે)</option>
              <option value="damaged">નુકસાનગ્રસ્ત (અલગ રાખવામાં આવશે)</option>
              <option value="used">વપરાયેલ (વેચાણલાયક સ્ટોકમાં નહીં જાય)</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>રિફંડ પદ્ધતિ</label>
            <select className="select" value={retMode} onChange={(e) => setRetMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="field">
            <label>કારણ</label>
            <input className="input" value={retReason} onChange={(e) => setRetReason(e.target.value)} />
          </div>
        </Modal>
      )}

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
