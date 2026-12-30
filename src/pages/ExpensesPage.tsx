import React, { useCallback, useEffect, useState } from 'react';
import { ReceiptIndianRupee, Plus, Wrench, Trash2 } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { paymentModeToAccountId, recordExpense } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { EXPENSE_CATEGORIES, PAYMENT_MODES } from '../data/catalogs';
import type { ExpenseRecord, PaymentMode, WorkshopAsset } from '../types/erp';
import { formatCurrency, formatCurrencyStrict, formatDateDDMMYYYY, getTodayISO, rupeesToPaise, rupeesToPaiseZero } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { PhotoPicker } from '../components/ui/PhotoPicker';

export const ExpensesPage: React.FC = () => {
  const { privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const [tab, setTab] = useState<'expenses' | 'assets'>('expenses');
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [assets, setAssets] = useState<WorkshopAsset[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [assetModalOpen, setAssetModalOpen] = useState(false);

  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('રોકડ');
  const [photo, setPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const [aName, setAName] = useState('');
  const [aCat, setACat] = useState('ગેરેજ સાધન');
  const [aDate, setADate] = useState(getTodayISO());
  const [aCost, setACost] = useState('');
  const [aWarranty, setAWarranty] = useState('');
  const [aCondition, setACondition] = useState('સારી હાલત');

  const load = useCallback(async () => {
    const db = await getDB();
    const [e, a] = await Promise.all([db.getAll('expenses'), db.getAll('assets')]);
    setExpenses(e.sort((x, y) => y.date.localeCompare(x.date)));
    setAssets(a.sort((x, y) => y.createdAt.localeCompare(x.createdAt)));
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const handleAddExpense = async () => {
    const amt = rupeesToPaiseZero(amount);
    if (amt <= 0) { notify('માન્ય રકમ દાખલ કરો.', 'error'); return; }
    const id = await nextSequentialId('expense', 'EXP', 4);
    await recordExpense({
      id,
      date,
      category,
      description: description.trim() || category,
      amountPaise: amt,
      paymentMode: mode === 'ઉધાર' ? 'રોકડ' : mode,
      accountId: paymentModeToAccountId(mode === 'ઉધાર' ? 'રોકડ' : mode),
      billPhotoDataUrl: photo,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    });
    notify(`ખર્ચ ${id} નોંધાયો.`, 'success');
    setModalOpen(false);
    setDescription('');
    setAmount('');
    setPhoto(null);
    setNotes('');
    bumpDataVersion();
  };

  const handleAddAsset = async () => {
    if (!aName.trim()) { notify('સાધનનું નામ દાખલ કરો.', 'error'); return; }
    const db = await getDB();
    const id = await nextSequentialId('asset', 'AST', 4);
    await db.put('assets', {
      id,
      name: aName.trim(),
      category: aCat,
      purchaseDate: aDate,
      costPaise: rupeesToPaise(aCost),
      warrantyUntil: aWarranty,
      condition: aCondition,
      notes: '',
      createdAt: new Date().toISOString(),
    });
    notify(`સાધન ${id} અલગ એસેટ તરીકે નોંધાયું.`, 'success');
    setAssetModalOpen(false);
    setAName('');
    setACost('');
    bumpDataVersion();
  };

  const totalExpenses = expenses.reduce((s, e) => s + e.amountPaise, 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ReceiptIndianRupee size={22} color="var(--accent)" /> દુકાનનો ખર્ચ</h1>
          <p className="page-subtitle">કુલ ખર્ચ: <strong>{formatCurrencyStrict(totalExpenses, privacyMode)}</strong> • સાધનો અને મશીનરી અલગથી નોંધાયેલ</p>
        </div>
        {tab === 'expenses' ? (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={18} /> નવો ખર્ચ ઉમેરો</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setAssetModalOpen(true)}><Plus size={18} /> નવું સાધન / મશીન</button>
        )}
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'expenses' ? 'active' : ''}`} onClick={() => setTab('expenses')}>દુકાનના ખર્ચ ({expenses.length})</button>
        <button type="button" className={`tab-btn ${tab === 'assets' ? 'active' : ''}`} onClick={() => setTab('assets')}>
          <Wrench size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />વર્કશોપ સાધનો / એસેટ ({assets.length})
        </button>
      </div>

      {tab === 'expenses' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>ID</th><th>તારીખ</th><th>કેટેગરી</th><th>વિગત</th><th>પદ્ધતિ</th><th className="text-right">રકમ</th></tr></thead>
            <tbody>
              {expenses.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted">હજી કોઈ ખર્ચ નોંધાયેલ નથી.</td></tr>
              ) : (
                expenses.map((e) => (
                  <tr key={e.id}>
                    <td><strong>{e.id}</strong></td>
                    <td>{formatDateDDMMYYYY(e.date)}</td>
                    <td><span className="badge badge-amber">{e.category}</span></td>
                    <td>{e.description}</td>
                    <td>{e.paymentMode}</td>
                    <td className="text-right num text-danger" style={{ fontWeight: 700 }}>{formatCurrencyStrict(e.amountPaise, privacyMode)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>ID</th><th>સાધન / મશીન</th><th>કેટેગરી</th><th>ખરીદી તારીખ</th><th className="text-right">કિંમત</th><th>હાલત</th><th /></tr></thead>
            <tbody>
              {assets.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted">કોઈ સાધન નોંધાયેલ નથી.</td></tr>
              ) : (
                assets.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.id}</strong></td>
                    <td style={{ fontWeight: 600 }}>{a.name}</td>
                    <td>{a.category}</td>
                    <td>{formatDateDDMMYYYY(a.purchaseDate)}</td>
                    <td className="text-right num">{formatCurrency(a.costPaise, privacyMode, 'સેટ નથી')}</td>
                    <td><span className="badge badge-blue">{a.condition}</span></td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={async () => {
                          const db = await getDB();
                          await db.delete('assets', a.id);
                          bumpDataVersion();
                        }}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="નવો દુકાન ખર્ચ નોંધો"
        size="md"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button><button type="button" className="btn btn-primary" onClick={handleAddExpense}>સાચવો</button></>}
      >
        <div className="form-grid">
          <div className="field"><label>તારીખ</label><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="field">
            <label>કેટેગરી</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="field"><label>રકમ (₹) <span className="req">*</span></label><input className="input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div className="field">
            <label>ચુકવણી પદ્ધતિ</label>
            <select className="select" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.filter((m) => m !== 'ઉધાર').map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="field span-full"><label>ખર્ચનું વર્ણન</label><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="field span-full"><label>બિલનો ફોટો</label><PhotoPicker value={photo} onChange={setPhoto} /></div>
          <div className="field span-full"><label>નોંધ</label><textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
      </Modal>

      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title="નવું વર્કશોપ સાધન / મશીનરી (Asset)"
        size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setAssetModalOpen(false)}>રદ કરો</button><button type="button" className="btn btn-primary" onClick={handleAddAsset}>સાચવો</button></>}
      >
        <div className="field" style={{ marginBottom: 10 }}><label>સાધનનું નામ <span className="req">*</span></label><input className="input" value={aName} onChange={(e) => setAName(e.target.value)} placeholder="દા.ત. એર કોમ્પ્રેસર" /></div>
        <div className="field" style={{ marginBottom: 10 }}><label>કેટેગરી</label><input className="input" value={aCat} onChange={(e) => setACat(e.target.value)} /></div>
        <div className="field" style={{ marginBottom: 10 }}><label>ખરીદી તારીખ</label><input className="input" type="date" value={aDate} onChange={(e) => setADate(e.target.value)} /></div>
        <div className="field" style={{ marginBottom: 10 }}><label>કિંમત (₹)</label><input className="input" type="number" value={aCost} onChange={(e) => setACost(e.target.value)} /></div>
        <div className="field" style={{ marginBottom: 10 }}><label>વોરંટી તારીખ સુધી</label><input className="input" type="date" value={aWarranty} onChange={(e) => setAWarranty(e.target.value)} /></div>
        <div className="field"><label>હાલત</label><input className="input" value={aCondition} onChange={(e) => setACondition(e.target.value)} /></div>
      </Modal>
    </div>
  );
};
