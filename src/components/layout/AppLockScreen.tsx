import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { hashPin } from '../../utils/format';

export const AppLockScreen: React.FC = () => {
  const { settings, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = await hashPin(pin);
    if (h === settings.appLockPinHash) {
      setError('');
      unlockApp();
    } else {
      setError('ખોટો PIN નંબર. ફરી પ્રયાસ કરો.');
      setPin('');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-page)',
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ width: '100%', maxWidth: 360, textAlign: 'center', padding: 28 }}
      >
        <img
          src={settings.logoDataUrl || './logo.png'}
          alt="Tulsi Auto ERP"
          style={{ width: 64, height: 64, borderRadius: 16, margin: '0 auto 12px', objectFit: 'cover' }}
        />
        <h2 style={{ margin: '0 0 4px', fontSize: '1.25rem' }}>{settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}</h2>
        <p className="page-subtitle" style={{ marginBottom: 18 }}>
          <Lock size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          આ ડિવાઇસ-લેવલ એપ લોક છે. આગળ વધવા PIN દાખલ કરો.
        </p>
        <div className="field" style={{ marginBottom: 12 }}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            className="input"
            style={{ textAlign: 'center', fontSize: '1.4rem', letterSpacing: '0.4em' }}
            autoFocus
          />
          {error && <span className="field-error">{error}</span>}
        </div>
        <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
          અનલોક કરો
        </button>
      </form>
    </div>
  );
};
