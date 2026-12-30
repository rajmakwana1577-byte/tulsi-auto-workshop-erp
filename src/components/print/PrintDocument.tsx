import React, { useEffect, useState } from 'react';
import { Download, Loader2, Printer, Share2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../contexts/AppContext';
import type { PrinterFormat } from '../../types/erp';
import { formatCurrencyStrict, formatDateDDMMYYYY, formatNumberIN } from '../../utils/format';
import type { PrintDocData } from '../../utils/pdfService';
import { usePdfExport } from '../../utils/usePdfExport';

export type { PrintDocData };

interface PrintModalProps {
  open: boolean;
  onClose: () => void;
  doc: PrintDocData | null;
}

const FORMAT_OPTIONS: { id: PrinterFormat; label: string }[] = [
  { id: 'a4', label: 'A4' },
  { id: 'a4_landscape', label: 'A4 Landscape' },
  { id: '80mm', label: '80MM' },
  { id: '58mm', label: '58MM' },
];

export const PrintModal: React.FC<PrintModalProps> = ({ open, onClose, doc }) => {
  const { settings } = useApp();
  const { exporting, downloadPdf, sharePdf } = usePdfExport();
  const [format, setFormat] = useState<PrinterFormat>(settings.defaultPrinterFormat || 'a4');

  useEffect(() => {
    if (!doc) return;
    if (doc.kind === 'table' && (doc.preferLandscape || doc.headers.length >= 7)) {
      setFormat('a4_landscape');
    } else {
      setFormat(settings.defaultPrinterFormat || 'a4');
    }
  }, [doc, settings.defaultPrinterFormat]);

  if (!doc) return null;

  const isThermal = format === '58mm' || format === '80mm';

  const handlePrint = () => {
    window.print();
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
        <img
          src={settings.logoDataUrl || './logo.png'}
          alt="Logo"
          style={{ width: isThermal ? 36 : 52, height: isThermal ? 36 : 52, borderRadius: 10, objectFit: 'cover' }}
        />
        <div>
          <div style={{ fontSize: isThermal ? '14px' : '20px', fontWeight: 800, color: '#111827' }}>
            {settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}
          </div>
          <div style={{ fontSize: isThermal ? '10px' : '12px', color: '#f97316', fontWeight: 700 }}>
            {settings.taglineGu || 'રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સ'}
          </div>
          {(settings.address || settings.city) && (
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
      title="દસ્તાવેજ પ્રિવ્યૂ"
      size="xl"
      footer={
        <>
          <div style={{ display: 'flex', gap: 5, marginRight: 'auto', flexWrap: 'wrap' }}>
            {FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`btn btn-sm ${format === opt.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFormat(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-success btn-sm"
            disabled={exporting}
            onClick={() => downloadPdf(doc, format)}
          >
            {exporting ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            {exporting ? 'PDF તૈયાર થઈ રહી છે...' : '📥 PDF ડાઉનલોડ'}
          </button>
          <button
            type="button"
            className="btn btn-info-ghost btn-sm"
            disabled={exporting}
            onClick={() => sharePdf(doc, format)}
          >
            <Share2 size={15} />
            શેર કરો
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrint}>
            <Printer size={15} />
            🖨️ પ્રિન્ટ
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            બંધ કરો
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
            {headerBlock(doc.isDeliveryNote ? 'વાહન ડિલિવરી પાવતી' : doc.isEstimate ? 'રિપેરિંગનો અંદાજ' : 'રિપેરિંગ જોબ કાર્ડ')}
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
            {headerBlock(doc.data.partyType === 'supplier' ? 'સપ્લાયર ચુકવણી રસીદ' : 'ચુકવણીની રસીદ')}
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
            {headerBlock('માલ ખરીદી બિલ')}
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

        {doc.kind === 'purchase_return' && (
          <>
            {headerBlock('ખરીદી રિટર્ન')}
            <div style={{ fontSize: '12px', marginBottom: 10 }}>
              <div><strong>રિટર્ન નં.:</strong> {doc.data.id} | <strong>તારીખ:</strong> {formatDateDDMMYYYY(doc.data.date)}</div>
              <div><strong>ખરીદી:</strong> {doc.data.purchaseId} | <strong>ક્રેડિટ નોટ:</strong> {doc.data.creditNoteNumber || '—'}</div>
              <div><strong>કારણ:</strong> {doc.data.reason}</div>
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
                {doc.data.lines.map((l, i) => (
                  <tr key={i}>
                    <td style={cellStyle}>{l.itemName}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{l.qty} {l.unit}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.ratePaise)}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>{formatCurrencyStrict(l.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ textAlign: 'right', fontSize: '13px', fontWeight: 800 }}>
              કુલ રિટર્ન: {formatCurrencyStrict(doc.data.totalPaise)}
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
              {doc.footerRow && (
                <tfoot>
                  <tr style={{ background: '#fff7ed', fontWeight: 800 }}>
                    {doc.footerRow.map((val, cIdx) => (
                      <td key={cIdx} style={{ ...cellStyle, borderTop: '2px solid #f97316', fontWeight: 800 }}>{val}</td>
                    ))}
                  </tr>
                </tfoot>
              )}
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
