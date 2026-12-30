import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Truck, Plus, Search, Edit3, Trash2, Phone, MessageCircle, Printer, Eye, Download } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { computeSupplierPayableMap } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import type { PaymentRecord, Purchase, PurchaseReturn, Supplier } from '../types/erp';
import { buildWhatsAppUrl, formatCurrencyStrict, formatDateDDMMYYYY, paiseToInputString, rupeesToPaise } from '../utils/format';
import { requireNonEmpty, validateGstin, validateMobileField } from '../utils/validation';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

const EMPTY = {
  name: '',
  companyName: '',
  mobile: '',
  whatsapp: '',
  address: '',
  gstin: '',
  partsCategory: '',
  openingBalance: '',
  creditDays: '',
  creditLimit: '',
  notes: '',
};

export const SuppliersPage: React.FC = () => {
  const { privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [returns, setReturns] = useState<PurchaseReturn[]>([]);
  const [payableMap, setPayableMap] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ledgerSupplier, setLedgerSupplier] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const load = useCallback(async () => {
    const db = await getDB();
    const [s, pur, pay, ret, pm] = await Promise.all([
      db.getAll('suppliers'),
      db.getAll('purchases'),
      db.getAll('payments'),
      db.getAll('purchaseReturns'),
      computeSupplierPayableMap(),
    ]);
    setSuppliers(s.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setPurchases(pur);
    setPayments(pay);
    setReturns(ret);
    setPayableMap(pm);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => `${s.id} ${s.name} ${s.companyName} ${s.mobile} ${s.partsCategory}`.toLowerCase().includes(q));
  }, [suppliers, search]);

  const handleSave = async () => {
    const errs: Record<string, string> = {};
    const ne = requireNonEmpty(form.name, 'સપ્લાયરનું નામ');
    if (ne) errs.name = ne;
    const me = validateMobileField(form.mobile, true);
    if (me) errs.mobile = me;
    const ge = validateGstin(form.gstin);
    if (ge) errs.gstin = ge;
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const db = await getDB();
    const now = new Date().toISOString();
    const rec: Supplier = {
      id: editing ? editing.id : await nextSequentialId('supplier', 'SUP', 4),
      name: form.name.trim(),
      companyName: form.companyName.trim(),
      mobile: form.mobile.trim(),
      whatsapp: form.whatsapp.trim() || form.mobile.trim(),
      address: form.address.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      partsCategory: form.partsCategory.trim(),
      openingBalancePaise: rupeesToPaise(form.openingBalance),
      creditDays: form.creditDays ? Number(form.creditDays) : null,
      creditLimitPaise: rupeesToPaise(form.creditLimit),
      notes: form.notes.trim(),
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
    };
    await db.put('suppliers', rec);
    notify(editing ? 'સપ્લાયર અપડેટ થયો.' : `નવો સપ્લાયર ${rec.id} ઉમેરાયો.`, 'success');
    setModalOpen(false);
    bumpDataVersion();
  };

  const buildLedger = (s: Supplier) => {
    const rows: { date: string; ref: string; desc: string; debit: number; credit: number }[] = [];
    if (s.openingBalancePaise) {
      rows.push({ date: s.createdAt.slice(0, 10), ref: 'OPEN', desc: 'શરૂઆતની બાકી', debit: 0, credit: s.openingBalancePaise });
    }
    purchases.filter((p) => p.supplierId === s.id && p.status !== 'draft').forEach((p) => {
      rows.push({ date: p.date, ref: p.id, desc: `ખરીદી (બિલ: ${p.supplierBillNumber || '—'})`, debit: 0, credit: p.totalPaise });
    });
    payments.filter((p) => p.partyType === 'supplier' && p.partyId === s.id).forEach((p) => {
      if (p.direction === 'out') rows.push({ date: p.date, ref: p.id, desc: `ચુકવણી (${p.paymentMode})`, debit: p.amountPaise, credit: 0 });
    });
    returns.filter((r) => r.supplierId === s.id).forEach((r) => {
      rows.push({ date: r.date, ref: r.id, desc: `ખરીદી રિટર્ન (${r.creditNoteNumber || ''})`, debit: r.totalPaise, credit: 0 });
    });
    rows.sort((a, b) => a.date.localeCompare(b.date));
    let bal = 0;
    return rows.map((r) => {
      bal += r.credit - r.debit;
      return { ...r, balance: bal };
    });
  };

  const totalPayable = Object.values(payableMap).reduce((s, v) => s + (v > 0 ? v : 0), 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Truck size={22} color="var(--accent)" /> સપ્લાયર નોંધણી</h1>
          <p className="page-subtitle">
            કુલ સપ્લાયરો: {suppliers.length} • ચૂકવવાની બાકી: <strong className="text-warning">{formatCurrencyStrict(totalPayable, privacyMode)}</strong>
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setEditing(null); setForm(EMPTY); setErrors({}); setModalOpen(true); }}>
          <Plus size={18} /> નવો સપ્લાયર
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="નામ, કંપની, મોબાઇલ અથવા કેટેગરી..." />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Truck size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>હજી કોઈ સપ્લાયર નોંધાયેલ નથી</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>સપ્લાયર / કંપની</th>
                <th>મોબાઇલ</th>
                <th>પાર્ટ્સ કેટેગરી</th>
                <th className="text-right">ચૂકવવાની બાકી</th>
                <th className="text-right">ક્રિયાઓ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const bal = payableMap[s.id] ?? 0;
                return (
                  <tr key={s.id}>
                    <td><span className="badge badge-muted">{s.id}</span></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{s.name}</div>
                      {s.companyName && <div className="field-hint">{s.companyName}</div>}
                    </td>
                    <td className="num">{s.mobile}</td>
                    <td>{s.partsCategory || '—'}</td>
                    <td className="text-right num" style={{ fontWeight: 700, color: bal > 0 ? 'var(--warning)' : 'var(--success)' }}>
                      {formatCurrencyStrict(bal, privacyMode)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <a href={`tel:${s.mobile}`} className="btn-icon"><Phone size={15} color="var(--info)" /></a>
                        <a href={buildWhatsAppUrl(s.whatsapp || s.mobile, `નમસ્કાર ${s.name}`)} target="_blank" rel="noopener noreferrer" className="btn-icon">
                          <MessageCircle size={15} color="var(--success)" />
                        </a>
                        <button type="button" className="btn-icon" onClick={() => setLedgerSupplier(s)}><Eye size={15} /></button>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => {
                            setEditing(s);
                            setForm({
                              name: s.name,
                              companyName: s.companyName,
                              mobile: s.mobile,
                              whatsapp: s.whatsapp,
                              address: s.address,
                              gstin: s.gstin,
                              partsCategory: s.partsCategory,
                              openingBalance: paiseToInputString(s.openingBalancePaise),
                              creditDays: s.creditDays ? String(s.creditDays) : '',
                              creditLimit: paiseToInputString(s.creditLimitPaise),
                              notes: s.notes,
                            });
                            setErrors({});
                            setModalOpen(true);
                          }}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(s)}><Trash2 size={15} color="var(--danger)" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `સપ્લાયર ફેરફાર (${editing.id})` : 'નવો સપ્લાયર ઉમેરો'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field">
            <label>સપ્લાયરનું નામ <span className="req">*</span></label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>
          <div className="field">
            <label>કંપનીનું નામ</label>
            <input className="input" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
          </div>
          <div className="field">
            <label>મોબાઇલ નંબર <span className="req">*</span></label>
            <input className="input" type="tel" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            {errors.mobile && <span className="field-error">{errors.mobile}</span>}
          </div>
          <div className="field">
            <label>WhatsApp નંબર</label>
            <input className="input" type="tel" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          </div>
          <div className="field">
            <label>GSTIN</label>
            <input className="input" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
            {errors.gstin && <span className="field-error">{errors.gstin}</span>}
          </div>
          <div className="field">
            <label>પાર્ટ્સ કેટેગરી</label>
            <input className="input" value={form.partsCategory} onChange={(e) => setForm({ ...form, partsCategory: e.target.value })} />
          </div>
          <div className="field span-full">
            <label>સરનામું</label>
            <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="field">
            <label>શરૂઆતની બાકી રકમ (₹)</label>
            <input className="input" type="number" step="0.01" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} />
          </div>
          <div className="field">
            <label>ક્રેડિટ સમયગાળો (દિવસ)</label>
            <input className="input" type="number" min="0" value={form.creditDays} onChange={(e) => setForm({ ...form, creditDays: e.target.value })} />
          </div>
          <div className="field">
            <label>ઉધાર મર્યાદા (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} />
          </div>
          <div className="field span-full">
            <label>નોંધ</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
      </Modal>

      {ledgerSupplier && (
        <Modal
          open={Boolean(ledgerSupplier)}
          onClose={() => setLedgerSupplier(null)}
          title={`સપ્લાયર ખાતાવહી — ${ledgerSupplier.name}`}
          size="xl"
          footer={
            <>
              <button
                type="button"
                className="btn btn-success btn-sm"
                disabled={exporting}
                onClick={() =>
                  downloadPdf({
                    kind: 'ledger',
                    title: 'સપ્લાયરનું ખાતું',
                    subtitle: `${ledgerSupplier.name} (${ledgerSupplier.id})`,
                    partyId: ledgerSupplier.id,
                    filePrefix: 'Supplier-Ledger',
                    rows: buildLedger(ledgerSupplier),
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
                    kind: 'ledger',
                    title: 'સપ્લાયરનું ખાતું',
                    subtitle: `${ledgerSupplier.name} (${ledgerSupplier.id})`,
                    partyId: ledgerSupplier.id,
                    filePrefix: 'Supplier-Ledger',
                    rows: buildLedger(ledgerSupplier),
                  })
                }
              >
                <Printer size={15} /> 🖨️ પ્રિન્ટ
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setLedgerSupplier(null)}>બંધ કરો</button>
            </>
          }
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>તારીખ</th>
                  <th>સંદર્ભ</th>
                  <th>વિગત</th>
                  <th className="text-right">ચૂકવ્યું</th>
                  <th className="text-right">ખરીદી</th>
                  <th className="text-right">બાકી</th>
                </tr>
              </thead>
              <tbody>
                {buildLedger(ledgerSupplier).map((r, i) => (
                  <tr key={i}>
                    <td>{formatDateDDMMYYYY(r.date)}</td>
                    <td>{r.ref}</td>
                    <td>{r.desc}</td>
                    <td className="text-right num text-success">{r.debit ? formatCurrencyStrict(r.debit, privacyMode) : '—'}</td>
                    <td className="text-right num">{r.credit ? formatCurrencyStrict(r.credit, privacyMode) : '—'}</td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(r.balance, privacyMode)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="સપ્લાયર દૂર કરો?"
        message={`શું તમે ${deleteTarget?.name} દૂર કરવા માંગો છો?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const db = await getDB();
          await db.delete('suppliers', deleteTarget.id);
          notify('સપ્લાયર દૂર થયો.', 'info');
          setDeleteTarget(null);
          bumpDataVersion();
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
