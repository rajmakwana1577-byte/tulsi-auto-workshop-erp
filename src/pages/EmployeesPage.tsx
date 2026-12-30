import React, { useCallback, useEffect, useState } from 'react';
import { UserCog, Plus, Edit3, CalendarCheck, Wallet, Download } from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { paymentModeToAccountId, recordPayment } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { PAYMENT_MODES } from '../data/catalogs';
import type { AttendanceRecord, Employee, JobCard, PaymentMode } from '../types/erp';
import { formatCurrency, formatCurrencyStrict, getTodayISO, paiseToInputString, rupeesToPaise, rupeesToPaiseZero } from '../utils/format';
import { Modal } from '../components/ui/Modal';

export const EmployeesPage: React.FC = () => {
  const { privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [tab, setTab] = useState<'list' | 'attendance' | 'reports'>('list');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    role: 'મિકેનિક',
    mechanicCategory: '',
    joinDate: getTodayISO(),
    monthlySalary: '',
    dailyWage: '',
    commissionRate: '',
    notes: '',
  });
  const [attDate, setAttDate] = useState(getTodayISO());
  const [payEmp, setPayEmp] = useState<Employee | null>(null);
  const [payType, setPayType] = useState<'salary' | 'staff_advance'>('salary');
  const [payAmt, setPayAmt] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('રોકડ');

  const load = useCallback(async () => {
    const db = await getDB();
    const [e, a, j] = await Promise.all([
      db.getAll('employees'),
      db.getAll('attendance'),
      db.getAll('jobCards'),
    ]);
    setEmployees(e);
    setAttendance(a);
    setJobs(j);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const handleSave = async () => {
    if (!form.name.trim()) { notify('કર્મચારીનું નામ દાખલ કરો.', 'error'); return; }
    const db = await getDB();
    const now = new Date().toISOString();
    const rec: Employee = {
      id: editing ? editing.id : await nextSequentialId('employee', 'EMP', 4),
      name: form.name.trim(),
      mobile: form.mobile.trim(),
      role: form.role.trim(),
      mechanicCategory: form.mechanicCategory.trim(),
      joinDate: form.joinDate || getTodayISO(),
      monthlySalaryPaise: rupeesToPaise(form.monthlySalary), // Blank by default
      dailyWagePaise: rupeesToPaise(form.dailyWage), // Blank by default
      commissionRatePercent: form.commissionRate !== '' ? Number(form.commissionRate) : null, // Blank by default
      advanceBalancePaise: editing ? editing.advanceBalancePaise : 0,
      salaryPaidTotalPaise: editing ? editing.salaryPaidTotalPaise : 0,
      notes: form.notes.trim(),
      active: true,
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
    };
    await db.put('employees', rec);
    notify(editing ? 'કર્મચારી માહિતી અપડેટ થઈ.' : `કર્મચારી ${rec.id} ઉમેરાયા.`, 'success');
    setModalOpen(false);
    bumpDataVersion();
  };

  const setAttendanceStatus = async (empId: string, status: AttendanceRecord['status']) => {
    const db = await getDB();
    const id = `${empId}_${attDate}`;
    await db.put('attendance', { id, employeeId: empId, date: attDate, status, note: '' });
    bumpDataVersion();
  };

  const handlePayStaff = async () => {
    if (!payEmp) return;
    const amt = rupeesToPaiseZero(payAmt);
    if (amt <= 0) { notify('માન્ય રકમ દાખલ કરો.', 'error'); return; }
    const db = await getDB();
    await recordPayment({
      date: getTodayISO(),
      direction: 'out',
      category: payType,
      partyType: 'employee',
      partyId: payEmp.id,
      partyName: payEmp.name,
      invoiceId: null,
      purchaseId: null,
      jobCardId: null,
      amountPaise: amt,
      paymentMode: payMode,
      accountId: paymentModeToAccountId(payMode),
      referenceNumber: '',
      notes: payType === 'salary' ? 'પગાર ચુકવણી' : 'કર્મચારી એડવાન્સ',
    });
    await db.put('employees', {
      ...payEmp,
      advanceBalancePaise: payType === 'staff_advance' ? payEmp.advanceBalancePaise + amt : payEmp.advanceBalancePaise,
      salaryPaidTotalPaise: payType === 'salary' ? payEmp.salaryPaidTotalPaise + amt : payEmp.salaryPaidTotalPaise,
      updatedAt: new Date().toISOString(),
    });
    notify(`${payEmp.name} ને ${formatCurrencyStrict(amt)} ચુકવણી નોંધાઈ.`, 'success');
    setPayEmp(null);
    setPayAmt('');
    bumpDataVersion();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><UserCog size={22} color="var(--accent)" /> કર્મચારી વ્યવસ્થાપન</h1>
          <p className="page-subtitle">મિકેનિક અને સ્ટાફ, હાજરી, એડવાન્સ, પગાર અને કામગીરી રિપોર્ટ</p>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-success btn-sm"
            disabled={exporting}
            onClick={() =>
              downloadPdf({
                kind: 'table',
                title: 'કર્મચારી પગાર રિપોર્ટ',
                subtitle: `કુલ કર્મચારીઓ: ${employees.length}`,
                fileSlug: `Employee-Salary-${getTodayISO()}`,
                headers: ['ID', 'નામ', 'હોદ્દો', 'માસિક પગાર', 'એડવાન્સ', 'ચૂકવેલ પગાર'],
                rightAlignCols: [3, 4, 5],
                rows: employees.map((e) => [
                  e.id,
                  e.name,
                  e.role,
                  e.monthlySalaryPaise !== null ? formatCurrencyStrict(e.monthlySalaryPaise) : 'સેટ નથી',
                  formatCurrencyStrict(e.advanceBalancePaise),
                  formatCurrencyStrict(e.salaryPaidTotalPaise),
                ]),
              })
            }
          >
            <Download size={15} /> 📥 પગાર PDF
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', mobile: '', role: 'મિકેનિક', mechanicCategory: '', joinDate: getTodayISO(), monthlySalary: '', dailyWage: '', commissionRate: '', notes: '' });
              setModalOpen(true);
            }}
          >
            <Plus size={18} /> નવો કર્મચારી
          </button>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>યાદી ({employees.length})</button>
        <button type="button" className={`tab-btn ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>
          <CalendarCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />હાજરી
        </button>
        <button type="button" className={`tab-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>મિકેનિક કામગીરી</button>
      </div>

      {tab === 'list' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>ID</th><th>નામ / મોબાઇલ</th><th>હોદ્દો</th><th className="text-right">માસિક પગાર</th><th className="text-right">એડવાન્સ</th><th className="text-right">ચૂકવેલ પગાર</th><th /></tr>
            </thead>
            <tbody>
              {employees.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted">હજી કોઈ કર્મચારી ઉમેરેલ નથી.</td></tr>
              ) : (
                employees.map((e) => (
                  <tr key={e.id}>
                    <td><span className="badge badge-muted">{e.id}</span></td>
                    <td><div style={{ fontWeight: 700 }}>{e.name}</div><div className="field-hint">{e.mobile}</div></td>
                    <td>{e.role}{e.mechanicCategory ? ` (${e.mechanicCategory})` : ''}</td>
                    <td className="text-right num">{formatCurrency(e.monthlySalaryPaise, privacyMode, 'સેટ નથી')}</td>
                    <td className="text-right num text-warning">{formatCurrencyStrict(e.advanceBalancePaise, privacyMode)}</td>
                    <td className="text-right num text-success">{formatCurrencyStrict(e.salaryPaidTotalPaise, privacyMode)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-success-ghost btn-sm" onClick={() => { setPayEmp(e); setPayAmt(''); setPayType('salary'); }}>
                          <Wallet size={14} /> પગાર
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => {
                            setEditing(e);
                            setForm({
                              name: e.name, mobile: e.mobile, role: e.role, mechanicCategory: e.mechanicCategory,
                              joinDate: e.joinDate, monthlySalary: paiseToInputString(e.monthlySalaryPaise),
                              dailyWage: paiseToInputString(e.dailyWagePaise),
                              commissionRate: e.commissionRatePercent !== null ? String(e.commissionRatePercent) : '',
                              notes: e.notes,
                            });
                            setModalOpen(true);
                          }}
                        >
                          <Edit3 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="card">
          <div className="toolbar">
            <label style={{ fontWeight: 600 }}>તારીખ:</label>
            <input className="input" style={{ maxWidth: 180 }} type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
          </div>
          {employees.map((e) => {
            const rec = attendance.find((a) => a.employeeId === e.id && a.date === attDate);
            return (
              <div key={e.id} className="card-compact flex-between" style={{ marginBottom: 8 }}>
                <strong>{e.name}</strong>
                <div className="flex-row">
                  {([['present', 'હાજર'], ['half_day', 'અડધો દિવસ'], ['absent', 'ગેરહાજર'], ['leave', 'રજા']] as const).map(([st, lbl]) => (
                    <button
                      key={st}
                      type="button"
                      className={`btn btn-sm ${rec?.status === st ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setAttendanceStatus(e.id, st)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'reports' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>મિકેનિક</th><th className="text-right">કુલ જોબ</th><th className="text-right">પૂર્ણ જોબ</th><th className="text-right">મજૂરી આવક</th></tr></thead>
            <tbody>
              {employees.map((e) => {
                const myJobs = jobs.filter((j) => j.mechanicId === e.id);
                const done = myJobs.filter((j) => j.status === 'રિપેરિંગ પૂર્ણ' || j.status === 'ડિલિવરી માટે તૈયાર' || j.status === 'ડિલિવરી પૂર્ણ');
                const labourRev = done.reduce((s, j) => s + j.labour.reduce((ls, l) => ls + l.totalPaise, 0), 0);
                return (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 700 }}>{e.name}</td>
                    <td className="text-right num">{myJobs.length}</td>
                    <td className="text-right num text-success">{done.length}</td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(labourRev, privacyMode)}</td>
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
        title={editing ? `કર્મચારી ફેરફાર (${editing.id})` : 'નવો કર્મચારી ઉમેરો'}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field"><label>નામ <span className="req">*</span></label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="field"><label>મોબાઇલ નંબર</label><input className="input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
          <div className="field"><label>કામનો પ્રકાર</label><input className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></div>
          <div className="field"><label>મિકેનિક કેટેગરી</label><input className="input" value={form.mechanicCategory} onChange={(e) => setForm({ ...form, mechanicCategory: e.target.value })} placeholder="રિક્ષા / બાઈક / ઇલેક્ટ્રિકલ..." /></div>
          <div className="field"><label>જોડાયાની તારીખ</label><input className="input" type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} /></div>
          <div className="field"><label>માસિક પગાર (₹)</label><input className="input" type="number" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} placeholder="ખાલી (સેટ નથી)" /></div>
          <div className="field"><label>રોજની મજૂરી (₹)</label><input className="input" type="number" value={form.dailyWage} onChange={(e) => setForm({ ...form, dailyWage: e.target.value })} placeholder="ખાલી" /></div>
          <div className="field"><label>કમિશન (%)</label><input className="input" type="number" step="0.1" value={form.commissionRate} onChange={(e) => setForm({ ...form, commissionRate: e.target.value })} placeholder="ખાલી" /></div>
        </div>
      </Modal>

      {payEmp && (
        <Modal
          open={Boolean(payEmp)}
          onClose={() => setPayEmp(null)}
          title={`ચુકવણી — ${payEmp.name}`}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setPayEmp(null)}>રદ કરો</button>
              <button type="button" className="btn btn-primary" onClick={handlePayStaff}>ચુકવણી નોંધો</button>
            </>
          }
        >
          <div className="field" style={{ marginBottom: 10 }}>
            <label>પ્રકાર</label>
            <select className="select" value={payType} onChange={(e) => setPayType(e.target.value as typeof payType)}>
              <option value="salary">પગાર</option>
              <option value="staff_advance">એડવાન્સ</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>રકમ (₹)</label>
            <input className="input" type="number" min="1" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
          </div>
          <div className="field">
            <label>ચુકવણી પદ્ધતિ</label>
            <select className="select" value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)}>
              {PAYMENT_MODES.filter((m) => m !== 'ઉધાર').map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </Modal>
      )}
    </div>
  );
};
