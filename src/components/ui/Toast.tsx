import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? AlertCircle
            : t.type === 'warning'
            ? AlertTriangle
            : Info;
        const color =
          t.type === 'success'
            ? 'var(--success)'
            : t.type === 'error'
            ? 'var(--danger)'
            : t.type === 'warning'
            ? 'var(--warning)'
            : 'var(--info)';
        return (
          <div key={t.id} className={`toast ${t.type}`}>
            <Icon size={18} color={color} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
              aria-label="બંધ કરો"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
