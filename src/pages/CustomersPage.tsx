import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Phone,
  MessageCircle,
  Edit3,
  Trash2,
  Eye,
  Printer,
  Car,
  Wrench,
  FileText,
  Download,
} from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { computeCustomerOutstandingMap } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { CUSTOMER_TYPES } from '../data/catalogs';
import type { Customer, CustomerType, Invoice, JobCard, PaymentRecord, Vehicle } from '../types/erp';
import {
  buildPaymentReminderMessage,
  buildWhatsAppUrl,
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  getTodayISO,
  paiseToInputString,
  rupeesToPaise,
} from '../utils/format';
import { requireNonEmpty, validateMobileField } from '../utils/validation';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PrintModal, type PrintDocData } from '../components/print/PrintDocument';

const EMPTY_FORM = {
  name: '',
  mobile: '',
  altMobile: '',
  whatsapp: '',
  city: '',
  address: '',
  customerType: 'સામાન્ય ગ્રાહક' as CustomerType,
  creditLimit: '',
  openingBalance: '',
  registrationDate: getTodayISO(),
  notes: '',
};

export const CustomersPage: React.FC = () => {
  const { settings, privacyMode, dataVersion, bumpDataVersion, notify, setActivePage, setPendingJobId } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [outstandingMap, setOutstandingMap] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDocData | null>(null);

  const load = useCallback(async () => {
    const db = await getDB();
    const [c, v, j, inv, pay, out] = await Promise.all([
      db.getAll('customers'),
      db.getAll('vehicles'),
      db.getAll('jobCards'),
      db.getAll('invoices'),
      db.getAll('payments'),
      computeCustomerOutstandingMap(),
    ]);
    setCustomers(c.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setVehicles(v);
    setJobs(j);
    setInvoices(inv);
    setPayments(pay);
    setOutstandingMap(out);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (typeFilter && c.customerType !== typeFilter) return false;
      if (!q) return true;
      return `${c.id} ${c.name} ${c.mobile} ${c.whatsapp} ${c.city}`.toLowerCase().includes(q);
    });
  }, [customers, search, typeFilter]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, registrationDate: getTodayISO() });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      mobile: c.mobile,
      altMobile: c.altMobile,
      whatsapp: c.whatsapp,
      city: c.city,
      address: c.address,
      customerType: c.customerType,
      creditLimit: paiseToInputString(c.creditLimitPaise),
      openingBalance: paiseToInputString(c.openingBalancePaise),
      registrationDate: c.registrationDate,
      notes: c.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async () => {
    const errs: Record<string, string> = {};
    const nameErr = requireNonEmpty(form.name, 'ગ્રાહકનું પૂરું નામ');
    if (nameErr) errs.name = nameErr;
    const mobErr = validateMobileField(form.mobile, true);
    if (mobErr) errs.mobile = mobErr;
    const altErr = validateMobileField(form.altMobile, false);
    if (altErr) errs.altMobile = altErr;
    const waErr = validateMobileField(form.whatsapp, false);
    if (waErr) errs.whatsapp = waErr;
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const db = await getDB();
    const now = new Date().toISOString();
    const record: Customer = {
      id: editing ? editing.id : await nextSequentialId('customer', 'CUS', 4),
      name: form.name.trim(),
      mobile: form.mobile.trim(),
      altMobile: form.altMobile.trim(),
      whatsapp: form.whatsapp.trim() || form.mobile.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      customerType: form.customerType,
      creditLimitPaise: rupeesToPaise(form.creditLimit),
      openingBalancePaise: rupeesToPaise(form.openingBalance),
      registrationDate: form.registrationDate || getTodayISO(),
      notes: form.notes.trim(),
      createdAt: editing ? editing.createdAt : now,
      updatedAt: now,
    };
    await db.put('customers', record);
    notify(editing ? 'ગ્રાહકની માહિતી અપડેટ થઈ ગઈ.' : `નવો ગ્રાહક ${record.id} નોંધાયો.`, 'success');
    setModalOpen(false);
    bumpDataVersion();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const db = await getDB();
    await db.delete('customers', deleteTarget.id);
    notify('ગ્રાહક દૂર કરવામાં આવ્યો.', 'info');
    setDeleteTarget(null);
    if (detailCustomer?.id === deleteTarget.id) setDetailCustomer(null);
    bumpDataVersion();
  };

  const buildLedgerRows = (c: Customer) => {
    const entries: { date: string; ref: string; desc: string; debit: number; credit: number }[] = [];
    if (c.openingBalancePaise && c.openingBalancePaise > 0) {
      entries.push({ date: c.registrationDate, ref: 'OPEN', desc: 'શરૂઆતની બાકી રકમ', debit: c.openingBalancePaise, credit: 0 });
    }
    invoices
      .filter((i) => i.customerId === c.id && i.status !== 'cancelled')
      .forEach((i) => {
        entries.push({ date: i.date, ref: i.id, desc: `બિલ (${i.vehicleNumber || 'કાઉન્ટર'})`, debit: i.grandTotalPaise, credit: 0 });
      });
    payments
      .filter((p) => p.partyType === 'customer' && p.partyId === c.id)
      .forEach((p) => {
        if (p.direction === 'in') {
          entries.push({ date: p.date, ref: p.id, desc: `ચુકવણી મળી (${p.paymentMode})`, debit: 0, credit: p.amountPaise });
        } else if (p.category === 'customer_refund') {
          entries.push({ date: p.date, ref: p.id, desc: `રિફંડ (${p.paymentMode})`, debit: p.amountPaise, credit: 0 });
        }
      });
    entries.sort((a, b) => a.date.localeCompare(b.date));
    let bal = 0;
    return entries.map((e) => {
      bal += e.debit - e.credit;
      return { ...e, balance: bal };
    });
  };

  const totalDue = useMemo(
    () => Object.values(outstandingMap).reduce((s, v) => s + (v > 0 ? v : 0), 0),
    [outstandingMap]
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Users size={22} color="var(--accent)" /> ગ્રાહક નોંધણી</h1>
          <p className="page-subtitle">
            કુલ ગ્રાહકો: {customers.length} • કુલ બાકી ઉઘરાણી: <strong className="text-danger">{formatCurrencyStrict(totalDue, privacyMode)}</strong>
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={18} /> નવો ગ્રાહક ઉમેરો
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            type="text"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="નામ, મોબાઇલ, ID અથવા ગામ/શહેરથી શોધો..."
          />
        </div>
        <select className="select" style={{ maxWidth: 200 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">બધા પ્રકાર</option>
          {CUSTOMER_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          <Users size={42} opacity={0.4} />
          <div style={{ fontWeight: 700 }}>હજી કોઈ ગ્રાહક નોંધાયેલ નથી</div>
          <div className="field-hint">"નવો ગ્રાહક ઉમેરો" બટન પર ક્લિક કરીને શરૂઆત કરો.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>ગ્રાહકનું નામ</th>
                <th>મોબાઇલ</th>
                <th>પ્રકાર</th>
                <th>વાહનો</th>
                <th className="text-right">બાકી રકમ</th>
                <th className="text-right">ક્રિયાઓ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const due = outstandingMap[c.id] ?? 0;
                const vCount = vehicles.filter((v) => v.customerId === c.id).length;
                return (
                  <tr key={c.id}>
                    <td><span className="badge badge-muted">{c.id}</span></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.name}</div>
                      {c.city && <div className="field-hint">{c.city}</div>}
                    </td>
                    <td>
                      <div className="num">{c.mobile}</div>
                    </td>
                    <td><span className="badge badge-blue">{c.customerType}</span></td>
                    <td className="num">{vCount}</td>
                    <td className="text-right num">
                      <span className={due > 0 ? 'text-danger' : 'text-success'} style={{ fontWeight: 700 }}>
                        {formatCurrencyStrict(due, privacyMode)}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <a href={`tel:${c.mobile}`} className="btn-icon" title="કોલ કરો" aria-label="કોલ કરો">
                          <Phone size={15} color="var(--info)" />
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            c.whatsapp || c.mobile,
                            due > 0
                              ? buildPaymentReminderMessage(settings.shopNameGu, c.name, due)
                              : `${settings.shopNameGu} તરફથી નમસ્કાર ${c.name}!`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-icon"
                          title="WhatsApp સંદેશ"
                        >
                          <MessageCircle size={15} color="var(--success)" />
                        </a>
                        <button type="button" className="btn-icon" onClick={() => setDetailCustomer(c)} title="ખાતાવહી અને વિગત">
                          <Eye size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => openEdit(c)} title="ફેરફાર કરો">
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="btn-icon" onClick={() => setDeleteTarget(c)} title="દૂર કરો">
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `ગ્રાહક ફેરફાર (${editing.id})` : 'નવો ગ્રાહક ઉમેરો'}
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
            <label>ગ્રાહકનું પૂરું નામ <span className="req">*</span></label>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="દા.ત. રમેશભાઈ પટેલ" />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>
          <div className="field">
            <label>મોબાઇલ નંબર <span className="req">*</span></label>
            <input className="input" type="tel" maxLength={12} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="૧૦ અંકનો નંબર" />
            {errors.mobile && <span className="field-error">{errors.mobile}</span>}
          </div>
          <div className="field">
            <label>વૈકલ્પિક મોબાઇલ નંબર</label>
            <input className="input" type="tel" maxLength={12} value={form.altMobile} onChange={(e) => setForm({ ...form, altMobile: e.target.value })} />
            {errors.altMobile && <span className="field-error">{errors.altMobile}</span>}
          </div>
          <div className="field">
            <label>WhatsApp નંબર</label>
            <input className="input" type="tel" maxLength={12} value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="ખાલી રાખો તો મોબાઇલ નંબર લેવાશે" />
            {errors.whatsapp && <span className="field-error">{errors.whatsapp}</span>}
          </div>
          <div className="field">
            <label>ગ્રાહકનો પ્રકાર</label>
            <select className="select" value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value as CustomerType })}>
              {CUSTOMER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label>ગામ / શહેર</label>
            <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="field span-full">
            <label>સરનામું</label>
            <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="field">
            <label>ઉધાર મર્યાદા (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} placeholder="ખાલી રાખો" />
          </div>
          <div className="field">
            <label>શરૂઆતની બાકી રકમ (₹)</label>
            <input className="input" type="number" step="0.01" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: e.target.value })} placeholder="જો જૂની બાકી હોય તો જ લખો" />
          </div>
          <div className="field">
            <label>નોંધણી તારીખ</label>
            <input className="input" type="date" value={form.registrationDate} onChange={(e) => setForm({ ...form, registrationDate: e.target.value })} />
          </div>
          <div className="field span-full">
            <label>વિશેષ નોંધ</label>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Customer Detail / Ledger Modal */}
      {detailCustomer && (
        <Modal
          open={Boolean(detailCustomer)}
          onClose={() => setDetailCustomer(null)}
          title={`${detailCustomer.name} (${detailCustomer.id})`}
          size="xl"
          footer={
            <>
              <button
                type="button"
                className="btn btn-success btn-sm"
                disabled={exporting}
                onClick={() => {
                  const rows = buildLedgerRows(detailCustomer);
                  downloadPdf({
                    kind: 'ledger',
                    title: 'ગ્રાહકનું ખાતું',
                    subtitle: `${detailCustomer.name} (${detailCustomer.id}) • મો.: ${detailCustomer.mobile}`,
                    partyId: detailCustomer.id,
                    filePrefix: 'Customer-Ledger',
                    rows,
                  });
                }}
              >
                <Download size={15} /> 📥 PDF ડાઉનલોડ
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const rows = buildLedgerRows(detailCustomer);
                  setPrintDoc({
                    kind: 'ledger',
                    title: 'ગ્રાહકનું ખાતું',
                    subtitle: `${detailCustomer.name} (${detailCustomer.id}) • મો.: ${detailCustomer.mobile}`,
                    partyId: detailCustomer.id,
                    filePrefix: 'Customer-Ledger',
                    rows,
                  });
                }}
              >
                <Printer size={15} /> 🖨️ પ્રિન્ટ
              </button>
              <a
                href={buildWhatsAppUrl(
                  detailCustomer.whatsapp || detailCustomer.mobile,
                  buildPaymentReminderMessage(settings.shopNameGu, detailCustomer.name, Math.max(0, outstandingMap[detailCustomer.id] ?? 0))
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-success-ghost"
              >
                <MessageCircle size={16} /> WhatsApp યાદ
              </a>
              <button type="button" className="btn btn-primary" onClick={() => setDetailCustomer(null)}>બંધ કરો</button>
            </>
          }
        >
          <div className="kpi-grid" style={{ marginBottom: 14 }}>
            <div className="kpi-card">
              <div className="kpi-label">કુલ વાહનો <Car size={15} /></div>
              <div className="kpi-value">{vehicles.filter((v) => v.customerId === detailCustomer.id).length}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">જોબ કાર્ડ <Wrench size={15} /></div>
              <div className="kpi-value">{jobs.filter((j) => j.customerId === detailCustomer.id).length}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">કુલ બિલ <FileText size={15} /></div>
              <div className="kpi-value">{invoices.filter((i) => i.customerId === detailCustomer.id && i.status !== 'cancelled').length}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">બાકી રકમ</div>
              <div className="kpi-value text-danger">
                {formatCurrencyStrict(outstandingMap[detailCustomer.id] ?? 0, privacyMode)}
              </div>
            </div>
          </div>

          <h4 style={{ margin: '12px 0 8px' }}>વાહનો</h4>
          <div className="flex-row" style={{ marginBottom: 12 }}>
            {vehicles.filter((v) => v.customerId === detailCustomer.id).length === 0 ? (
              <span className="field-hint">કોઈ વાહન નોંધાયેલ નથી.</span>
            ) : (
              vehicles
                .filter((v) => v.customerId === detailCustomer.id)
                .map((v) => (
                  <span key={v.id} className="badge badge-orange">
                    {v.registrationNumber} — {v.brand} {v.model}
                  </span>
                ))
            )}
          </div>

          <h4 style={{ margin: '12px 0 8px' }}>સંપૂર્ણ ખાતાવહી (Ledger)</h4>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>તારીખ</th>
                  <th>સંદર્ભ</th>
                  <th>વિગત</th>
                  <th className="text-right">ઉધાર</th>
                  <th className="text-right">જમા</th>
                  <th className="text-right">બાકી</th>
                </tr>
              </thead>
              <tbody>
                {buildLedgerRows(detailCustomer).length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-muted">કોઈ વ્યવહાર નથી.</td></tr>
                ) : (
                  buildLedgerRows(detailCustomer).map((r, i) => (
                    <tr key={i}>
                      <td>{formatDateDDMMYYYY(r.date)}</td>
                      <td><span className="badge badge-muted">{r.ref}</span></td>
                      <td>{r.desc}</td>
                      <td className="text-right num">{r.debit ? formatCurrencyStrict(r.debit, privacyMode) : '—'}</td>
                      <td className="text-right num text-success">{r.credit ? formatCurrencyStrict(r.credit, privacyMode) : '—'}</td>
                      <td className="text-right num" style={{ fontWeight: 700 }}>{formatCurrencyStrict(r.balance, privacyMode)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <h4 style={{ margin: '14px 0 8px' }}>તાજેતરના જોબ કાર્ડ</h4>
          <div className="flex-row">
            {jobs.filter((j) => j.customerId === detailCustomer.id).map((j) => (
              <button
                key={j.id}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setPendingJobId(j.id);
                  setDetailCustomer(null);
                  setActivePage('job_cards');
                }}
              >
                {j.id} • {j.vehicleNumber} ({j.status})
              </button>
            ))}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ગ્રાહક દૂર કરો?"
        message={`શું તમે ખરેખર ${deleteTarget?.name} (${deleteTarget?.id}) ને દૂર કરવા માંગો છો?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <PrintModal open={Boolean(printDoc)} onClose={() => setPrintDoc(null)} doc={printDoc} />
    </div>
  );
};
