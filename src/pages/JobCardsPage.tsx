import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Plus,
  Search,
  Edit3,
  Printer,
  FileCheck2,
  ShieldAlert,
  CheckCircle2,
  PackageCheck,
  Trash2,
  Camera,
  Download,
} from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import {
  consumeJobCardPartOnce,
  convertJobCardToInvoice,
  releaseJobCardReservation,
  reserveJobCardPart,
} from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { JOB_STATUSES } from '../data/catalogs';
import type {
  Customer,
  Employee,
  InventoryItem,
  JobCard,
  JobCardLabourLine,
  JobCardPartLine,
  JobCardPhoto,
  JobStatus,
  LabourService,
  Vehicle,
} from '../types/erp';
import {
  calculateLineTax,
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  genLocalId,
  getNowTimeIST,
  getTodayISO,
  paiseToInputString,
  rupeesToPaiseZero,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { PhotoPicker } from '../components/ui/PhotoPicker';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

function makeEmptyJob(): Partial<JobCard> {
  return {
    customerId: '',
    vehicleId: '',
    arrivalDate: getTodayISO(),
    arrivalTime: getNowTimeIST(),
    currentKm: null,
    complaint: '',
    inspectionNote: '',
    repairDetails: '',
    mechanicId: '',
    mechanicName: '',
    status: 'વાહન આવેલ છે',
    estimatedPartsPaise: null,
    estimatedLabourPaise: null,
    estimatedTotalPaise: null,
    customerApproved: false,
    expectedDeliveryDate: '',
    actualDeliveryDate: '',
    vehicleCondition: '',
    parts: [],
    labour: [],
    revisedEstimates: [],
    photos: [],
    fuelSafetyCheck: {
      required: false,
      qualifiedTechnicianName: '',
      approvedComponentsNote: '',
      leakTestCompleted: false,
      visualInspectionCompleted: false,
      safetyCheckCompleted: false,
      checkedDate: '',
      remarks: '',
    },
    advancePaidPaise: 0,
    invoiceId: null,
    notes: '',
  };
}

export const JobCardsPage: React.FC = () => {
  const {
    settings,
    privacyMode,
    dataVersion,
    bumpDataVersion,
    notify,
    pendingJobId,
    setPendingJobId,
    setPendingInvoiceId,
    setActivePage,
  } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [services, setServices] = useState<LabourService[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'parts' | 'labour' | 'photos' | 'safety'>('details');
  const [editingJob, setEditingJob] = useState<JobCard | null>(null);
  const [draft, setDraft] = useState<Partial<JobCard>>(makeEmptyJob());
  const [partPickId, setPartPickId] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partRate, setPartRate] = useState('');
  const [partReserve, setPartReserve] = useState(true);
  const [partAdditional, setPartAdditional] = useState(false);
  const [srvPickId, setSrvPickId] = useState('');
  const [srvRate, setSrvRate] = useState('');
  const [srvAdditional, setSrvAdditional] = useState(false);
  const [revNote, setRevNote] = useState('');
  const [photoStage, setPhotoStage] = useState<JobCardPhoto['stage']>('before');
  const [photoCaption, setPhotoCaption] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const db = await getDB();
    const [j, c, v, inv, s, emp] = await Promise.all([
      db.getAll('jobCards'),
      db.getAll('customers'),
      db.getAll('vehicles'),
      db.getAll('inventory'),
      db.getAll('labourServices'),
      db.getAll('employees'),
    ]);
    setJobs(j.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCustomers(c);
    setVehicles(v);
    setInventory(inv);
    setServices(s);
    setEmployees(emp);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  useEffect(() => {
    if (pendingJobId && jobs.length > 0) {
      const target = jobs.find((j) => j.id === pendingJobId);
      if (target) {
        openEdit(target);
      }
      setPendingJobId(null);
    }
  }, [pendingJobId, jobs, setPendingJobId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (statusFilter && j.status !== statusFilter) return false;
      if (!q) return true;
      return `${j.id} ${j.customerName} ${j.vehicleNumber} ${j.complaint} ${j.mechanicName}`
        .toLowerCase()
        .includes(q);
    });
  }, [jobs, search, statusFilter]);

  const openNew = () => {
    setEditingJob(null);
    setDraft(makeEmptyJob());
    setActiveTab('details');
    setModalOpen(true);
  };

  const openEdit = (job: JobCard) => {
    setEditingJob(job);
    setDraft(JSON.parse(JSON.stringify(job)));
    setActiveTab('details');
    setModalOpen(true);
  };

  const customerVehicles = useMemo(
    () => vehicles.filter((v) => !draft.customerId || v.customerId === draft.customerId),
    [vehicles, draft.customerId]
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === draft.vehicleId),
    [vehicles, draft.vehicleId]
  );

  const requiresSafety =
    selectedVehicle?.fuelType === 'CNG' ||
    selectedVehicle?.fuelType === 'LPG' ||
    (draft.labour ?? []).some((l) => services.find((s) => s.id === l.serviceId)?.requiresSafetyCheck);

  const calcPartsTotal = (parts: JobCardPartLine[]) => parts.reduce((s, p) => s + p.totalPaise, 0);
  const calcLabourTotal = (labour: JobCardLabourLine[]) => labour.reduce((s, l) => s + l.totalPaise, 0);

  const handleAddPart = async () => {
    const item = inventory.find((i) => i.id === partPickId);
    if (!item) {
      notify('પહેલા સ્પેરપાર્ટ / ઓઈલ / બેરિંગ પસંદ કરો.', 'warning');
      return;
    }
    const qty = Number(partQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      notify('માન્ય જથ્થો દાખલ કરો.', 'warning');
      return;
    }
    const ratePaise = partRate !== '' ? rupeesToPaiseZero(partRate) : item.sellingRatePaise ?? 0;
    const gstRate = settings.gstEnabled ? item.gstRate ?? 0 : 0;
    const { taxPaise, totalPaise } = calculateLineTax(qty, ratePaise, 0, gstRate, settings.defaultTaxInclusive);
    const lineType: JobCardPartLine['lineType'] =
      item.category === 'oil_lubricant'
        ? 'oil'
        : item.category === 'bearing'
        ? 'bearing'
        : item.category === 'consumable'
        ? 'consumable'
        : 'spare_part';

    let reserved = false;
    if (partReserve && editingJob) {
      try {
        await reserveJobCardPart(editingJob.id, item.id, qty);
        reserved = true;
        notify(`${item.name} નો ${qty} ${item.unit} સ્ટોક રિઝર્વ થયો.`, 'info');
      } catch (err) {
        notify((err as Error).message, 'error');
        return;
      }
    }

    const line: JobCardPartLine = {
      id: genLocalId('JP'),
      itemId: item.id,
      itemName: item.name,
      partNumber: item.partNumber || item.bearingNumber || '',
      lineType,
      quantity: qty,
      unit: item.unit,
      ratePaise,
      discountPaise: 0,
      gstRate,
      taxPaise,
      totalPaise,
      reserved,
      consumed: false,
      costAtConsumptionPaise: null,
      isAdditionalApproved: partAdditional,
      warrantyInfo: item.warrantyInfo,
    };
    const nextParts = [...(draft.parts ?? []), line];
    setDraft((prev) => ({
      ...prev,
      parts: nextParts,
      estimatedPartsPaise: calcPartsTotal(nextParts),
      estimatedTotalPaise: calcPartsTotal(nextParts) + calcLabourTotal(prev.labour ?? []),
    }));
    setPartPickId('');
    setPartQty('1');
    setPartRate('');
    setPartAdditional(false);
    if (reserved) bumpDataVersion();
  };

  const handleRemovePart = async (line: JobCardPartLine) => {
    if (line.consumed) {
      notify('વપરાઈ ચૂકેલ પાર્ટ દૂર કરી શકાતો નથી. તેના બદલે સેલ્સ રિટર્ન વાપરો.', 'warning');
      return;
    }
    if (line.reserved && editingJob) {
      await releaseJobCardReservation(editingJob.id, line.itemId, line.quantity);
      bumpDataVersion();
    }
    const nextParts = (draft.parts ?? []).filter((p) => p.id !== line.id);
    setDraft((prev) => ({
      ...prev,
      parts: nextParts,
      estimatedPartsPaise: calcPartsTotal(nextParts),
      estimatedTotalPaise: calcPartsTotal(nextParts) + calcLabourTotal(prev.labour ?? []),
    }));
  };

  const handleConsumeNow = async (line: JobCardPartLine) => {
    if (!editingJob) {
      notify('પહેલા જોબ કાર્ડ સાચવો, પછી વપરાશ કન્ફર્મ કરો.', 'warning');
      return;
    }
    try {
      // Save draft first so line exists in DB
      const saved = await saveJobInternal(false);
      if (!saved) return;
      const updated = await consumeJobCardPartOnce(saved, line.id);
      setEditingJob(updated);
      setDraft(JSON.parse(JSON.stringify(updated)));
      notify(`${line.itemName} નો વપરાશ કન્ફર્મ થયો (સ્ટોક એક જ વાર ઘટ્યો).`, 'success');
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddLabour = () => {
    const srv = services.find((s) => s.id === srvPickId);
    if (!srv) {
      notify('પહેલા રિપેરિંગ મજૂરી સેવા પસંદ કરો.', 'warning');
      return;
    }
    const ratePaise = srvRate !== '' ? rupeesToPaiseZero(srvRate) : srv.standardRatePaise ?? 0;
    const line: JobCardLabourLine = {
      id: genLocalId('JL'),
      serviceId: srv.id,
      serviceName: srv.name,
      mechanicId: draft.mechanicId || '',
      ratePaise,
      discountPaise: 0,
      gstRate: 0,
      taxPaise: 0,
      totalPaise: ratePaise,
      commissionPaise: srv.mechanicCommissionPaise,
      warrantyPeriod: srv.warrantyPeriod,
      isAdditionalApproved: srvAdditional,
    };
    const nextLabour = [...(draft.labour ?? []), line];
    setDraft((prev) => ({
      ...prev,
      labour: nextLabour,
      estimatedLabourPaise: calcLabourTotal(nextLabour),
      estimatedTotalPaise: calcPartsTotal(prev.parts ?? []) + calcLabourTotal(nextLabour),
    }));
    setSrvPickId('');
    setSrvRate('');
    setSrvAdditional(false);
  };

  const handleAddRevisedEstimate = () => {
    const pTotal = calcPartsTotal(draft.parts ?? []);
    const lTotal = calcLabourTotal(draft.labour ?? []);
    const rev = {
      id: genLocalId('REV'),
      date: getTodayISO(),
      estimatedPartsPaise: pTotal,
      estimatedLabourPaise: lTotal,
      estimatedTotalPaise: pTotal + lTotal,
      customerApproved: Boolean(draft.customerApproved),
      note: revNote.trim() || 'સુધારેલો અંદાજ',
    };
    setDraft((prev) => ({
      ...prev,
      revisedEstimates: [...(prev.revisedEstimates ?? []), rev],
      estimatedPartsPaise: pTotal,
      estimatedLabourPaise: lTotal,
      estimatedTotalPaise: pTotal + lTotal,
    }));
    setRevNote('');
    notify('સુધારેલો અંદાજ ઉમેરાયો.', 'info');
  };

  const saveJobInternal = async (closeAfter = true): Promise<JobCard | null> => {
    if (!draft.customerId || !draft.vehicleId) {
      notify('કૃપા કરીને ગ્રાહક અને વાહન પસંદ કરો.', 'error');
      return null;
    }
    const db = await getDB();
    const cust = customers.find((c) => c.id === draft.customerId);
    const veh = vehicles.find((v) => v.id === draft.vehicleId);
    const emp = employees.find((e) => e.id === draft.mechanicId);
    const now = new Date().toISOString();
    const id = editingJob ? editingJob.id : await nextSequentialId('jobCard', settings.jobCardPrefix || 'JOB', 4);
    const pTotal = draft.estimatedPartsPaise ?? calcPartsTotal(draft.parts ?? []);
    const lTotal = draft.estimatedLabourPaise ?? calcLabourTotal(draft.labour ?? []);

    const record: JobCard = {
      id,
      customerId: draft.customerId,
      customerName: cust?.name || '',
      vehicleId: draft.vehicleId,
      vehicleNumber: veh?.registrationNumber || '',
      vehicleType: veh?.vehicleType || 'ઓટો રિક્ષા',
      arrivalDate: draft.arrivalDate || getTodayISO(),
      arrivalTime: draft.arrivalTime || getNowTimeIST(),
      currentKm: draft.currentKm ?? null,
      complaint: draft.complaint || '',
      inspectionNote: draft.inspectionNote || '',
      repairDetails: draft.repairDetails || '',
      mechanicId: draft.mechanicId || '',
      mechanicName: emp?.name || draft.mechanicName || '',
      status: (draft.status as JobStatus) || 'વાહન આવેલ છે',
      estimatedPartsPaise: pTotal || null,
      estimatedLabourPaise: lTotal || null,
      estimatedTotalPaise: pTotal + lTotal || null,
      customerApproved: Boolean(draft.customerApproved),
      expectedDeliveryDate: draft.expectedDeliveryDate || '',
      actualDeliveryDate: draft.status === 'ડિલિવરી પૂર્ણ' ? draft.actualDeliveryDate || getTodayISO() : draft.actualDeliveryDate || '',
      vehicleCondition: draft.vehicleCondition || '',
      parts: draft.parts ?? [],
      labour: draft.labour ?? [],
      revisedEstimates: draft.revisedEstimates ?? [],
      photos: draft.photos ?? [],
      fuelSafetyCheck: {
        required: Boolean(requiresSafety),
        qualifiedTechnicianName: draft.fuelSafetyCheck?.qualifiedTechnicianName || '',
        approvedComponentsNote: draft.fuelSafetyCheck?.approvedComponentsNote || '',
        leakTestCompleted: Boolean(draft.fuelSafetyCheck?.leakTestCompleted),
        visualInspectionCompleted: Boolean(draft.fuelSafetyCheck?.visualInspectionCompleted),
        safetyCheckCompleted: Boolean(draft.fuelSafetyCheck?.safetyCheckCompleted),
        checkedDate: draft.fuelSafetyCheck?.checkedDate || '',
        remarks: draft.fuelSafetyCheck?.remarks || '',
      },
      advancePaidPaise: draft.advancePaidPaise ?? 0,
      invoiceId: draft.invoiceId ?? null,
      notes: draft.notes || '',
      createdAt: editingJob ? editingJob.createdAt : now,
      updatedAt: now,
    };

    // If cancelled, release any remaining reserved stock
    if (record.status === 'રદ થયેલ') {
      for (const p of record.parts) {
        if (p.reserved && !p.consumed) {
          await releaseJobCardReservation(record.id, p.itemId, p.quantity);
          p.reserved = false;
        }
      }
    }

    // Update vehicle odometer if provided
    if (veh && record.currentKm && (!veh.currentKm || record.currentKm > veh.currentKm)) {
      await db.put('vehicles', {
        ...veh,
        currentKm: record.currentKm,
        lastServiceDate: record.status === 'ડિલિવરી પૂર્ણ' ? getTodayISO() : veh.lastServiceDate,
        updatedAt: now,
      });
    }

    await db.put('jobCards', record);
    bumpDataVersion();
    if (closeAfter) {
      notify(editingJob ? `જોબ કાર્ડ ${record.id} અપડેટ થયું.` : `નવું જોબ કાર્ડ ${record.id} બન્યું.`, 'success');
      setModalOpen(false);
    } else {
      setEditingJob(record);
    }
    return record;
  };

  const handleConvertToBill = async () => {
    setBusy(true);
    try {
      const saved = await saveJobInternal(false);
      if (!saved) return;
      if (saved.invoiceId) {
        notify(`આ જોબ કાર્ડનું બિલ ${saved.invoiceId} પહેલેથી બની ચૂક્યું છે.`, 'info');
        setPendingInvoiceId(saved.invoiceId);
        setModalOpen(false);
        setActivePage('billing');
        return;
      }
      const inv = await convertJobCardToInvoice(
        saved,
        settings.invoicePrefix || 'INV',
        settings.gstEnabled,
        settings.defaultTaxInclusive
      );
      notify(`બિલ ${inv.id} સફળતાપૂર્વક બની ગયું! (ડબલ સ્ટોક કપાત અટકાવેલ)`, 'success');
      bumpDataVersion();
      setPendingInvoiceId(inv.id);
      setModalOpen(false);
      setActivePage('billing');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const getStatusBadge = (s: JobStatus) => {
    if (s === 'ડિલિવરી પૂર્ણ') return 'badge-green';
    if (s === 'ડિલિવરી માટે તૈયાર' || s === 'રિપેરિંગ પૂર્ણ') return 'badge-blue';
    if (s === 'રદ થયેલ') return 'badge-red';
    if (s === 'પાર્ટ્સની રાહમાં' || s === 'ગ્રાહકની મંજૂરી બાકી') return 'badge-amber';
    return 'badge-orange';
  };

  const customerOpts = useMemo(() => customers.map((c) => ({ value: c.id, label: c.name, sublabel: c.mobile })), [customers]);
  const inventoryOpts = useMemo(
    () =>
      inventory.map((i) => ({
        value: i.id,
        label: i.name,
        sublabel: `${i.id}${i.partNumber ? ` • ${i.partNumber}` : ''} • સ્ટોક: ${i.isStockConfigured ? i.currentQty : 'સેટ નથી'} ${i.unit}`,
        keywords: `${i.brand} ${i.barcode} ${i.bearingNumber ?? ''} ${i.saeGrade ?? ''} ${i.subCategory}`,
      })),
    [inventory]
  );
  const serviceOpts = useMemo(
    () =>
      services.map((s) => ({
        value: s.id,
        label: s.name,
        sublabel: s.category,
        keywords: `${s.applicableVehicleType}`,
      })),
    [services]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Wrench size={22} color="var(--accent)" /> રિપેરિંગ જોબ કાર્ડ</h1>
          <p className="page-subtitle">કુલ જોબ કાર્ડ: {jobs.length} • સ્ટોક રિઝર્વેશન અને એક-જ-વાર કપાત સુરક્ષિત</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={18} /> નવું જોબ કાર્ડ
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="જોબ નં., વાહન નં., ગ્રાહક અથવા ફરિયાદથી શોધો..."
          />
        </div>
        <select className="select" style={{ maxWidth: 220 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">બધી સ્થિતિ</option>
          {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Wrench size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>હજી કોઈ જોબ કાર્ડ બનેલ નથી</div>
          <div className="field-hint">નવા વાહન રિપેરિંગ માટે "નવું જોબ કાર્ડ" પર ક્લિક કરો.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>જોબ નં.</th>
                <th>તારીખ</th>
                <th>વાહન / ગ્રાહક</th>
                <th>મિકેનિક</th>
                <th>સ્થિતિ</th>
                <th className="text-right">અંદાજ / કુલ</th>
                <th className="text-right">ક્રિયાઓ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j) => {
                const total = calcPartsTotal(j.parts) + calcLabourTotal(j.labour);
                return (
                  <tr key={j.id}>
                    <td>
                      <div style={{ fontWeight: 800 }}>{j.id}</div>
                      {j.invoiceId && <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>બિલ: {j.invoiceId}</span>}
                    </td>
                    <td>{formatDateDDMMYYYY(j.arrivalDate)}</td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{j.vehicleNumber}</div>
                      <div className="field-hint">{j.customerName} • {j.vehicleType}</div>
                    </td>
                    <td>{j.mechanicName || '—'}</td>
                    <td><span className={`badge ${getStatusBadge(j.status)}`}>{j.status}</span></td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatCurrencyStrict(total || j.estimatedTotalPaise || 0, privacyMode)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn-icon" disabled={exporting} onClick={() => downloadPdf({ kind: 'job_card', data: j })} title="📥 PDF ડાઉનલોડ">
                          <Download size={15} color="var(--success)" />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setPrintDoc({ kind: 'job_card', data: j })} title="જોબ કાર્ડ પ્રિવ્યૂ / પ્રિન્ટ">
                          <Printer size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => openEdit(j)} title="ખોલો / ફેરફાર">
                          <Edit3 size={15} color="var(--accent)" />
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

      {/* Job Card Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingJob ? `જોબ કાર્ડ — ${editingJob.id}` : 'નવું રિપેરિંગ જોબ કાર્ડ'}
        size="xl"
        footer={
          <>
            {editingJob && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={exporting}
                  onClick={() => downloadPdf({ kind: 'job_card', data: { ...(draft as JobCard), id: editingJob.id } })}
                >
                  <Download size={14} /> જોબ PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={exporting}
                  onClick={() => downloadPdf({ kind: 'job_card', data: { ...(draft as JobCard), id: editingJob.id }, isEstimate: true })}
                >
                  <Download size={14} /> અંદાજ PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={exporting}
                  onClick={() => downloadPdf({ kind: 'job_card', data: { ...(draft as JobCard), id: editingJob.id }, isDeliveryNote: true })}
                >
                  <Download size={14} /> ડિલિવરી PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPrintDoc({ kind: 'job_card', data: { ...(draft as JobCard), id: editingJob.id } })}
                >
                  <Printer size={14} /> પ્રિવ્યૂ / પ્રિન્ટ
                </button>
              </>
            )}
            <button type="button" className="btn btn-success" disabled={busy} onClick={handleConvertToBill}>
              <FileCheck2 size={16} /> {draft.invoiceId ? 'બિલ જુઓ' : 'બિલમાં ફેરવો'}
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => saveJobInternal(true)}>
              સાચવો
            </button>
          </>
        }
      >
        <div className="tabs">
          <button type="button" className={`tab-btn ${activeTab === 'details' ? 'active' : ''}`} onClick={() => setActiveTab('details')}>
            વિગત
          </button>
          <button type="button" className={`tab-btn ${activeTab === 'parts' ? 'active' : ''}`} onClick={() => setActiveTab('parts')}>
            પાર્ટ્સ / ઓઈલ / બેરિંગ ({draft.parts?.length ?? 0})
          </button>
          <button type="button" className={`tab-btn ${activeTab === 'labour' ? 'active' : ''}`} onClick={() => setActiveTab('labour')}>
            મજૂરી ({draft.labour?.length ?? 0})
          </button>
          <button type="button" className={`tab-btn ${activeTab === 'photos' ? 'active' : ''}`} onClick={() => setActiveTab('photos')}>
            ફોટા ({draft.photos?.length ?? 0})
          </button>
          {requiresSafety && (
            <button type="button" className={`tab-btn ${activeTab === 'safety' ? 'active' : ''}`} onClick={() => setActiveTab('safety')}>
              CNG/LPG સુરક્ષા
            </button>
          )}
        </div>

        {activeTab === 'details' && (
          <div className="form-grid">
            <div className="field">
              <label>ગ્રાહક <span className="req">*</span></label>
              <SearchableSelect
                options={customerOpts}
                value={draft.customerId || ''}
                onChange={(val) => setDraft({ ...draft, customerId: val, vehicleId: '' })}
                placeholder="ગ્રાહક પસંદ કરો..."
              />
            </div>
            <div className="field">
              <label>વાહન <span className="req">*</span></label>
              <select className="select" value={draft.vehicleId || ''} onChange={(e) => setDraft({ ...draft, vehicleId: e.target.value })}>
                <option value="">વાહન પસંદ કરો...</option>
                {customerVehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.registrationNumber} — {v.brand} {v.model} ({v.fuelType})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>જોબ કાર્ડ સ્થિતિ</label>
              <select className="select" value={draft.status || 'વાહન આવેલ છે'} onChange={(e) => setDraft({ ...draft, status: e.target.value as JobStatus })}>
                {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field">
              <label>જવાબદાર મિકેનિક</label>
              <select
                className="select"
                value={draft.mechanicId || ''}
                onChange={(e) => {
                  const emp = employees.find((m) => m.id === e.target.value);
                  setDraft({ ...draft, mechanicId: e.target.value, mechanicName: emp?.name || '' });
                }}
              >
                <option value="">મિકેનિક પસંદ કરો</option>
                {employees.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.mechanicCategory || m.role})</option>)}
              </select>
            </div>
            <div className="field">
              <label>વાહન આવ્યાની તારીખ</label>
              <input className="input" type="date" value={draft.arrivalDate || ''} onChange={(e) => setDraft({ ...draft, arrivalDate: e.target.value })} />
            </div>
            <div className="field">
              <label>વાહન આવ્યાનો સમય</label>
              <input className="input" type="time" value={draft.arrivalTime || ''} onChange={(e) => setDraft({ ...draft, arrivalTime: e.target.value })} />
            </div>
            <div className="field">
              <label>હાલના કિલોમીટર</label>
              <input className="input" type="number" min="0" value={draft.currentKm ?? ''} onChange={(e) => setDraft({ ...draft, currentKm: e.target.value ? Number(e.target.value) : null })} />
            </div>
            <div className="field">
              <label>અપેક્ષિત ડિલિવરી તારીખ</label>
              <input className="input" type="date" value={draft.expectedDeliveryDate || ''} onChange={(e) => setDraft({ ...draft, expectedDeliveryDate: e.target.value })} />
            </div>
            <div className="field span-full">
              <label>ગ્રાહકની ફરિયાદ</label>
              <textarea className="textarea" value={draft.complaint || ''} onChange={(e) => setDraft({ ...draft, complaint: e.target.value })} />
            </div>
            <div className="field span-full">
              <label>મિકેનિકની તપાસ</label>
              <textarea className="textarea" value={draft.inspectionNote || ''} onChange={(e) => setDraft({ ...draft, inspectionNote: e.target.value })} />
            </div>
            <div className="field span-full">
              <label>રિપેરિંગની વિગત</label>
              <textarea className="textarea" value={draft.repairDetails || ''} onChange={(e) => setDraft({ ...draft, repairDetails: e.target.value })} />
            </div>
            <div className="field">
              <label>વાહનની હાલત (સ્ક્રેચ / સામાન વગેરે)</label>
              <input className="input" value={draft.vehicleCondition || ''} onChange={(e) => setDraft({ ...draft, vehicleCondition: e.target.value })} />
            </div>
            <div className="field" style={{ justifyContent: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 18 }}>
                <input
                  type="checkbox"
                  checked={Boolean(draft.customerApproved)}
                  onChange={(e) => setDraft({ ...draft, customerApproved: e.target.checked })}
                />
                <span>ગ્રાહકની મંજૂરી મળી ગઈ છે</span>
              </label>
            </div>
            <div className="field span-full">
              <label>અંદાજિત કુલ ખર્ચ</label>
              <div className="card-compact flex-between">
                <span>પાર્ટ્સ: <strong>{formatCurrencyStrict(calcPartsTotal(draft.parts ?? []), privacyMode)}</strong></span>
                <span>મજૂરી: <strong>{formatCurrencyStrict(calcLabourTotal(draft.labour ?? []), privacyMode)}</strong></span>
                <span>કુલ: <strong className="text-accent">{formatCurrencyStrict(calcPartsTotal(draft.parts ?? []) + calcLabourTotal(draft.labour ?? []), privacyMode)}</strong></span>
              </div>
            </div>
            <div className="field span-full">
              <div className="flex-row">
                <input className="input" style={{ flex: 1 }} placeholder="સુધારેલા અંદાજની નોંધ..." value={revNote} onChange={(e) => setRevNote(e.target.value)} />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddRevisedEstimate}>સુધારેલો અંદાજ નોંધો</button>
              </div>
              {(draft.revisedEstimates?.length ?? 0) > 0 && (
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {draft.revisedEstimates?.map((r) => (
                    <div key={r.id} className="field-hint">
                      • {formatDateDDMMYYYY(r.date)}: {formatCurrencyStrict(r.estimatedTotalPaise, privacyMode)} — {r.note}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'parts' && (
          <div>
            <div className="card-compact" style={{ marginBottom: 14 }}>
              <div className="form-grid-3">
                <div className="field span-full">
                  <label>પાર્ટ / ઓઈલ / બેરિંગ પસંદ કરો</label>
                  <SearchableSelect
                    options={inventoryOpts}
                    value={partPickId}
                    onChange={(val) => {
                      setPartPickId(val);
                      const it = inventory.find((x) => x.id === val);
                      if (it) setPartRate(paiseToInputString(it.sellingRatePaise));
                    }}
                    placeholder="નામ, Part No., Bearing No. અથવા Barcode..."
                  />
                </div>
                <div className="field">
                  <label>જથ્થો</label>
                  <input className="input" type="number" step="0.01" min="0.01" value={partQty} onChange={(e) => setPartQty(e.target.value)} />
                </div>
                <div className="field">
                  <label>વેચાણ ભાવ (₹)</label>
                  <input className="input" type="number" step="0.01" min="0" value={partRate} onChange={(e) => setPartRate(e.target.value)} placeholder="મેન્યુઅલ ભાવ" />
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-primary" onClick={handleAddPart}>
                    <Plus size={16} /> ઉમેરો
                  </button>
                </div>
              </div>
              <div className="flex-row" style={{ marginTop: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
                  <input type="checkbox" checked={partReserve} onChange={(e) => setPartReserve(e.target.checked)} />
                  સ્ટોક રિઝર્વ કરો (સાચવેલા જોબ કાર્ડ પર)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem' }}>
                  <input type="checkbox" checked={partAdditional} onChange={(e) => setPartAdditional(e.target.checked)} />
                  ગ્રાહક મંજૂર વધારાનું કામ
                </label>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>વસ્તુ</th>
                    <th className="text-right">જથ્થો</th>
                    <th className="text-right">ભાવ</th>
                    <th className="text-right">કુલ</th>
                    <th>સ્ટોક સ્થિતિ</th>
                    <th className="text-right">ક્રિયા</th>
                  </tr>
                </thead>
                <tbody>
                  {(draft.parts ?? []).length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-muted">કોઈ પાર્ટ્સ ઉમેરેલ નથી.</td></tr>
                  ) : (
                    (draft.parts ?? []).map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{p.itemName}</div>
                          {p.isAdditionalApproved && <span className="badge badge-blue">વધારાનું મંજૂર</span>}
                        </td>
                        <td className="text-right num">{p.quantity} {p.unit}</td>
                        <td className="text-right num">{formatCurrencyStrict(p.ratePaise, privacyMode)}</td>
                        <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(p.totalPaise, privacyMode)}</td>
                        <td>
                          {p.consumed ? (
                            <span className="badge badge-green"><CheckCircle2 size={12} /> વપરાયેલ</span>
                          ) : p.reserved ? (
                            <span className="badge badge-amber">રિઝર્વ</span>
                          ) : (
                            <span className="badge badge-muted">ડ્રાફ્ટ</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                            {!p.consumed && editingJob && (
                              <button type="button" className="btn btn-success-ghost btn-sm" onClick={() => handleConsumeNow(p)}>
                                <PackageCheck size={14} /> વપરાશ કન્ફર્મ
                              </button>
                            )}
                            {!p.consumed && (
                              <button type="button" className="btn-icon" onClick={() => handleRemovePart(p)}>
                                <Trash2 size={14} color="var(--danger)" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'labour' && (
          <div>
            <div className="card-compact" style={{ marginBottom: 14 }}>
              <div className="form-grid-3">
                <div className="field span-full">
                  <label>રિપેરિંગ મજૂરી સેવા</label>
                  <SearchableSelect
                    options={serviceOpts}
                    value={srvPickId}
                    onChange={(val) => {
                      setSrvPickId(val);
                      const s = services.find((x) => x.id === val);
                      if (s) setSrvRate(paiseToInputString(s.standardRatePaise));
                    }}
                    placeholder="સર્વિસ શોધો (દા.ત. જનરલ સર્વિસ, ઓઈલ બદલવું)..."
                  />
                </div>
                <div className="field">
                  <label>મજૂરી ભાવ (₹ — નક્કી કરેલ)</label>
                  <input className="input" type="number" step="0.01" min="0" value={srvRate} onChange={(e) => setSrvRate(e.target.value)} placeholder="મેન્યુઅલ ભાવ" />
                </div>
                <div className="field" style={{ justifyContent: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18 }}>
                    <input type="checkbox" checked={srvAdditional} onChange={(e) => setSrvAdditional(e.target.checked)} />
                    <span>વધારાનું મંજૂર કામ</span>
                  </label>
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-primary" onClick={handleAddLabour}><Plus size={16} /> ઉમેરો</button>
                </div>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>મજૂરી સેવા</th>
                    <th className="text-right">રકમ</th>
                    <th className="text-right">ક્રિયા</th>
                  </tr>
                </thead>
                <tbody>
                  {(draft.labour ?? []).length === 0 ? (
                    <tr><td colSpan={3} className="text-center text-muted">કોઈ મજૂરી ઉમેરેલ નથી.</td></tr>
                  ) : (
                    (draft.labour ?? []).map((l) => (
                      <tr key={l.id}>
                        <td>{l.serviceName}</td>
                        <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(l.totalPaise, privacyMode)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => {
                              const next = (draft.labour ?? []).filter((x) => x.id !== l.id);
                              setDraft({ ...draft, labour: next });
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
          </div>
        )}

        {activeTab === 'photos' && (
          <div>
            <div className="card-compact" style={{ marginBottom: 14 }}>
              <div className="form-grid-3">
                <div className="field">
                  <label>ફોટો તબક્કો</label>
                  <select className="select" value={photoStage} onChange={(e) => setPhotoStage(e.target.value as JobCardPhoto['stage'])}>
                    <option value="before">પહેલાં (Before)</option>
                    <option value="after">પછી (After)</option>
                    <option value="damage">નુકસાન</option>
                    <option value="inspection">તપાસ</option>
                  </select>
                </div>
                <div className="field">
                  <label>નોંધ / કેપ્શન</label>
                  <input className="input" value={photoCaption} onChange={(e) => setPhotoCaption(e.target.value)} />
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <PhotoPicker
                    value={null}
                    label="ફોટો લો / ઉમેરો"
                    onChange={(url) => {
                      if (!url) return;
                      const p: JobCardPhoto = {
                        id: genLocalId('PH'),
                        stage: photoStage,
                        dataUrl: url,
                        caption: photoCaption,
                        capturedAt: new Date().toISOString(),
                      };
                      setDraft((prev) => ({ ...prev, photos: [...(prev.photos ?? []), p] }));
                      setPhotoCaption('');
                    }}
                  />
                </div>
              </div>
            </div>
            {(draft.photos ?? []).length === 0 ? (
              <div className="empty-state"><Camera size={32} opacity={0.4} /><div>કોઈ ફોટા ઉમેરેલ નથી.</div></div>
            ) : (
              <div className="grid-3">
                {(draft.photos ?? []).map((ph) => (
                  <div key={ph.id} className="card-compact">
                    <img src={ph.dataUrl} alt={ph.caption} style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 8 }} />
                    <div className="flex-between" style={{ marginTop: 6 }}>
                      <span className="badge badge-blue">
                        {ph.stage === 'before' ? 'પહેલાં' : ph.stage === 'after' ? 'પછી' : ph.stage === 'damage' ? 'નુકસાન' : 'તપાસ'}
                      </span>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => setDraft((prev) => ({ ...prev, photos: (prev.photos ?? []).filter((x) => x.id !== ph.id) }))}
                      >
                        <Trash2 size={14} color="var(--danger)" />
                      </button>
                    </div>
                    {ph.caption && <div className="field-hint" style={{ marginTop: 4 }}>{ph.caption}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'safety' && requiresSafety && (
          <div>
            <div className="alert-banner alert-warning" style={{ marginBottom: 14 }}>
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                CNG / LPG અને હાઈ-પ્રેશર ફ્યુઅલ સિસ્ટમ કામ માટે અધિકૃત ટેકનિશિયન અને સુરક્ષા ચકાસણીની વિગત નોંધવી જરૂરી છે. આ એપ આપમેળે વાહનને સુરક્ષિત જાહેર કરતી નથી.
              </span>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>અધિકૃત ટેકનિશિયનનું નામ</label>
                <input
                  className="input"
                  value={draft.fuelSafetyCheck?.qualifiedTechnicianName || ''}
                  onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, qualifiedTechnicianName: e.target.value } })}
                />
              </div>
              <div className="field">
                <label>તપાસ તારીખ</label>
                <input
                  className="input"
                  type="date"
                  value={draft.fuelSafetyCheck?.checkedDate || ''}
                  onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, checkedDate: e.target.value } })}
                />
              </div>
              <div className="field span-full">
                <label>મંજૂર કરેલ પાર્ટ્સ / કમ્પોનન્ટ નોંધ</label>
                <input
                  className="input"
                  value={draft.fuelSafetyCheck?.approvedComponentsNote || ''}
                  onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, approvedComponentsNote: e.target.value } })}
                />
              </div>
              <div className="field span-full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.fuelSafetyCheck?.leakTestCompleted)}
                    onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, leakTestCompleted: e.target.checked } })}
                  />
                  <span>લીક તપાસ પૂર્ણ કરેલ છે</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.fuelSafetyCheck?.visualInspectionCompleted)}
                    onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, visualInspectionCompleted: e.target.checked } })}
                  />
                  <span>વિઝ્યુઅલ તપાસ પૂર્ણ કરેલ છે</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.fuelSafetyCheck?.safetyCheckCompleted)}
                    onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, safetyCheckCompleted: e.target.checked } })}
                  />
                  <span>સુરક્ષા ચકાસણી પૂર્ણ (ટેકનિશિયન દ્વારા ચકાસેલ)</span>
                </label>
              </div>
              <div className="field span-full">
                <label>સુરક્ષા ટિપ્પણી</label>
                <textarea
                  className="textarea"
                  value={draft.fuelSafetyCheck?.remarks || ''}
                  onChange={(e) => setDraft({ ...draft, fuelSafetyCheck: { ...draft.fuelSafetyCheck!, remarks: e.target.value } })}
                />
              </div>
            </div>
          </div>
        )}
      </Modal>

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
