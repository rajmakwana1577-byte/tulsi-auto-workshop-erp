import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Car, Plus, Search, Edit3, Trash2, History, Wrench, MessageCircle } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { useApp } from '../contexts/AppContext';
import { FUEL_TYPES, VEHICLE_TYPES } from '../data/catalogs';
import type { Customer, FuelType, JobCard, Vehicle, VehicleBrandModel, VehicleType } from '../types/erp';
import {
  buildServiceReminderMessage,
  buildWhatsAppUrl,
  formatDateDDMMYYYY,
  formatNumberIN,
} from '../utils/format';
import { requireNonEmpty } from '../utils/validation';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { PhotoPicker } from '../components/ui/PhotoPicker';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const EMPTY_FORM = {
  customerId: '',
  registrationNumber: '',
  vehicleType: 'ઓટો રિક્ષા' as VehicleType,
  brand: '',
  model: '',
  manufacturingYear: '',
  engineCc: '',
  fuelType: 'CNG' as FuelType,
  bsStandard: '',
  engineNumber: '',
  chassisNumber: '',
  currentKm: '',
  lastServiceDate: '',
  nextServiceDate: '',
  nextServiceKm: '',
  photoDataUrl: null as string | null,
  notes: '',
};

export const VehiclesPage: React.FC = () => {
  const { settings, dataVersion, bumpDataVersion, notify, setActivePage, setPendingJobId } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [catalog, setCatalog] = useState<VehicleBrandModel[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [fuelFilter, setFuelFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [historyVehicle, setHistoryVehicle] = useState<Vehicle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);

  const load = useCallback(async () => {
    const db = await getDB();
    const [v, c, cat, j] = await Promise.all([
      db.getAll('vehicles'),
      db.getAll('customers'),
      db.getAll('vehicleCatalog'),
      db.getAll('jobCards'),
    ]);
    setVehicles(v.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCustomers(c);
    setCatalog(cat);
    setJobs(j);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const customerMap = useMemo(() => {
    const m: Record<string, Customer> = {};
    customers.forEach((c) => { m[c.id] = c; });
    return m;
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter && v.vehicleType !== typeFilter) return false;
      if (fuelFilter && v.fuelType !== fuelFilter) return false;
      if (!q) return true;
      const cust = customerMap[v.customerId];
      return `${v.id} ${v.registrationNumber} ${v.brand} ${v.model} ${cust?.name ?? ''} ${cust?.mobile ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [vehicles, search, typeFilter, fuelFilter, customerMap]);

  const brandOptions = useMemo(() => {
    const set = new Set<string>(catalog.map((c) => c.brand));
    return Array.from(set).sort();
  }, [catalog]);

  const modelSuggestions = useMemo(() => {
    if (!form.brand) return catalog.map((c) => c.model);
    return catalog.filter((c) => c.brand.toLowerCase() === form.brand.toLowerCase()).map((c) => c.model);
  }, [catalog, form.brand]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({
      customerId: v.customerId,
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      brand: v.brand,
      model: v.model,
      manufacturingYear: v.manufacturingYear,
      engineCc: v.engineCc,
      fuelType: v.fuelType,
      bsStandard: v.bsStandard,
      engineNumber: v.engineNumber,
      chassisNumber: v.chassisNumber,
      currentKm: v.currentKm !== null ? String(v.currentKm) : '',
      lastServiceDate: v.lastServiceDate,
      nextServiceDate: v.nextServiceDate,
      nextServiceKm: v.nextServiceKm !== null ? String(v.nextServiceKm) : '',
      photoDataUrl: v.photoDataUrl,
      notes: v.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async () => {
    const errs: Record<string, string> = {};
    if (!form.customerId) errs.customerId = 'કૃપા કરીને ગ્રાહક પસંદ કરો.';
    const regErr = requireNonEmpty(form.registrationNumber, 'વાહન નંબર');
    if (regErr) errs.registrationNumber = regErr;
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const db = await getDB();
    const now = new Date().toISOString();

    // Auto-add custom brand/model to editable catalog if new
    if (form.brand.trim() && form.model.trim()) {
      const exists = catalog.some(
        (c) => c.brand.toLowerCase() === form.brand.trim().toLowerCase() && c.model.toLowerCase() === form.model.trim().toLowerCase()
      );
      if (!exists) {
        await db.put('vehicleCatalog', {
          id: `VM-CUST-${Date.now()}`,
          vehicleClass: form.vehicleType.includes('રિક્ષા') ? 'three_wheeler' : form.vehicleType.includes('મોટર') || form.vehicleType.includes('સ્કૂટર') || form.vehicleType.includes('મોપેડ') ? 'two_wheeler' : 'other',
          brand: form.brand.trim(),
          model: form.model.trim(),
          isCustom: true,
        });
      }
    }

    const record: Vehicle = {
      id: editing ? editing.id : await nextSequentialId('vehicle', 'VEH', 4),
      customerId: form.customerId,
      registrationNumber: form.registrationNumber.trim().toUpperCase(),
      vehicleType: form.vehicleType,
      brand: form.brand.trim(),
      model: form.model.trim(),
      manufacturingYear: form.manufacturingYear.trim(),
      engineCc: form.engineCc.trim(),
      fuelType: form.fuelType,
      bsStandard: form.bsStandard.trim(),
      engineNumber: form.engineNumber.trim().toUpperCase(),
      chassisNumber: form.chassisNumber.trim().toUpperCase(),
      currentKm: form.currentKm ? Number(form.currentKm) : null,
      lastServiceDate: form.lastServiceDate,
      nextServiceDate: form.nextServiceDate,
      nextServiceKm: form.nextServiceKm ? Number(form.nextServiceKm) : null,
      photoDataUrl: form.photoDataUrl,
      notes: form.notes.trim(),
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
    };
    await db.put('vehicles', record);
    notify(editing ? 'વાહનની માહિતી અપડેટ થઈ ગઈ.' : `નવું વાહન ${record.registrationNumber} નોંધાયું.`, 'success');
    setModalOpen(false);
    bumpDataVersion();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const db = await getDB();
    await db.delete('vehicles', deleteTarget.id);
    notify('વાહન દૂર કરવામાં આવ્યું.', 'info');
    setDeleteTarget(null);
    bumpDataVersion();
  };

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: c.id,
        label: c.name,
        sublabel: c.mobile,
        keywords: `${c.id} ${c.city}`,
      })),
    [customers]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Car size={22} color="var(--accent)" /> વાહન નોંધણી</h1>
          <p className="page-subtitle">કુલ નોંધાયેલા વાહનો: {vehicles.length} • રજી. નંબર અથવા ગ્રાહક મોબાઇલથી શોધો</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={18} /> નવું વાહન ઉમેરો
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="વાહન નંબર (GJ...), મોડેલ, ગ્રાહક નામ અથવા મોબાઇલ..."
          />
        </div>
        <select className="select" style={{ maxWidth: 180 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">બધા પ્રકાર</option>
          {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select" style={{ maxWidth: 140 }} value={fuelFilter} onChange={(e) => setFuelFilter(e.target.value)}>
          <option value="">બધા ફ્યુઅલ</option>
          {FUEL_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Car size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>કોઈ વાહન નોંધાયેલ નથી</div>
          <div className="field-hint">પહેલા ગ્રાહક ઉમેરો અને ત્યારબાદ તેનું વાહન નોંધો.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>વાહન નંબર</th>
                <th>ગ્રાહક</th>
                <th>પ્રકાર / ફ્યુઅલ</th>
                <th>કંપની / મોડેલ</th>
                <th className="text-right">કિ.મી.</th>
                <th>આગામી સર્વિસ</th>
                <th className="text-right">ક્રિયાઓ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => {
                const cust = customerMap[v.customerId];
                return (
                  <tr key={v.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {v.photoDataUrl && (
                          <img src={v.photoDataUrl} alt="" style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }} />
                        )}
                        <div>
                          <div style={{ fontWeight: 800, letterSpacing: '0.02em' }}>{v.registrationNumber}</div>
                          <div className="field-hint">{v.id}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{cust?.name || '—'}</div>
                      <div className="field-hint num">{cust?.mobile || ''}</div>
                    </td>
                    <td>
                      <div className="flex-row" style={{ gap: 4 }}>
                        <span className="badge badge-blue">{v.vehicleType}</span>
                        <span className={`badge ${v.fuelType === 'CNG' || v.fuelType === 'LPG' ? 'badge-green' : v.fuelType === 'ડીઝલ' ? 'badge-amber' : 'badge-muted'}`}>
                          {v.fuelType}
                        </span>
                      </div>
                    </td>
                    <td>{`${v.brand} ${v.model}`.trim() || '—'}</td>
                    <td className="text-right num">{v.currentKm !== null ? formatNumberIN(v.currentKm, 0) : '—'}</td>
                    <td>{formatDateDDMMYYYY(v.nextServiceDate)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        {cust?.mobile && (
                          <a
                            href={buildWhatsAppUrl(
                              cust.whatsapp || cust.mobile,
                              buildServiceReminderMessage(settings.shopNameGu, cust.name, v.registrationNumber, v.nextServiceDate, v.nextServiceKm)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-icon"
                            title="સર્વિસ WhatsApp યાદ"
                          >
                            <MessageCircle size={15} color="var(--success)" />
                          </a>
                        )}
                        <button type="button" className="btn-icon" onClick={() => setHistoryVehicle(v)} title="સર્વિસ હિસ્ટ્રી">
                          <History size={15} color="var(--info)" />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => openEdit(v)} title="ફેરફાર">
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(v)} title="દૂર કરો">
                          <Trash2 size={15} color="var(--danger)" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Vehicle Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `વાહન ફેરફાર (${editing.registrationNumber})` : 'નવું વાહન ઉમેરો'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field span-full">
            <label>ગ્રાહક <span className="req">*</span></label>
            <SearchableSelect
              options={customerOptions}
              value={form.customerId}
              onChange={(val) => setForm({ ...form, customerId: val })}
              placeholder="ગ્રાહક પસંદ કરો..."
              searchPlaceholder="નામ અથવા મોબાઇલથી શોધો..."
            />
            {errors.customerId && <span className="field-error">{errors.customerId}</span>}
          </div>
          <div className="field">
            <label>વાહન નંબર <span className="req">*</span></label>
            <input
              className="input"
              value={form.registrationNumber}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })}
              placeholder="દા.ત. GJ-03-AB-1234"
            />
            {errors.registrationNumber && <span className="field-error">{errors.registrationNumber}</span>}
          </div>
          <div className="field">
            <label>વાહનનો પ્રકાર</label>
            <select className="select" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value as VehicleType })}>
              {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label>કંપની (Brand)</label>
            <input
              className="input"
              list="brand-suggestions"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Bajaj, Hero, Honda..."
            />
            <datalist id="brand-suggestions">
              {brandOptions.map((b) => <option key={b} value={b} />)}
            </datalist>
          </div>
          <div className="field">
            <label>મોડેલ (Model)</label>
            <input
              className="input"
              list="model-suggestions"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="RE, Maxima, Splendor, Activa..."
            />
            <datalist id="model-suggestions">
              {modelSuggestions.map((m) => <option key={m} value={m} />)}
            </datalist>
          </div>
          <div className="field">
            <label>ફ્યુઅલ પ્રકાર</label>
            <select className="select" value={form.fuelType} onChange={(e) => setForm({ ...form, fuelType: e.target.value as FuelType })}>
              {FUEL_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="field">
            <label>મેન્યુફેક્ચરિંગ વર્ષ</label>
            <input className="input" maxLength={4} value={form.manufacturingYear} onChange={(e) => setForm({ ...form, manufacturingYear: e.target.value.replace(/\D/g, '') })} placeholder="દા.ત. 2022" />
          </div>
          <div className="field">
            <label>એન્જિન CC</label>
            <input className="input" value={form.engineCc} onChange={(e) => setForm({ ...form, engineCc: e.target.value })} placeholder="દા.ત. 125, 200" />
          </div>
          <div className="field">
            <label>BS સ્ટાન્ડર્ડ</label>
            <select className="select" value={form.bsStandard} onChange={(e) => setForm({ ...form, bsStandard: e.target.value })}>
              <option value="">પસંદ કરો</option>
              <option value="BS3">BS3</option>
              <option value="BS4">BS4</option>
              <option value="BS6">BS6</option>
              <option value="BS6 Phase 2">BS6 Phase 2</option>
            </select>
          </div>
          <div className="field">
            <label>એન્જિન નંબર</label>
            <input className="input" value={form.engineNumber} onChange={(e) => setForm({ ...form, engineNumber: e.target.value })} />
          </div>
          <div className="field">
            <label>ચેસીસ નંબર</label>
            <input className="input" value={form.chassisNumber} onChange={(e) => setForm({ ...form, chassisNumber: e.target.value })} />
          </div>
          <div className="field">
            <label>હાલના કિલોમીટર</label>
            <input className="input" type="number" min="0" value={form.currentKm} onChange={(e) => setForm({ ...form, currentKm: e.target.value })} />
          </div>
          <div className="field">
            <label>છેલ્લી સર્વિસ તારીખ</label>
            <input className="input" type="date" value={form.lastServiceDate} onChange={(e) => setForm({ ...form, lastServiceDate: e.target.value })} />
          </div>
          <div className="field">
            <label>આગામી સર્વિસ તારીખ</label>
            <input className="input" type="date" value={form.nextServiceDate} onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })} />
          </div>
          <div className="field">
            <label>આગામી સર્વિસ કિલોમીટર</label>
            <input className="input" type="number" min="0" value={form.nextServiceKm} onChange={(e) => setForm({ ...form, nextServiceKm: e.target.value })} placeholder="મેન્યુઅલી દાખલ કરો" />
          </div>
          <div className="field span-full">
            <label>વાહનનો ફોટો</label>
            <PhotoPicker value={form.photoDataUrl} onChange={(url) => setForm({ ...form, photoDataUrl: url })} label="વાહન ફોટો ઉમેરો" />
          </div>
          <div className="field span-full">
            <label>નોંધ</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Vehicle Service History Modal */}
      {historyVehicle && (
        <Modal
          open={Boolean(historyVehicle)}
          onClose={() => setHistoryVehicle(null)}
          title={`સર્વિસ હિસ્ટ્રી — ${historyVehicle.registrationNumber}`}
          size="lg"
          footer={<button type="button" className="btn btn-primary" onClick={() => setHistoryVehicle(null)}>બંધ કરો</button>}
        >
          {jobs.filter((j) => j.vehicleId === historyVehicle.id).length === 0 ? (
            <div className="empty-state">
              <Wrench size={36} opacity={0.4} />
              <div>આ વાહન માટે હજી કોઈ જોબ કાર્ડ નથી.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {jobs
                .filter((j) => j.vehicleId === historyVehicle.id)
                .sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate))
                .map((j) => (
                  <div key={j.id} className="card-compact">
                    <div className="flex-between">
                      <strong>{j.id} — {formatDateDDMMYYYY(j.arrivalDate)}</strong>
                      <span className="badge badge-orange">{j.status}</span>
                    </div>
                    <div className="field-hint" style={{ marginTop: 4 }}>
                      કિ.મી.: {j.currentKm ?? '—'} • મિકેનિક: {j.mechanicName || '—'}
                    </div>
                    <div style={{ fontSize: '0.88rem', marginTop: 6 }}>ફરિયાદ: {j.complaint || '—'}</div>
                    <div style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPendingJobId(j.id);
                          setHistoryVehicle(null);
                          setActivePage('job_cards');
                        }}
                      >
                        જોબ કાર્ડ ખોલો
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="વાહન દૂર કરો?"
        message={`શું તમે ${deleteTarget?.registrationNumber} દૂર કરવા માંગો છો?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
