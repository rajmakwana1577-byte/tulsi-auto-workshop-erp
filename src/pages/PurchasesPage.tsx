import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShoppingBag, Plus, Search, Printer, RotateCcw, Trash2, Download } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { confirmPurchase, createPurchaseReturn } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { PAYMENT_MODES } from '../data/catalogs';
import type { InventoryItem, PaymentMode, Purchase, PurchaseLine, PurchaseReturn, Supplier } from '../types/erp';
import {
  calculateLineTax,
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  genLocalId,
  getTodayISO,
  paiseToInputString,
  rupeesToPaiseZero,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { PhotoPicker } from '../components/ui/PhotoPicker';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

export const PurchasesPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  // Purchase form
  const [date, setDate] = useState(getTodayISO());
  const [supplierId, setSupplierId] = useState('');
  const [billNo, setBillNo] = useState('');
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [pickItemId, setPickItemId] = useState('');
  const [pickQty, setPickQty] = useState('1');
  const [pickRate, setPickRate] = useState('');
  const [pickGst, setPickGst] = useState('');
  const [transport, setTransport] = useState('');
  const [otherCharges, setOtherCharges] = useState('');
  const [paid, setPaid] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('રોકડ');
  const [billPhoto, setBillPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<Purchase['status']>('received');

  // Return modal
  const [returnTarget, setReturnTarget] = useState<Purchase | null>(null);
  const [returnItemId, setReturnItemId] = useState('');
  const [returnQty, setReturnQty] = useState('1');
  const [returnReason, setReturnReason] = useState('');
  const [creditNoteNo, setCreditNoteNo] = useState('');

  const load = useCallback(async () => {
    const db = await getDB();
    const [p, s, i] = await Promise.all([
      db.getAll('purchases'),
      db.getAll('suppliers'),
      db.getAll('inventory'),
    ]);
    setPurchases(p.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setSuppliers(s);
    setInventory(i);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const addLine = () => {
    const it = inventory.find((x) => x.id === pickItemId);
    if (!it) { notify('વસ્તુ પસંદ કરો.', 'warning'); return; }
    const qty = Number(pickQty);
    const ratePaise = rupeesToPaiseZero(pickRate);
    if (!Number.isFinite(qty) || qty <= 0) { notify('માન્ય જથ્થો દાખલ કરો.', 'warning'); return; }
    const gst = pickGst !== '' ? Number(pickGst) : 0;
    const { taxPaise, totalPaise } = calculateLineTax(qty, ratePaise, 0, gst, false);
    setLines((prev) => [
      ...prev,
      {
        id: genLocalId('PL'),
        itemId: it.id,
        itemName: it.name,
        partNumber: it.partNumber || it.bearingNumber || '',
        orderedQty: qty,
        receivedQty: qty,
        unit: it.unit,
        ratePaise,
        discountPaise: 0,
        gstRate: gst,
        taxPaise,
        landedUnitCostPaise: ratePaise,
        lineTotalPaise: totalPaise,
      },
    ]);
    setPickItemId('');
    setPickQty('1');
    setPickRate('');
    setPickGst('');
  };

  const subtotal = lines.reduce((s, l) => s + Math.round(l.receivedQty * l.ratePaise), 0);
  const taxTotal = lines.reduce((s, l) => s + l.taxPaise, 0);
  const transportPaise = rupeesToPaiseZero(transport);
  const otherPaise = rupeesToPaiseZero(otherCharges);
  const grandTotal = subtotal + taxTotal + transportPaise + otherPaise;
  const paidPaise = Math.min(grandTotal, rupeesToPaiseZero(paid));
  const duePaise = Math.max(0, grandTotal - paidPaise);

  const handleSave = async () => {
    if (!supplierId) { notify('સપ્લાયર પસંદ કરો.', 'error'); return; }
    if (lines.length === 0) { notify('ઓછામાં ઓછી એક વસ્તુ ઉમેરો.', 'error'); return; }
    const sup = suppliers.find((s) => s.id === supplierId);
    const id = await nextSequentialId('purchase', settings.purchasePrefix || 'PUR', 4);
    const now = new Date().toISOString();
    const record: Purchase = {
      id,
      date,
      supplierId,
      supplierName: sup?.name || '',
      supplierBillNumber: billNo.trim(),
      status,
      lines,
      subtotalPaise: subtotal,
      discountPaise: 0,
      taxPaise: taxTotal,
      transportPaise,
      otherChargesPaise: otherPaise,
      totalPaise: grandTotal,
      paidPaise,
      duePaise,
      paymentMode,
      billPhotoDataUrl: billPhoto,
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await confirmPurchase(record);
      notify(`ખરીદી ${id} નોંધાઈ અને સ્ટોક અપડેટ થયો (Weighted-Avg Cost).`, 'success');
      setModalOpen(false);
      setLines([]);
      setBillNo('');
      setTransport('');
      setOtherCharges('');
      setPaid('');
      setNotes('');
      setBillPhoto(null);
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handlePurchaseReturn = async () => {
    if (!returnTarget || !returnItemId) return;
    const line = returnTarget.lines.find((l) => l.itemId === returnItemId);
    if (!line) return;
    const q = Number(returnQty);
    if (!Number.isFinite(q) || q <= 0 || q > line.receivedQty) {
      notify('માન્ય રિટર્ન જથ્થો દાખલ કરો.', 'error');
      return;
    }
    try {
      const id = await nextSequentialId('purchaseReturn', 'PRET', 4);
      const ret: PurchaseReturn = {
        id,
        purchaseId: returnTarget.id,
        supplierId: returnTarget.supplierId,
        date: getTodayISO(),
        lines: [{
          itemId: line.itemId,
          itemName: line.itemName,
          qty: q,
          unit: line.unit,
          ratePaise: line.ratePaise,
          totalPaise: Math.round(q * line.ratePaise),
        }],
        totalPaise: Math.round(q * line.ratePaise),
        creditNoteNumber: creditNoteNo.trim(),
        reason: returnReason.trim() || 'ખરીદી રિટર્ન',
        createdAt: new Date().toISOString(),
      };
      await createPurchaseReturn(ret);
      notify(`ખરીદી રિટર્ન ${id} નોંધાયું.`, 'success');
      setReturnTarget(null);
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const filtered = purchases.filter((p) =>
    `${p.id} ${p.supplierName} ${p.supplierBillNumber}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const inventoryOpts = useMemo(
    () => inventory.map((i) => ({ value: i.id, label: i.name, sublabel: `${i.id}${i.partNumber ? ` • ${i.partNumber}` : ''}`, keywords: `${i.brand} ${i.barcode}` })),
    [inventory]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShoppingBag size={22} color="var(--accent)" /> માલ ખરીદી</h1>
          <p className="page-subtitle">કુલ ખરીદી બિલ: {purchases.length} • Weighted-Average Cost અને લેન્ડેડ કોસ્ટ ટ્રેકિંગ</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> નવી ખરીદી નોંધો
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="PUR નં., સપ્લાયર અથવા બિલ નંબર..." />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <ShoppingBag size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>હજી કોઈ ખરીદી નોંધાયેલ નથી</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>PUR ID</th>
                <th>તારીખ</th>
                <th>સપ્લાયર</th>
                <th>બિલ નં.</th>
                <th>સ્થિતિ</th>
                <th className="text-right">કુલ રકમ</th>
                <th className="text-right">બાકી</th>
                <th className="text-right">ક્રિયા</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.id}</strong></td>
                  <td>{formatDateDDMMYYYY(p.date)}</td>
                  <td>{p.supplierName}</td>
                  <td>{p.supplierBillNumber || '—'}</td>
                  <td><span className={`badge ${p.status === 'received' ? 'badge-green' : 'badge-amber'}`}>{p.status === 'received' ? 'માલ મળ્યો' : p.status === 'partial' ? 'આંશિક' : 'ડ્રાફ્ટ'}</span></td>
                  <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(p.totalPaise, privacyMode)}</td>
                  <td className="text-right num" style={{ color: p.duePaise > 0 ? 'var(--warning)' : 'var(--success)' }}>{formatCurrencyStrict(p.duePaise, privacyMode)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-icon" disabled={exporting} onClick={() => downloadPdf({ kind: 'purchase', data: p })} title="📥 PDF ડાઉનલોડ"><Download size={15} color="var(--success)" /></button>
                      <button type="button" className="btn-icon" onClick={() => setPrintDoc({ kind: 'purchase', data: p })} title="પ્રિવ્યૂ / પ્રિન્ટ"><Printer size={15} /></button>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => { setReturnTarget(p); setReturnItemId(p.lines[0]?.itemId || ''); setReturnQty('1'); setReturnReason(''); setCreditNoteNo(''); }}
                        title="ખરીદી રિટર્ન"
                      >
                        <RotateCcw size={15} color="var(--warning)" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="નવી માલ ખરીદી"
        size="xl"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>ખરીદી સાચવો અને સ્ટોક વધારો</button>
          </>
        }
      >
        <div className="form-grid-3" style={{ marginBottom: 14 }}>
          <div className="field">
            <label>સપ્લાયર <span className="req">*</span></label>
            <select className="select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">પસંદ કરો...</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>ખરીદી તારીખ</label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label>સપ્લાયર બિલ નંબર</label>
            <input className="input" value={billNo} onChange={(e) => setBillNo(e.target.value)} />
          </div>
          <div className="field">
            <label>માલ સ્થિતિ</label>
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value as Purchase['status'])}>
              <option value="received">સંપૂર્ણ માલ મળ્યો</option>
              <option value="partial">આંશિક માલ મળ્યો</option>
              <option value="draft">ડ્રાફ્ટ (સ્ટોક ન વધારો)</option>
            </select>
          </div>
        </div>

        <div className="card-compact" style={{ marginBottom: 14 }}>
          <div className="form-grid-3">
            <div className="field span-full">
              <label>પાર્ટ / ઓઈલ / બેરિંગ પસંદ કરો</label>
              <SearchableSelect
                options={inventoryOpts}
                value={pickItemId}
                onChange={(val) => {
                  setPickItemId(val);
                  const it = inventory.find((x) => x.id === val);
                  if (it) {
                    setPickRate(paiseToInputString(it.purchaseRatePaise));
                    setPickGst(it.gstRate !== null ? String(it.gstRate) : '');
                  }
                }}
                placeholder="વસ્તુ શોધો..."
              />
            </div>
            <div className="field">
              <label>જથ્થો</label>
              <input className="input" type="number" step="0.01" min="0.01" value={pickQty} onChange={(e) => setPickQty(e.target.value)} />
            </div>
            <div className="field">
              <label>ખરીદી ભાવ (₹)</label>
              <input className="input" type="number" step="0.01" min="0" value={pickRate} onChange={(e) => setPickRate(e.target.value)} />
            </div>
            <div className="field">
              <label>GST (%)</label>
              <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
                <input className="input" type="number" min="0" max="28" value={pickGst} onChange={(e) => setPickGst(e.target.value)} placeholder="0" />
                <button type="button" className="btn btn-primary" onClick={addLine}><Plus size={16} /></button>
              </div>
            </div>
          </div>
        </div>

        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table className="data-table">
            <thead>
              <tr><th>વસ્તુ</th><th className="text-right">જથ્થો</th><th className="text-right">ભાવ</th><th className="text-right">GST</th><th className="text-right">કુલ</th><th /></tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted">હજી કોઈ વસ્તુ ઉમેરેલ નથી.</td></tr>
              ) : (
                lines.map((l) => (
                  <tr key={l.id}>
                    <td>{l.itemName}</td>
                    <td className="text-right num">{l.receivedQty} {l.unit}</td>
                    <td className="text-right num">{formatCurrencyStrict(l.ratePaise)}</td>
                    <td className="text-right num">{formatCurrencyStrict(l.taxPaise)}</td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(l.lineTotalPaise)}</td>
                    <td className="text-right"><button type="button" className="btn-icon" onClick={() => setLines(lines.filter((x) => x.id !== l.id))}><Trash2 size={14} color="var(--danger)" /></button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label>ટ્રાન્સપોર્ટ ખર્ચ (₹)</label>
            <input className="input" type="number" min="0" value={transport} onChange={(e) => setTransport(e.target.value)} />
          </div>
          <div className="field">
            <label>અન્ય ખર્ચ (₹)</label>
            <input className="input" type="number" min="0" value={otherCharges} onChange={(e) => setOtherCharges(e.target.value)} />
          </div>
          <div className="field">
            <label>ચુકવણી પદ્ધતિ</label>
            <select className="select" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="field">
            <label>ચૂકવેલ રકમ (₹)</label>
            <input className="input" type="number" min="0" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" />
          </div>
          <div className="field">
            <label>બિલનો ફોટો</label>
            <PhotoPicker value={billPhoto} onChange={setBillPhoto} label="બિલ ફોટો" />
          </div>
          <div className="card-compact">
            <div className="flex-between"><span>કુલ ખરીદી:</span><strong className="text-accent">{formatCurrencyStrict(grandTotal)}</strong></div>
            <div className="flex-between"><span>બાકી:</span><strong className="text-warning">{formatCurrencyStrict(duePaise)}</strong></div>
          </div>
        </div>
      </Modal>

      {returnTarget && (
        <Modal
          open={Boolean(returnTarget)}
          onClose={() => setReturnTarget(null)}
          title={`ખરીદી રિટર્ન — ${returnTarget.id}`}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setReturnTarget(null)}>રદ કરો</button>
              <button type="button" className="btn btn-primary" onClick={handlePurchaseReturn}>રિટર્ન નોંધો</button>
            </>
          }
        >
          <div className="field" style={{ marginBottom: 10 }}>
            <label>વસ્તુ</label>
            <select className="select" value={returnItemId} onChange={(e) => setReturnItemId(e.target.value)}>
              {returnTarget.lines.map((l) => <option key={l.itemId} value={l.itemId}>{l.itemName} ({l.receivedQty} {l.unit})</option>)}
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>રિટર્ન જથ્થો</label>
            <input className="input" type="number" min="0.01" step="0.01" value={returnQty} onChange={(e) => setReturnQty(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>ક્રેડિટ નોટ નંબર</label>
            <input className="input" value={creditNoteNo} onChange={(e) => setCreditNoteNo(e.target.value)} />
          </div>
          <div className="field">
            <label>કારણ</label>
            <input className="input" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} />
          </div>
        </Modal>
      )}

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
