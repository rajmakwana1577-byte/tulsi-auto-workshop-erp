import React, { useCallback, useEffect, useState } from 'react';
import { History, Plus, MessageCircle, ShieldCheck } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { useApp } from '../contexts/AppContext';
import type { Customer, InventoryItem, JobCard, Supplier, Vehicle, WarrantyClaim } from '../types/erp';
import { buildServiceReminderMessage, buildWhatsAppUrl, formatDateDDMMYYYY, getTodayISO } from '../utils/format';
import { Modal } from '../components/ui/Modal';

export const ServiceHistoryPage: React.FC = () => {
  const { settings, dataVersion, bumpDataVersion, notify } = useApp();
  const [tab, setTab] = useState<'history' | 'reminders' | 'warranty'>('history');
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [wCustomerId, setWCustomerId] = useState('');
  const [wVehicleId, setWVehicleId] = useState('');
  const [wItemId, setWItemId] = useState('');
  const [wSupplierId, setWSupplierId] = useState('');
  const [wComplaint, setWComplaint] = useState('');

  const load = useCallback(async () => {
    const db = await getDB();
    const [j, v, c, it, s, w] = await Promise.all([
      db.getAll('jobCards'),
      db.getAll('vehicles'),
      db.getAll('customers'),
      db.getAll('inventory'),
      db.getAll('suppliers'),
      db.getAll('warrantyClaims'),
    ]);
    setJobs(j.sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate)));
    setVehicles(v);
    setCustomers(c);
    setItems(it);
    setSuppliers(s);
    setClaims(w.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const handleSaveClaim = async () => {
    if (!wCustomerId || !wVehicleId || !wItemId) { notify('ગ્રાહક, વાહન અને વસ્તુ પસંદ કરો.', 'error'); return; }
    const db = await getDB();
    const id = await nextSequentialId('warranty', 'WAR', 4);
    const it = items.find((x) => x.id === wItemId);
    const now = new Date().toISOString();
    await db.put('warrantyClaims', {
      id,
      date: getTodayISO(),
      customerId: wCustomerId,
      vehicleId: wVehicleId,
      jobCardId: null,
      invoiceId: null,
      itemId: wItemId,
      itemName: it?.name || '',
      supplierId: wSupplierId,
      complaint: wComplaint.trim(),
      supplierStatus: 'પેન્ડિંગ',
      replacementIssued: false,
      notes: '',
      createdAt: now,
      updatedAt: now,
    });
    notify(`વોરંટી ક્લેમ ${id} નોંધાયો.`, 'success');
    setModalOpen(false);
    setWComplaint('');
    bumpDataVersion();
  };

  const upcomingVehicles = vehicles.filter((v) => v.nextServiceDate || v.nextServiceKm);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><History size={22} color="var(--accent)" /> સર્વિસ હિસ્ટ્રી અને વોરંટી</h1>
          <p className="page-subtitle">વાહન મુજબ જૂની સર્વિસ, બદલેલા પાર્ટ્સ, ઓઈલ, વોરંટી ક્લેમ અને WhatsApp રિમાઇન્ડર</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> નવો વોરંટી ક્લેમ
        </button>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>સર્વિસ હિસ્ટ્રી ({jobs.length})</button>
        <button type="button" className={`tab-btn ${tab === 'reminders' ? 'active' : ''}`} onClick={() => setTab('reminders')}>આગામી સર્વિસ ({upcomingVehicles.length})</button>
        <button type="button" className={`tab-btn ${tab === 'warranty' ? 'active' : ''}`} onClick={() => setTab('warranty')}>
          <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />વોરંટી ક્લેમ ({claims.length})
        </button>
      </div>

      {tab === 'history' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>જોબ</th><th>તારીખ</th><th>વાહન</th><th>કિ.મી.</th><th>બદલેલા પાર્ટ્સ / ઓઈલ</th><th>મિકેનિક</th></tr></thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted">કોઈ સર્વિસ હિસ્ટ્રી નથી.</td></tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id}>
                    <td><strong>{j.id}</strong></td>
                    <td>{formatDateDDMMYYYY(j.arrivalDate)}</td>
                    <td><strong>{j.vehicleNumber}</strong><div className="field-hint">{j.customerName}</div></td>
                    <td className="num">{j.currentKm ?? '—'}</td>
                    <td>{j.parts.map((p) => p.itemName).join(', ') || '—'}</td>
                    <td>{j.mechanicName || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reminders' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>વાહન</th><th>ગ્રાહક</th><th>આગામી તારીખ</th><th>આગામી કિ.મી.</th><th className="text-right">સંદેશ</th></tr></thead>
            <tbody>
              {upcomingVehicles.length === 0 ? (
                <tr><td colSpan={5} className="text-center text-muted">કોઈ વાહન માટે આગામી સર્વિસ તારીખ મેન્યુઅલી સેટ કરેલ નથી.</td></tr>
              ) : (
                upcomingVehicles.map((v) => {
                  const c = customers.find((x) => x.id === v.customerId);
                  return (
                    <tr key={v.id}>
                      <td><strong>{v.registrationNumber}</strong><div className="field-hint">{v.brand} {v.model}</div></td>
                      <td>{c?.name || '—'}</td>
                      <td>{formatDateDDMMYYYY(v.nextServiceDate)}</td>
                      <td className="num">{v.nextServiceKm ?? '—'}</td>
                      <td className="text-right">
                        {c?.mobile && (
                          <a
                            href={buildWhatsAppUrl(c.whatsapp || c.mobile, buildServiceReminderMessage(settings.shopNameGu, c.name, v.registrationNumber, v.nextServiceDate, v.nextServiceKm))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-success-ghost btn-sm"
                          >
                            <MessageCircle size={14} /> WhatsApp
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'warranty' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>ID</th><th>તારીખ</th><th>વસ્તુ</th><th>ફરિયાદ</th><th>સપ્લાયર સ્થિતિ</th></tr></thead>
            <tbody>
              {claims.length === 0 ? (
                <tr><td colSpan={5} className="text-center text-muted">કોઈ વોરંટી ક્લેમ નથી.</td></tr>
              ) : (
                claims.map((w) => (
                  <tr key={w.id}>
                    <td><strong>{w.id}</strong></td>
                    <td>{formatDateDDMMYYYY(w.date)}</td>
                    <td>{w.itemName}</td>
                    <td>{w.complaint}</td>
                    <td>
                      <select
                        className="select"
                        style={{ minHeight: 34, padding: '4px 8px' }}
                        value={w.supplierStatus}
                        onChange={async (e) => {
                          const db = await getDB();
                          await db.put('warrantyClaims', { ...w, supplierStatus: e.target.value as WarrantyClaim['supplierStatus'], updatedAt: new Date().toISOString() });
                          bumpDataVersion();
                        }}
                      >
                        <option value="પેન્ડિંગ">પેન્ડિંગ</option>
                        <option value="મંજૂર">મંજૂર</option>
                        <option value="રિપ્લેસમેન્ટ મળ્યું">રિપ્લેસમેન્ટ મળ્યું</option>
                        <option value="નામંજૂર">નામંજૂર</option>
                      </select>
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
        title="નવો વોરંટી ક્લેમ"
        size="sm"
        footer={<><button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button><button type="button" className="btn btn-primary" onClick={handleSaveClaim}>સાચવો</button></>}
      >
        <div className="field" style={{ marginBottom: 10 }}>
          <label>ગ્રાહક</label>
          <select className="select" value={wCustomerId} onChange={(e) => { setWCustomerId(e.target.value); setWVehicleId(''); }}>
            <option value="">પસંદ કરો...</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 10 }}>
          <label>વાહન</label>
          <select className="select" value={wVehicleId} onChange={(e) => setWVehicleId(e.target.value)}>
            <option value="">પસંદ કરો...</option>
            {vehicles.filter((v) => !wCustomerId || v.customerId === wCustomerId).map((v) => <option key={v.id} value={v.id}>{v.registrationNumber}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 10 }}>
          <label>વસ્તુ</label>
          <select className="select" value={wItemId} onChange={(e) => setWItemId(e.target.value)}>
            <option value="">પસંદ કરો...</option>
            {items.slice(0, 200).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
        <div className="field" style={{ marginBottom: 10 }}>
          <label>સપ્લાયર</label>
          <select className="select" value={wSupplierId} onChange={(e) => setWSupplierId(e.target.value)}>
            <option value="">પસંદ કરો...</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="field"><label>ફરિયાદ</label><textarea className="textarea" value={wComplaint} onChange={(e) => setWComplaint(e.target.value)} /></div>
      </Modal>
    </div>
  );
};
