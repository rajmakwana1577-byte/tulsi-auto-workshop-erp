import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Html5Qrcode } from 'html5-qrcode';
import { Printer, Camera, X } from 'lucide-react';
import { Modal } from './Modal';
import { formatCurrency } from '../../utils/format';

interface BarcodeLabelModalProps {
  open: boolean;
  onClose: () => void;
  code: string;
  itemName: string;
  pricePaise?: number | null;
  partNumber?: string;
}

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({
  open,
  onClose,
  code,
  itemName,
  pricePaise,
  partNumber,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    if (!open || !svgRef.current || !code) return;
    try {
      JsBarcode(svgRef.current, code, {
        format: 'CODE128',
        lineColor: '#111827',
        width: 2,
        height: 52,
        displayValue: true,
        fontSize: 13,
        margin: 6,
      });
    } catch {
      // Fallback for invalid characters
    }
  }, [open, code]);

  const handlePrint = () => {
    const svgHtml = svgRef.current?.outerHTML ?? '';
    const win = window.open('', '_blank', 'width=420,height=600');
    if (!win) return;
    const labels = Array.from({ length: Math.max(1, Math.min(copies, 40)) })
      .map(
        () => `
      <div style="border:1px dashed #666;padding:8px;margin:6px;display:inline-block;text-align:center;width:190px;font-family:'Noto Sans Gujarati',sans-serif;page-break-inside:avoid;">
        <div style="font-size:10px;font-weight:700;">તુલસી ઓટો એન્ડ પાર્ટ</div>
        <div style="font-size:11px;font-weight:700;margin:2px 0;">${itemName}</div>
        ${partNumber ? `<div style="font-size:9px;color:#444;">${partNumber}</div>` : ''}
        ${svgHtml}
        ${pricePaise ? `<div style="font-size:12px;font-weight:800;">MRP: ${formatCurrency(pricePaise, false, '')}</div>` : ''}
      </div>`
      )
      .join('');
    win.document.write(
      `<!doctype html><html lang="gu"><head><title>Barcode - ${code}</title><meta charset="utf-8" /></head><body style="margin:8px;">${labels}<script>window.onload=()=>{window.print();}</script></body></html>`
    );
    win.document.close();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="બારકોડ જનરેટ અને પ્રિન્ટ"
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            બંધ કરો
          </button>
          <button type="button" className="btn btn-primary" onClick={handlePrint}>
            <Printer size={16} />
            લેબલ પ્રિન્ટ કરો
          </button>
        </>
      }
    >
      <div
        style={{
          background: '#fff',
          color: '#111827',
          borderRadius: 12,
          padding: 16,
          textAlign: 'center',
          marginBottom: 14,
        }}
      >
        <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#f97316' }}>તુલસી ઓટો એન્ડ પાર્ટ</div>
        <div style={{ fontWeight: 700, fontSize: '0.95rem', margin: '4px 0' }}>{itemName}</div>
        {partNumber && <div style={{ fontSize: '0.78rem', color: '#475569' }}>{partNumber}</div>}
        <svg ref={svgRef} style={{ maxWidth: '100%' }} />
        {pricePaise ? (
          <div style={{ fontWeight: 800, fontSize: '1rem', marginTop: 4 }}>
            ભાવ: {formatCurrency(pricePaise, false, '')}
          </div>
        ) : null}
      </div>
      <div className="field">
        <label>પ્રિન્ટ નકલો (Copies)</label>
        <input
          type="number"
          min={1}
          max={40}
          value={copies}
          onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
          className="input"
        />
      </div>
    </Modal>
  );
};

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({ open, onClose, onScan }) => {
  const [error, setError] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = 'tulsi-barcode-reader';

  useEffect(() => {
    if (!open) return;
    setError('');
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const html5Qr = new Html5Qrcode(regionId);
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 140 } },
          (decoded) => {
            if (!active) return;
            onScan(decoded);
            html5Qr.stop().catch(() => {});
            onClose();
          },
          () => {}
        );
      } catch {
        if (active) {
          setError('કેમેરા શરૂ થઈ શક્યો નથી. કૃપા કરીને કેમેરા પરમિશન આપો અથવા મેન્યુઅલ બારકોડ દાખલ કરો.');
        }
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [open, onClose, onScan]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="કેમેરાથી બારકોડ સ્કેન કરો"
      size="sm"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          <X size={16} />
          બંધ કરો
        </button>
      }
    >
      <div style={{ textAlign: 'center' }}>
        <div
          id={regionId}
          style={{
            width: '100%',
            minHeight: 220,
            background: '#000',
            borderRadius: 12,
            overflow: 'hidden',
          }}
        />
        {error ? (
          <div className="alert-banner alert-warning" style={{ marginTop: 12, textAlign: 'left' }}>
            <Camera size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        ) : (
          <p className="field-hint" style={{ marginTop: 10 }}>
            બારકોડ અથવા QR કોડને કેમેરાની સામે રાખો.
          </p>
        )}
      </div>
    </Modal>
  );
};
