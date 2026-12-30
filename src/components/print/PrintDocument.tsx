import React, { useState } from 'react';
import { Printer, Share2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../contexts/AppContext';
import type { Invoice, JobCard, PaymentRecord, PrinterFormat, Purchase } from '../../types/erp';
import { buildWhatsAppUrl, formatCurrencyStrict, formatDateDDMMYYYY, formatNumberIN } from '../../utils/format';

export type PrintDocData =
  | { kind: 'invoice'; data: Invoice; isEstimate?: boolean }
  | { kind: 'job_card'; data: JobCard; isDeliveryNote?: boolean }
  | { kind: 'receipt'; data: PaymentRecord }
  | { kind: 'purchase'; data: Purchase }
  | { kind: 'ledger'; title: string; subtitle: string; rows: { date: string; ref: string; desc: string; debit: number; credit: number; balance: number }[] }
  | { kind: 'table'; title: string; subtitle: string; headers: string[]; rows: string[][] };

interface PrintModalProps {
  open: boolean;
  onClose: () => void;
  doc: PrintDocData | null;
}

export const PrintModal: React.FC<PrintModalProps> = ({ open, onClose, doc }) => {
  const { settings, notify } = useApp();
  const [format, setFormat] = useState<PrinterFormat>(settings.defaultPrinterFormat || 'a4');

  if (!doc) return null;

  const isThermal = format === '58mm' || format === '80mm';

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsAppShare = () => {
    if (doc.kind === 'invoice') {
      const inv = doc.data;
      const msg = `${settings.shopNameGu}\nબિલ નં.: ${inv.id}\nતારીખ: ${formatDateDDMMYYYY(inv.date)}\nગ્રાહક: ${inv.customerName}${inv.vehicleNumber ? `\nવાહન: ${inv.vehicleNumber}` : ''}\nકુલ રકમ: ${formatCurrencyStrict(inv.grandTotalPaise)}\nમળેલ રકમ: ${formatCurrencyStrict(inv.paidPaise)}\nબાકી રકમ: ${formatCurrencyStrict(inv.duePaise)}\nઆભાર!`;
      window.open(buildWhatsAppUrl(inv.customerMobile || '', msg), '_blank', 'noopener');
    } else if (doc.kind === 'receipt') {
      const p = doc.data;
      const msg = `${settings.shopNameGu}\nરસીદ નં.: ${p.id}\nતારીખ: ${formatDateDDMMYYYY(p.date)}\nપાર્ટી: ${p.partyName}\nરકમ: ${formatCurrencyStrict(p.amountPaise)}\nપદ્ધતિ: ${p.paymentMode}\nઆભાર!`;
      window.open(buildWhatsAppUrl('', msg), '_blank', 'noopener');
    } else {
      notify('પ્રિન્ટ / Save as PDF કરીને ફાઇલ શેર કરો.', 'info');
    }
  };

  const headerBlock = (docTitle: string) => (
    <div
      style={{
        borderBottom: '3px solid #f97316',
        paddingBottom: isThermal ? 6 : 12,
        marginBottom: isThermal ? 8 : 14,
        display: 'flex',
        flexDirection: isThermal ? 'column' : 'row',
        justifyContent: 'space-between',
        alignItems: isThermal ? 'center' : 'flex-start',
        textAlign: isThermal ? 'center' : 'left',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexDirection: isThermal ? 'column' : 'row' }}>
        {!isThermal && (
          <img
            src={settings.logoDataUrl || './logo.png'}
            alt="Logo"
            style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover' }}
          />
        )}
        <div>
          <div style={{ fontSize: isThermal ? '14px' : '20px', fontWeight: 800, color: '#111827' }}>
            {settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}
          </div>
          <div style={{ fontSize: isThermal ? '10px' : '12px', color: '#f97316', fontWeight: 700 }}>
            રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સ
          </div>
          {settings.address && (
            <div style={{ fontSize: isThermal ? '9px' : '11px', color: '#475569' }}>
              {settings.address} {settings.city}
            </div>
          )}
          {settings.mobile && (
            <div style={{ fontSize: isThermal ? '9px' : '11px', color: '#475569' }}>
              મો.: {settings.mobile} {settings.altMobile ? `/ ${settings.altMobile}` : ''}
            </div>
          )}
          {settings.gstin && (
            <div style={{ fontSize: isThermal ? '9px' : '11px', color: '#111827', fontWeight: 600 }}>
              GSTIN: {settings.gstin}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          background: '#111827',
          color: '#ffffff',
          padding: isThermal ? '3px 10px' : '6px 14px',
          borderRadius: 6,
          fontSize: isThermal ? '11px' : '13px',
          fontWeight: 700,
        }}
      >
        {docTitle}
      </div>
    </div>
  );

  const cellStyle: React.CSSProperties = {
    border: '1px solid #cbd5e1',
    padding: isThermal ? '3px 4px' : '6px 8px',
    fontSize: isThermal ? '9.5px' : '12px',
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="દસ્તાવેજ પ્રિવ્યૂ અને પ્રિન્ટ / PDF"
      size="xl"
      footer={
        <>
          <div style={{ display: 'flex', gap: 6, marginRight: 'auto' }}>
            {(['a4', '80mm', '58mm'] as PrinterFormat[]).map((f) => (
              <button
                key={f}
                type="button"
                className={`btn btn-sm ${format === f ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFormat(f)}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          {(doc.kind === 'invoice' || doc.kind === 'receipt') && (
            <button type="button" className="btn btn-success-ghost btn-sm" onClick={handleWhatsAppShare}>
              <Share2 size={15} />
              WhatsApp
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            બંધ કરો
          </button>
          <button type="button" className="btn btn-primary" onClick={handlePrint}>
            <Printer size={16} />
            પ્રિન્ટ / Save PDF
          </button>
        </>
      }
    >
      <div id="tulsi-print-root" className={`print-preview-wrap format-${format}`}>
        {doc.kind === 'invoice' && (
          <>
            {headerBlock(
              doc.isEstimate
                ? 'રિપેરિંગનો અંદાજ'
                : doc.data.isGstBill
                ? 'GST ટેક્સ બિલ'
                : doc.data.sourceType === 'counter_sale'
                ? 'સ્પેરપાર્ટ્સ વેચાણ બિલ'
                : 'ગ્રાહકનું બિલ'
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10, fontSize: isThermal ? '10px' : '12px' }}>
              <div>
                <div><strong>બિલ નં.:</strong> {doc.data.id}</div>
                <div><strong>તારીખ:</strong> {formatDateDDMMYYYY(doc.data.date)}</div>
                {doc.data.jobCardId && <div><strong>જોબ કાર્ડ:</strong> {doc.data.jobCardId}</div>}
              </div>
              <div style={{ textAlign: isThermal ? 'left' : 'right' }}>
                <div><strong>ગ્રાહક:</strong> {doc.data.customerName}</div>
                {doc.data.customerMobile && <div><strong>મો.:</strong> {doc.data.customerMobile}</div>}
                {doc.data.vehicleNumber && <div><strong>વાહન નં.:</strong> {doc.data.vehicleNumber}</div>}
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 10 }}>
              <thead>
                <tr style={{ background: '#111827', color: '#fff' }}>
                  <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'left' }}>વિગત</th>
                  <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'right' }}>જથ્થો</th>
                  <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'right' }}>ભાવ</th>
                  <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'right' }}>કુલ</th>
                </tr>
              </thead>
              <tbody>
                {doc.data.lines.map((l) => (
                  <tr key={l.id}>
                    <td style={cellStyle}>
                      <div style={{ fontWeight: 600 }}>{l.name}</div>
                      {l.partNumber && <div style={{ fontSize: '0.8em', color: '#475569' }}>{l.partNumber}</div>}
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatNumberIN(l.quantity)} {l.unit}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.ratePaise)}</td>
                    <td style={{ ...cellStyle, textAlign: 'right', fontWeight: 700 }}>{formatCurrencyStrict(l.lineTotalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ width: isThermal ? '100%' : 270, fontSize: isThermal ? '10.5px' : '12.5px' }}>
                {doc.data.sparePartsTotalPaise > 0 && <Row k="સ્પેરપાર્ટ્સ" v={formatCurrencyStrict(doc.data.sparePartsTotalPaise)} />}
                {doc.data.oilTotalPaise > 0 && <Row k="એન્જિન ઓઈલ" v={formatCurrencyStrict(doc.data.oilTotalPaise)} />}
                {doc.data.bearingTotalPaise > 0 && <Row k="બેરિંગ" v={formatCurrencyStrict(doc.data.bearingTotalPaise)} />}
                {doc.data.labourTotalPaise > 0 && <Row k="રિપેરિંગ મજૂરી" v={formatCurrencyStrict(doc.data.labourTotalPaise)} />}
                {doc.data.discountTotalPaise > 0 && <Row k="ડિસ્કાઉન્ટ" v={`-${formatCurrencyStrict(doc.data.discountTotalPaise)}`} />}
                {doc.data.gstTotalPaise > 0 && <Row k="GST" v={formatCurrencyStrict(doc.data.gstTotalPaise)} />}
                <div style={{ borderTop: '2px solid #111827', borderBottom: '2px solid #111827', padding: '5px 0', margin: '4px 0', fontWeight: 800, fontSize: isThermal ? '12px' : '14px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>અંતિમ કુલ</span>
                  <span>{formatCurrencyStrict(doc.data.grandTotalPaise)}</span>
                </div>
                <Row k="મળેલ રકમ" v={formatCurrencyStrict(doc.data.paidPaise)} color="#059669" />
                <Row k="બાકી રકમ" v={formatCurrencyStrict(doc.data.duePaise)} color={doc.data.duePaise > 0 ? '#dc2626' : '#059669'} bold />
              </div>
            </div>
            <div style={{ marginTop: 18, borderTop: '1px dashed #94a3b8', paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: isThermal ? '9px' : '11px', color: '#475569' }}>
              <span>{settings.termsAndConditions || 'પધારવા બદલ આભાર!'}</span>
              {!isThermal && <span style={{ fontWeight: 700, color: '#111827' }}>અધિકૃત સહી</span>}
            </div>
          </>
        )}

        {doc.kind === 'job_card' && (
          <>
            {headerBlock(doc.isDeliveryNote ? 'વાહન ડિલિવરી પાવતી' : 'રિપેરિંગ જોબ કાર્ડ')}
            <div style={{ display: 'grid', gridTemplateColumns: isThermal ? '1fr' : '1fr 1fr', gap: 8, marginBottom: 10, fontSize: '12px' }}>
              <div><strong>જોબ નં.:</strong> {doc.data.id}</div>
              <div><strong>તારીખ / સમય:</strong> {formatDateDDMMYYYY(doc.data.arrivalDate)} {doc.data.arrivalTime}</div>
              <div><strong>ગ્રાહક:</strong> {doc.data.customerName}</div>
              <div><strong>વાહન:</strong> {doc.data.vehicleNumber} ({doc.data.vehicleType})</div>
              <div><strong>કિલોમીટર:</strong> {doc.data.currentKm ? `${formatNumberIN(doc.data.currentKm, 0)} km` : '—'}</div>
              <div><strong>મિકેનિક:</strong> {doc.data.mechanicName || '—'}</div>
              <div><strong>સ્થિતિ:</strong> {doc.data.status}</div>
              <div><strong>અપેક્ષિત ડિલિવરી:</strong> {formatDateDDMMYYYY(doc.data.expectedDeliveryDate)}</div>
            </div>
            <div style={{ border: '1px solid #cbd5e1', borderRadius: 6, padding: 8, marginBottom: 10, fontSize: '12px' }}>
              <div><strong>ગ્રાહકની ફરિયાદ:</strong> {doc.data.complaint || '—'}</div>
              <div style={{ marginTop: 4 }}><strong>મિકેનિકની તપાસ:</strong> {doc.data.inspectionNote || '—'}</div>
              <div style={{ marginTop: 4 }}><strong>રિપેરિંગની વિગત:</strong> {doc.data.repairDetails || '—'}</div>
            </div>
            {doc.data.parts.length > 0 && (
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 10 }}>
                <thead>
                  <tr style={{ background: '#111827', color: '#fff' }}>
                    <th style={{ ...cellStyle, borderColor: '#111827' }}>પાર્ટ્સ / ઓઈલ / બેરિંગ</th>
                    <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'right' }}>જથ્થો</th>
                    <th style={{ ...cellStyle, borderColor: '#111827', textAlign: 'right' }}>રકમ</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.data.parts.map((p) => (
                    <tr key={p.id}>
                      <td style={cellStyle}>{p.itemName}</td>
                      <td style={{ ...cellStyle, textAlign: 'right' }}>{p.quantity} {p.unit}</td>
                      <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(p.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {doc.data.labour.length > 0 && (
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 10 }}>
                <thead>
                  <tr style={{ background: '#1f2937', color: '#fff' }}>
                    <th style={{ ...cellStyle, borderColor: '#1f2937' }}>રિપેરિંગ મજૂરી</th>
                    <th style={{ ...cellStyle, borderColor: '#1f2937', textAlign: 'right' }}>રકમ</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.data.labour.map((l) => (
                    <tr key={l.id}>
                      <td style={cellStyle}>{l.serviceName}</td>
                      <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, fontSize: '12px', fontWeight: 600 }}>
              <span>ગ્રાહકની સહી</span>
              <span>વર્કશોપ અધિકારીની સહી</span>
            </div>
          </>
        )}

        {doc.kind === 'receipt' && (
          <>
            {headerBlock('ચુકવણી રસીદ')}
            <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: 12, fontSize: isThermal ? '11px' : '13px' }}>
              <Row k="રસીદ નંબર" v={doc.data.id} bold />
              <Row k="તારીખ" v={formatDateDDMMYYYY(doc.data.date)} />
              <Row k="પાર્ટીનું નામ" v={doc.data.partyName} bold />
              <Row k="ચુકવણી પદ્ધતિ" v={doc.data.paymentMode} />
              {doc.data.referenceNumber && <Row k="સંદર્ભ નં." v={doc.data.referenceNumber} />}
              {doc.data.notes && <Row k="નોંધ" v={doc.data.notes} />}
              <div style={{ borderTop: '2px solid #f97316', marginTop: 10, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: isThermal ? '13px' : '16px', fontWeight: 800 }}>
                <span>{doc.data.direction === 'in' ? 'મળેલ રકમ' : 'ચૂકવેલ રકમ'}</span>
                <span>{formatCurrencyStrict(doc.data.amountPaise)}</span>
              </div>
            </div>
          </>
        )}

        {doc.kind === 'purchase' && (
          <>
            {headerBlock('ખરીદી નોંધ')}
            <div style={{ fontSize: '12px', marginBottom: 10 }}>
              <div><strong>ખરીદી નં.:</strong> {doc.data.id} | <strong>તારીખ:</strong> {formatDateDDMMYYYY(doc.data.date)}</div>
              <div><strong>સપ્લાયર:</strong> {doc.data.supplierName} | <strong>બિલ નં.:</strong> {doc.data.supplierBillNumber || '—'}</div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 10 }}>
              <thead>
                <tr style={{ background: '#111827', color: '#fff' }}>
                  <th style={cellStyle}>વસ્તુ</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>જથ્થો</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>ભાવ</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>કુલ</th>
                </tr>
              </thead>
              <tbody>
                {doc.data.lines.map((l) => (
                  <tr key={l.id}>
                    <td style={cellStyle}>{l.itemName}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{l.receivedQty} {l.unit}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.ratePaise)}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.lineTotalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ textAlign: 'right', fontSize: '13px', fontWeight: 800 }}>
              કુલ ખરીદી: {formatCurrencyStrict(doc.data.totalPaise)} | બાકી: {formatCurrencyStrict(doc.data.duePaise)}
            </div>
          </>
        )}

        {doc.kind === 'ledger' && (
          <>
            {headerBlock(doc.title)}
            <div style={{ fontSize: '12px', marginBottom: 8, color: '#475569' }}>{doc.subtitle}</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#111827', color: '#fff' }}>
                  <th style={cellStyle}>તારીખ</th>
                  <th style={cellStyle}>સંદર્ભ</th>
                  <th style={cellStyle}>વિગત</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>ઉધાર</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>જમા</th>
                  <th style={{ ...cellStyle, textAlign: 'right' }}>બાકી</th>
                </tr>
              </thead>
              <tbody>
                {doc.rows.map((r, i) => (
                  <tr key={i}>
                    <td style={cellStyle}>{formatDateDDMMYYYY(r.date)}</td>
                    <td style={cellStyle}>{r.ref}</td>
                    <td style={cellStyle}>{r.desc}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{r.debit ? formatCurrencyStrict(r.debit) : '—'}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{r.credit ? formatCurrencyStrict(r.credit) : '—'}</td>
                    <td style={{ ...cellStyle, textAlign: 'right', fontWeight: 700 }}>{formatCurrencyStrict(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {doc.kind === 'table' && (
          <>
            {headerBlock(doc.title)}
            <div style={{ fontSize: '12px', marginBottom: 8, color: '#475569' }}>{doc.subtitle}</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#111827', color: '#fff' }}>
                  {doc.headers.map((h) => (
                    <th key={h} style={cellStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {doc.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((val, cIdx) => (
                      <td key={cIdx} style={cellStyle}>{val}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </Modal>
  );
};

const Row: React.FC<{ k: string; v: string; bold?: boolean; color?: string }> = ({ k, v, bold, color }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontWeight: bold ? 800 : 500, color }}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
