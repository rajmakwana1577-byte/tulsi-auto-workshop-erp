import React, { useRef, useState } from 'react';
import {
  Settings,
  Save,
  Download,
  Upload,
  ShieldAlert,
  Smartphone,
  Sun,
  Moon,
  Lock,
  Trash2,
} from 'lucide-react';
import { clearTransactionalDataOnly, exportFullBackup, restoreFullBackup } from '../db/database';
import { useApp } from '../contexts/AppContext';
import { PAYMENT_MODES } from '../data/catalogs';
import type { PaymentMode, PrinterFormat, ShopSettings } from '../types/erp';
import { getTodayISO, hashPin } from '../utils/format';
import { validateGstin, validateMobileField } from '../utils/validation';
import { PhotoPicker } from '../components/ui/PhotoPicker';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, notify, bumpDataVersion, installPwa, canInstallPwa } = useApp();
  const [form, setForm] = useState<ShopSettings>({ ...settings });
  const [newPin, setNewPin] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSave = async () => {
    const mobErr = validateMobileField(form.mobile, false);
    if (mobErr) { notify(mobErr, 'error'); return; }
    const gstErr = validateGstin(form.gstin);
    if (gstErr) { notify(gstErr, 'error'); return; }

    let nextPinHash = form.appLockPinHash;
    let nextLockEnabled = form.appLockEnabled;
    if (newPin.trim()) {
      if (newPin.trim().length < 4) {
        notify('PIN ઓછામાં ઓછા 4 અંકનો હોવો જોઈએ.', 'error');
        return;
      }
      nextPinHash = await hashPin(newPin.trim());
      nextLockEnabled = true;
    }

    await updateSettings({ ...form, appLockEnabled: nextLockEnabled, appLockPinHash: nextPinHash });
    setNewPin('');
    notify('બિઝનેસ સેટિંગ્સ સફળતાપૂર્વક સાચવાઈ ગયા.', 'success');
  };

  const handleBackupDownload = async () => {
    try {
      const payload = await exportFullBackup();
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tulsi-auto-erp-backup-${getTodayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('સંપૂર્ણ JSON બેકઅપ (ફોટા સહિત) ડાઉનલોડ થયો!', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await restoreFullBackup(text);
      bumpDataVersion();
      notify(`બેકઅપ સફળતાપૂર્વક પુનઃસ્થાપિત થયો (${res.restoredStores} વિભાગો).`, 'success');
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
    e.target.value = '';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Settings size={22} color="var(--accent)" /> સેટિંગ્સ અને બેકઅપ</h1>
          <p className="page-subtitle">દુકાનની માહિતી, ટેક્સ, પ્રિન્ટર, થીમ, સુરક્ષા અને ઓફલાઈન બેકઅપ</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={installPwa}>
          <Smartphone size={17} /> {canInstallPwa ? '📲 એપ ઇન્સ્ટોલ કરો' : 'Android ઇન્સ્ટોલ માર્ગદર્શન'}
        </button>
      </div>

      <div className="alert-banner alert-info" style={{ marginBottom: 16 }}>
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>મહત્વની નોંધ:</strong> આપનો તમામ ગ્રાહક, સ્ટોક, બિલ અને હિસાબનો ડેટા ફક્ત આ મોબાઇલ / બ્રાઉઝરના લોકલ IndexedDB માં જ સંગ્રહિત રહે છે. તે આપમેળે અલગ-અલગ ફોન વચ્ચે સિંક થતો નથી કે જાહેર GitHub પર અપલોડ થતો નથી. નિયમિતપણે JSON બેકઅપ ડાઉનલોડ કરતા રહો.
        </span>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 12px' }}>દુકાનની ઓળખ અને બિલિંગ વિગતો</h3>
        <div className="form-grid">
          <div className="field"><label>દુકાનનું નામ (ગુજરાતી)</label><input className="input" value={form.shopNameGu} onChange={(e) => setForm({ ...form, shopNameGu: e.target.value })} /></div>
          <div className="field"><label>Shop Name (English)</label><input className="input" value={form.shopNameEn} onChange={(e) => setForm({ ...form, shopNameEn: e.target.value })} /></div>
          <div className="field"><label>માલિકનું નામ</label><input className="input" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} placeholder="મેન્યુઅલી દાખલ કરો" /></div>
          <div className="field"><label>દુકાન મોબાઇલ નંબર</label><input className="input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="ખાલી" /></div>
          <div className="field"><label>વૈકલ્પિક મોબાઇલ</label><input className="input" value={form.altMobile} onChange={(e) => setForm({ ...form, altMobile: e.target.value })} /></div>
          <div className="field"><label>શહેર / ગામ</label><input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div className="field span-full"><label>દુકાનનું સરનામું</label><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="field"><label>GSTIN</label><input className="input" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} placeholder="ખાલી (જો લાગુ હોય તો)" /></div>
          <div className="field"><label>રજીસ્ટ્રેશન નંબર</label><input className="input" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} /></div>
          <div className="field span-full">
            <label>બિઝનેસ લોગો</label>
            <PhotoPicker value={form.logoDataUrl} onChange={(url) => setForm({ ...form, logoDataUrl: url })} label="કસ્ટમ લોગો અપલોડ કરો" />
          </div>
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={form.gstEnabled} onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })} />
              <span>GST બિલિંગ ચાલુ રાખો (ફક્ત GSTIN સેટ કર્યા પછી)</span>
            </label>
          </div>
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={form.defaultTaxInclusive} onChange={(e) => setForm({ ...form, defaultTaxInclusive: e.target.checked })} />
              <span>ભાવમાં GST સમાવિષ્ટ (Inclusive Tax)</span>
            </label>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 12px' }}>પ્રીફિક્સ, પ્રિન્ટર, થીમ અને સુરક્ષા</h3>
        <div className="form-grid-3">
          <div className="field"><label>બિલ પ્રીફિક્સ</label><input className="input" value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })} /></div>
          <div className="field"><label>જોબ કાર્ડ પ્રીફિક્સ</label><input className="input" value={form.jobCardPrefix} onChange={(e) => setForm({ ...form, jobCardPrefix: e.target.value.toUpperCase() })} /></div>
          <div className="field"><label>ખરીદી પ્રીફિક્સ</label><input className="input" value={form.purchasePrefix} onChange={(e) => setForm({ ...form, purchasePrefix: e.target.value.toUpperCase() })} /></div>
          <div className="field">
            <label>ડિફોલ્ટ પ્રિન્ટર ફોર્મેટ</label>
            <select className="select" value={form.defaultPrinterFormat} onChange={(e) => setForm({ ...form, defaultPrinterFormat: e.target.value as PrinterFormat })}>
              <option value="a4">A4 PDF (Portrait)</option>
              <option value="a4_landscape">A4 Landscape</option>
              <option value="80mm">80mm થર્મલ રસીદ</option>
              <option value="58mm">58mm થર્મલ રસીદ</option>
            </select>
          </div>
          <div className="field">
            <label>ડિફોલ્ટ ચુકવણી પદ્ધતિ</label>
            <select className="select" value={form.defaultPaymentMode} onChange={(e) => setForm({ ...form, defaultPaymentMode: e.target.value as PaymentMode })}>
              {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="field">
            <label>થીમ (Theme)</label>
            <div className="flex-row">
              <button type="button" className={`btn btn-sm ${form.theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setForm({ ...form, theme: 'dark' })}><Moon size={14} /> ડાર્ક</button>
              <button type="button" className={`btn btn-sm ${form.theme === 'light' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setForm({ ...form, theme: 'light' })}><Sun size={14} /> લાઈટ</button>
            </div>
          </div>
          <div className="field span-full">
            <label><Lock size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />લોકલ એપ લોક PIN (ફક્ત ડિવાઇસ સુવિધા માટે)</label>
            <div className="flex-row">
              <input className="input" style={{ maxWidth: 200 }} type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} placeholder="4-6 અંકનો નવો PIN" />
              {form.appLockEnabled && (
                <button type="button" className="btn btn-danger-ghost btn-sm" onClick={() => setForm({ ...form, appLockEnabled: false, appLockPinHash: null })}>લોક બંધ કરો</button>
              )}
            </div>
          </div>
          <div className="field span-full">
            <label>બિલ નીચેની શરતો / નોંધ</label>
            <textarea className="textarea" value={form.termsAndConditions} onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })} placeholder="દા.ત. વેચેલો માલ પાછો લેવાશે નહીં." />
          </div>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 10px' }}>બેકઅપ અને રિસ્ટોર</h3>
        <div className="flex-row">
          <button type="button" className="btn btn-success" onClick={handleBackupDownload}>
            <Download size={16} /> સંપૂર્ણ JSON બેકઅપ ડાઉનલોડ
          </button>
          <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} onChange={handleRestoreFile} />
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> બેકઅપ ફાઇલથી રિસ્ટોર કરો
          </button>
          <button type="button" className="btn btn-danger-ghost" onClick={() => setResetOpen(true)}>
            <Trash2 size={16} /> વ્યવહાર ડેટા સાફ કરો (કેટલોગ રહેશે)
          </button>
        </div>
      </div>

      {/* Android Installation Guide */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 8px' }}>📲 Android માં એપ ઇન્સ્ટોલ કરવાની રીત</h3>
        <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.8 }}>
          <li>Google Chrome માં આ વેબસાઈટ ખોલો.</li>
          <li>ઉપર જમણી બાજુ <strong>⋮ (મેનૂ)</strong> પર ટેપ કરો.</li>
          <li><strong>"Add to Home screen"</strong> અથવા <strong>"Install app"</strong> પસંદ કરો.</li>
          <li>ઇન્સ્ટોલ થયા પછી તમારા ફોનમાં <strong>Tulsi Auto ERP</strong> એપ ઓફલાઈન પણ કામ કરશે અને ભવિષ્યના અપડેટ્સમાં આપનો IndexedDB ડેટા સુરક્ષિત રહેશે.</li>
        </ol>
      </div>

      <div className="sticky-save-bar">
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          <Save size={18} /> સેટિંગ્સ સાચવો
        </button>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="વ્યવહાર ડેટા સાફ કરશો?"
        message="આનાથી બધા ગ્રાહકો, વાહનો, જોબ કાર્ડ, બિલ, ખરીદી અને હિસાબ સાફ થઈ જશે. પૂર્વ-લોડ કરેલ સ્પેરપાર્ટ્સ, ઓઈલ, બેરિંગ અને મજૂરી કેટલોગ સુરક્ષિત રહેશે."
        confirmLabel="હા, સાફ કરો"
        onConfirm={async () => {
          await clearTransactionalDataOnly();
          setResetOpen(false);
          bumpDataVersion();
          notify('બધો વ્યવહાર ડેટા સાફ થયો. કેટલોગ સુરક્ષિત છે.', 'info');
        }}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
};
