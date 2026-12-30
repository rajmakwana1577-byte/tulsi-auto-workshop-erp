import { useCallback, useRef, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import type { PrinterFormat } from '../types/erp';
import { downloadPdfDocument, sharePdfDocument, type PrintDocData } from './pdfService';

export function usePdfExport() {
  const { settings, notify } = useApp();
  const [exporting, setExporting] = useState(false);
  const lockRef = useRef(false);

  const downloadPdf = useCallback(
    async (doc: PrintDocData, format?: PrinterFormat) => {
      if (lockRef.current) return;
      lockRef.current = true;
      setExporting(true);
      notify('PDF તૈયાર થઈ રહી છે...', 'info');
      try {
        const res = await downloadPdfDocument(doc, settings, format || settings.defaultPrinterFormat || 'a4');
        notify(`PDF ડાઉનલોડ માટે તૈયાર છે: ${res.filename}`, 'success');
      } catch (err) {
        console.error('PDF generation failed:', err);
        notify('PDF બનાવવામાં ભૂલ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.', 'error');
      } finally {
        lockRef.current = false;
        setExporting(false);
      }
    },
    [settings, notify]
  );

  const sharePdf = useCallback(
    async (doc: PrintDocData, format?: PrinterFormat) => {
      if (lockRef.current) return;
      lockRef.current = true;
      setExporting(true);
      notify('PDF તૈયાર થઈ રહી છે...', 'info');
      try {
        const res = await sharePdfDocument(doc, settings, format || settings.defaultPrinterFormat || 'a4');
        notify(
          res.shared
            ? `PDF શેર કરવા માટે ખુલ્યું: ${res.filename}`
            : `PDF ડાઉનલોડ માટે તૈયાર છે: ${res.filename}`,
          'success'
        );
      } catch (err) {
        console.error('PDF share failed:', err);
        notify('PDF શેર કરવામાં ભૂલ આવી. કૃપા કરીને PDF ડાઉનલોડ કરો.', 'error');
      } finally {
        lockRef.current = false;
        setExporting(false);
      }
    },
    [settings, notify]
  );

  return { exporting, downloadPdf, sharePdf };
}
