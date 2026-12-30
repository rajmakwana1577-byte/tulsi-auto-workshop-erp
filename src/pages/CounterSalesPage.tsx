import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShoppingCart, Plus, Trash2, ScanBarcode, Printer, CheckCircle2 } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { finalizeInvoice } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { PAYMENT_MODES } from '../data/catalogs';
import type { Customer, InventoryItem, Invoice, InvoiceLine, PaymentMode } from '../types/erp';
import {
  calculateLineTax,
  formatCurrencyStrict,
  genLocalId,
  getTodayISO,
  paiseToInputString,
  rupeesToPaiseZero,
} from '../utils/format';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { BarcodeScannerModal } from '../components/ui/BarcodeModal';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

export const CounterSalesPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [saleTier, setSaleTier] = useState<'retail' | 'wholesale'>('retail');
  const [customerId, setCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('વોક-ઇન ગ્રાહક');
  const [walkInMobile, setWalkInMobile] = useState('');
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [pickItemId, setPickItemId] = useState('');
  const [pickQty, setPickQty] = useState('1');
  const [pickRate, setPickRate] = useState('');
  const [pickDiscount, setPickDiscount] = useState('');
  const [useGst, setUseGst] = useState(settings.gstEnabled);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('રોકડ');
  const [paidInput, setPaidInput] = useState('');
  const [notes, setNotes] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const db = await getDB();
    const [c, i] = await Promise.all([db.getAll('customers'), db.getAll('inventory')]);
    setCustomers(c);
    setInventory(i);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const addItemByObject = (it: InventoryItem, qty = 1, customRate?: string, customDisc?: string) => {
    const defaultRatePaise = saleTier === 'wholesale' ? it.wholesaleRatePaise ?? it.sellingRatePaise ?? 0 : it.sellingRatePaise ?? 0;
    const ratePaise = customRate !== undefined && customRate !== '' ? rupeesToPaiseZero(customRate) : defaultRatePaise;
    const discPaise = customDisc ? rupeesToPaiseZero(customDisc) : 0;
    const gstRate = useGst && settings.gstEnabled ? it.gstRate ?? 0 : 0;
    const { taxPaise, totalPaise } = calculateLineTax(qty, ratePaise, discPaise, gstRate, settings.defaultTaxInclusive);
    const lineType = it.category === 'oil_lubricant' ? 'oil' : it.category === 'bearing' ? 'bearing' : 'spare_part';

    setLines((prev) => [
      ...prev,
      {
        id: genLocalId('CS'),
        lineType,
        itemId: it.id,
        name: it.name,
        partNumber: it.bearingNumber || it.partNumber || '',
        hsnSac: it.hsnCode || '',
        quantity: qty,
        unit: it.unit,
        ratePaise,
        discountPaise: discPaise,
        gstRate,
        taxPaise,
        lineTotalPaise: totalPaise,
        stockDeducted: false,
      },
    ]);
  };

  const handleAddClick = () => {
    const it = inventory.find((x) => x.id === pickItemId);
    if (!it) { notify('વસ્તુ પસંદ કરો.', 'warning'); return; }
    const qty = Number(pickQty);
    if (!Number.isFinite(qty) || qty <= 0) { notify('માન્ય જથ્થો દાખલ કરો.', 'warning'); return; }
    addItemByObject(it, qty, pickRate, pickDiscount);
    setPickItemId('');
    setPickQty('1');
    setPickRate('');
    setPickDiscount('');
  };

  const handleBarcodeScanned = (code: string) => {
    const found = inventory.find(
      (i) => i.barcode.toLowerCase() === code.toLowerCase() || i.id.toLowerCase() === code.toLowerCase() || (i.partNumber && i.partNumber.toLowerCase() === code.toLowerCase())
    );
    if (!found) {
      notify(`બારકોડ "${code}" માટે કોઈ વસ્તુ મળી નથી.`, 'warning');
      return;
    }
    addItemByObject(found, 1);
    notify(`${found.name} બિલમાં ઉમેરાઈ.`, 'success');
  };

  const totals = useMemo(() => {
    let spare = 0; let oil = 0; let bearing = 0; let disc = 0; let gst = 0;
    for (const l of lines) {
      if (l.lineType === 'oil') oil += l.lineTotalPaise;
      else if (l.lineType === 'bearing') bearing += l.lineTotalPaise;
      else spare += l.lineTotalPaise;
      disc += l.discountPaise;
      gst += l.taxPaise;
    }
    const grand = spare + oil + bearing;
    const paid = paymentMode === 'ઉધાર' ? 0 : paidInput !== '' ? Math.min(grand, rupeesToPaiseZero(paidInput)) : grand;
    return { spare, oil, bearing, disc, gst, grand, paid, due: Math.max(0, grand - paid) };
  }, [lines, paymentMode, paidInput]);

  const handleCompleteSale = async () => {
    if (lines.length === 0) { notify('ઓછામાં ઓછી એક વસ્તુ ઉમેરો.', 'error'); return; }
    setBusy(true);
    try {
      const cust = customers.find((c) => c.id === customerId);
      const id = await nextSequentialId('counterBill', settings.counterBillPrefix || 'CS', 4);
      const now = new Date().toISOString();
      const inv: Invoice = {
        id,
        sourceType: 'counter_sale',
        jobCardId: null,
        customerId: cust ? cust.id : null,
        customerName: cust ? cust.name : walkInName.trim() || 'વોક-ઇન ગ્રાહક',
        customerMobile: cust ? cust.mobile : walkInMobile.trim(),
        vehicleId: null,
        vehicleNumber: '',
        saleTier,
        date: getTodayISO(),
        isGstBill: useGst && settings.gstEnabled,
        isTaxInclusive: settings.defaultTaxInclusive,
        lines,
        sparePartsTotalPaise: totals.spare,
        oilTotalPaise: totals.oil,
        bearingTotalPaise: totals.bearing,
        labourTotalPaise: 0,
        otherChargesPaise: 0,
        discountTotalPaise: totals.disc,
        taxableValuePaise: totals.grand - totals.gst,
        gstTotalPaise: totals.gst,
        grandTotalPaise: totals.grand,
        advanceAdjustedPaise: 0,
        paidPaise: totals.paid,
        duePaise: totals.due,
        paymentMode,
        status: totals.due === 0 ? 'paid' : totals.paid > 0 ? 'partial' : 'unpaid',
        notes: notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const saved = await finalizeInvoice(inv);
      notify(`કાઉન્ટર બિલ ${saved.id} સફળતાપૂર્વક પૂર્ણ થયું!`, 'success');
      setLines([]);
      setPaidInput('');
      setNotes('');
      setPrintDoc({ kind: 'invoice', data: saved });
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const itemOpts = useMemo(
    () =>
      inventory.map((i) => ({
        value: i.id,
        label: i.name,
        sublabel: `${i.id}${i.bearingNumber ? ` • ${i.bearingNumber}` : ''} • સ્ટોક: ${i.isStockConfigured ? i.currentQty : 'સેટ નથી'} ${i.unit}`,
        keywords: `${i.barcode} ${i.partNumber} ${i.brand} ${i.saeGrade ?? ''}`,
      })),
    [inventory]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShoppingCart size={22} color="var(--accent)" /> સીધું પાર્ટ્સ વેચાણ (POS)</h1>
          <p className="page-subtitle">જોબ કાર્ડ વગર ઝડપી રિટેલ અને હોલસેલ સ્પેરપાર્ટ્સ, ઓઈલ અને બેરિંગ બિલિંગ</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => setScannerOpen(true)}>
          <ScanBarcode size={18} /> બારકોડ સ્કેન
        </button>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>વેચાણ પ્રકાર</label>
              <div className="flex-row">
                <button type="button" className={`btn btn-sm ${saleTier === 'retail' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSaleTier('retail')}>રિટેલ</button>
                <button type="button" className={`btn btn-sm ${saleTier === 'wholesale' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setSaleTier('wholesale')}>હોલસેલ</button>
              </div>
            </div>
            <div className="field">
              <label>ગ્રાહક (વૈકલ્પિક)</label>
              <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">વોક-ઇન ગ્રાહક</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.mobile})</option>)}
              </select>
            </div>
            {!customerId && (
              <>
                <div className="field">
                  <label>ગ્રાહકનું નામ</label>
                  <input className="input" value={walkInName} onChange={(e) => setWalkInName(e.target.value)} />
                </div>
                <div className="field">
                  <label>મોબાઇલ (વૈકલ્પિક)</label>
                  <input className="input" value={walkInMobile} onChange={(e) => setWalkInMobile(e.target.value)} />
                </div>
              </>
            )}
          </div>

          <div className="divider" />

          <div className="form-grid">
            <div className="field span-full">
              <label>પાર્ટ / ઓઈલ / બેરિંગ ઉમેરો</label>
              <SearchableSelect
                options={itemOpts}
                value={pickItemId}
                onChange={(val) => {
                  setPickItemId(val);
                  const it = inventory.find((x) => x.id === val);
                  if (it) {
                    const p = saleTier === 'wholesale' ? it.wholesaleRatePaise ?? it.sellingRatePaise : it.sellingRatePaise;
                    setPickRate(paiseToInputString(p));
                  }
                }}
                placeholder="નામ, Part No., Bearing No., Barcode..."
              />
            </div>
            <div className="field">
              <label>જથ્થો</label>
              <input className="input" type="number" step="0.01" min="0.01" value={pickQty} onChange={(e) => setPickQty(e.target.value)} />
            </div>
            <div className="field">
              <label>ભાવ (₹)</label>
              <input className="input" type="number" step="0.01" min="0" value={pickRate} onChange={(e) => setPickRate(e.target.value)} />
            </div>
            <div className="field">
              <label>ડિસ્કાઉન્ટ (₹)</label>
              <input className="input" type="number" step="0.01" min="0" value={pickDiscount} onChange={(e) => setPickDiscount(e.target.value)} placeholder="0" />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={handleAddClick}>
                <Plus size={17} /> બિલમાં ઉમેરો
              </button>
            </div>
          </div>
        </div>

        {/* Cart & Checkout */}
        <div className="card">
          <h3 style={{ margin: '0 0 12px' }}>બિલની વસ્તુઓ ({lines.length})</h3>
          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table className="data-table">
              <thead>
                <tr><th>વસ્તુ</th><th className="text-right">જથ્થો</th><th className="text-right">કુલ</th><th /></tr>
              </thead>
              <tbody>
                {lines.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-muted">કોઈ વસ્તુ ઉમેરેલ નથી.</td></tr>
                ) : (
                  lines.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{l.name}</div>
                        <div className="field-hint">{formatCurrencyStrict(l.ratePaise)} / {l.unit}</div>
                      </td>
                      <td className="text-right num">{l.quantity} {l.unit}</td>
                      <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(l.lineTotalPaise, privacyMode)}</td>
                      <td className="text-right">
                        <button type="button" className="btn-icon" onClick={() => setLines(lines.filter((x) => x.id !== l.id))}>
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="form-grid" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>ચુકવણી પદ્ધતિ</label>
              <select className="select" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}>
                {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="field">
              <label>મળેલ રકમ (₹)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="0"
                disabled={paymentMode === 'ઉધાર'}
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                placeholder={paymentMode === 'ઉધાર' ? '0 (ઉધાર)' : `પૂરી: ${(totals.grand / 100).toFixed(2)}`}
              />
            </div>
          </div>

          {settings.gstEnabled && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: '0.86rem' }}>
              <input type="checkbox" checked={useGst} onChange={(e) => setUseGst(e.target.checked)} />
              <span>આ બિલમાં GST લાગુ કરો</span>
            </label>
          )}

          <div className="card-compact" style={{ marginBottom: 14 }}>
            {totals.gst > 0 && <div className="flex-between"><span>GST:</span><span>{formatCurrencyStrict(totals.gst, privacyMode)}</span></div>}
            <div className="flex-between" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
              <span>કુલ બિલ:</span>
              <span className="text-accent">{formatCurrencyStrict(totals.grand, privacyMode)}</span>
            </div>
            <div className="flex-between"><span>બાકી રકમ:</span><strong className={totals.due > 0 ? 'text-danger' : 'text-success'}>{formatCurrencyStrict(totals.due, privacyMode)}</strong></div>
          </div>

          <button type="button" className="btn btn-success" style={{ width: '100%', minHeight: 48 }} disabled={busy} onClick={handleCompleteSale}>
            <CheckCircle2 size={18} /> બિલ પૂર્ણ કરો અને રસીદ પ્રિન્ટ કરો <Printer size={16} />
          </button>
        </div>
      </div>

      <BarcodeScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleBarcodeScanned} />
      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
