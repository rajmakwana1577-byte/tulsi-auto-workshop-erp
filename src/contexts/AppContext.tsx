import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { PageId, ShopSettings, ThemeMode } from '../types/erp';
import { ensureSeeded, getSettings, saveSettings } from '../db/database';
import { INITIAL_SHOP_SETTINGS } from '../data/catalogs';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  settings: ShopSettings;
  updateSettings: (next: ShopSettings) => Promise<void>;
  theme: ThemeMode;
  toggleTheme: () => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  dataVersion: number;
  bumpDataVersion: () => void;
  isReady: boolean;
  isLocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  canInstallPwa: boolean;
  installPwa: () => Promise<void>;
  isOnline: boolean;
  pendingJobId: string | null;
  setPendingJobId: (id: string | null) => void;
  pendingInvoiceId: string | null;
  setPendingInvoiceId: (id: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [settings, setSettings] = useState<ShopSettings>(INITIAL_SHOP_SETTINGS);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [privacyMode, setPrivacyMode] = useState<boolean>(false);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingJobId, setPendingJobId] = useState<string | null>(null);
  const [pendingInvoiceId, setPendingInvoiceId] = useState<string | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `T-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await ensureSeeded();
        const s = await getSettings();
        if (!mounted) return;
        setSettings(s);
        setTheme(s.theme || 'dark');
        document.documentElement.setAttribute('data-theme', s.theme || 'dark');
        if (s.appLockEnabled && s.appLockPinHash) {
          setIsLocked(true);
        }
      } catch (err) {
        console.error('Database init failed:', err);
      } finally {
        if (mounted) setIsReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const updateSettings = useCallback(async (next: ShopSettings) => {
    const saved = await saveSettings(next);
    setSettings(saved);
    setTheme(saved.theme);
    document.documentElement.setAttribute('data-theme', saved.theme);
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    saveSettings({ ...settings, theme: nextTheme }).then(setSettings).catch(() => {});
  }, [theme, settings]);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((p) => !p);
  }, []);

  const installPwa = useCallback(async () => {
    if (!installPrompt) {
      notify('Android Chrome મેનૂ (⋮) → "Add to Home Screen / Install App" પસંદ કરો.', 'info');
      return;
    }
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      notify('Tulsi Auto ERP સફળતાપૂર્વક ઇન્સ્ટોલ થઈ રહ્યું છે!', 'success');
      setInstallPrompt(null);
    }
  }, [installPrompt, notify]);

  const unlockApp = useCallback(() => setIsLocked(false), []);
  const lockApp = useCallback(() => {
    if (settings.appLockEnabled && settings.appLockPinHash) setIsLocked(true);
  }, [settings]);

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        settings,
        updateSettings,
        theme,
        toggleTheme,
        privacyMode,
        togglePrivacyMode,
        dataVersion,
        bumpDataVersion,
        isReady,
        isLocked,
        unlockApp,
        lockApp,
        globalSearch,
        setGlobalSearch,
        toasts,
        notify,
        dismissToast,
        canInstallPwa: Boolean(installPrompt),
        installPwa,
        isOnline,
        pendingJobId,
        setPendingJobId,
        pendingInvoiceId,
        setPendingInvoiceId,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
