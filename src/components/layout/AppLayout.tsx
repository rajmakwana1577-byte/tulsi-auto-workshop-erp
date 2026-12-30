import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Car,
  Wrench,
  ShoppingCart,
  FileText,
  Wallet,
  Package,
  Truck,
  ShoppingBag,
  UserCog,
  ReceiptIndianRupee,
  BookOpen,
  History,
  BarChart3,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Lock,
  WifiOff,
  Download,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { PageId } from '../../types/erp';

interface NavGroup {
  label: string;
  items: { id: PageId; label: string; icon: React.ComponentType<{ size?: number }> }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'મુખ્ય',
    items: [{ id: 'dashboard', label: 'વ્યવસાય ડેશબોર્ડ', icon: LayoutDashboard }],
  },
  {
    label: 'વર્કશોપ કામકાજ',
    items: [
      { id: 'job_cards', label: 'રિપેરિંગ જોબ કાર્ડ', icon: Wrench },
      { id: 'customers', label: 'ગ્રાહક નોંધણી', icon: Users },
      { id: 'vehicles', label: 'વાહન નોંધણી', icon: Car },
      { id: 'service_history', label: 'સર્વિસ હિસ્ટ્રી અને વોરંટી', icon: History },
    ],
  },
  {
    label: 'વેચાણ અને બિલિંગ',
    items: [
      { id: 'counter_sales', label: 'સીધું પાર્ટ્સ વેચાણ (POS)', icon: ShoppingCart },
      { id: 'billing', label: 'ગ્રાહકનું બિલ', icon: FileText },
      { id: 'payments', label: 'ચુકવણી અને ખાતાવહી', icon: Wallet },
    ],
  },
  {
    label: 'સ્ટોક અને ખરીદી',
    items: [
      { id: 'inventory', label: 'સ્ટોક વ્યવસ્થાપન', icon: Package },
      { id: 'purchases', label: 'માલ ખરીદી', icon: ShoppingBag },
      { id: 'suppliers', label: 'સપ્લાયર નોંધણી', icon: Truck },
    ],
  },
  {
    label: 'હિસાબ અને સ્ટાફ',
    items: [
      { id: 'accounting', label: 'સંપૂર્ણ હિસાબ કિતાબ', icon: BookOpen },
      { id: 'expenses', label: 'દુકાનનો ખર્ચ', icon: ReceiptIndianRupee },
      { id: 'employees', label: 'કર્મચારી વ્યવસ્થાપન', icon: UserCog },
      { id: 'reports', label: 'વ્યવસાય રિપોર્ટ', icon: BarChart3 },
    ],
  },
  {
    label: 'સિસ્ટમ',
    items: [{ id: 'settings', label: 'સેટિંગ્સ અને બેકઅપ', icon: Settings }],
  },
];

const BOTTOM_NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'dashboard', label: 'ડેશબોર્ડ', icon: LayoutDashboard },
  { id: 'job_cards', label: 'જોબ કાર્ડ', icon: Wrench },
  { id: 'counter_sales', label: 'POS વેચાણ', icon: ShoppingCart },
  { id: 'inventory', label: 'સ્ટોક', icon: Package },
  { id: 'billing', label: 'બિલ', icon: FileText },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    setActivePage,
    settings,
    theme,
    toggleTheme,
    privacyMode,
    togglePrivacyMode,
    lockApp,
    isOnline,
    canInstallPwa,
    installPwa,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigate = (page: PageId) => {
    setActivePage(page);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const SidebarContent = () => (
    <>
      <div className="sidebar-brand">
        <img
          src={settings.logoDataUrl || './logo.png'}
          alt="તુલસી ઓટો એન્ડ પાર્ટ"
          className="sidebar-logo"
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: '0.96rem', color: 'var(--text-primary)', lineHeight: 1.25 }}>
            {settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 600 }}>
            Tulsi Auto ERP
          </div>
        </div>
        {drawerOpen && (
          <button
            type="button"
            className="btn-icon"
            onClick={() => setDrawerOpen(false)}
            aria-label="મેનૂ બંધ કરો"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="મુખ્ય મેનૂ">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="sidebar-group-label">{group.label}</div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`sidebar-item ${isActive ? 'active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}

        <div style={{ padding: '12px 6px 0' }}>
          <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={installPwa}>
            <Download size={16} />
            {canInstallPwa ? '📲 એપ ઇન્સ્ટોલ કરો' : '📲 એપ ઇન્સ્ટોલ કરો (Android)'}
          </button>
        </div>
      </nav>
    </>
  );

  const currentLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activePage)?.label ?? 'Tulsi Auto ERP';

  return (
    <div className="app-shell">
      {/* Desktop Persistent Sidebar */}
      <aside className="desktop-sidebar no-print">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Backdrop (BLUR ONLY ON BACKGROUND) */}
      {drawerOpen && (
        <div
          className="mobile-backdrop no-print"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Solid Opaque Sidebar Drawer (ZERO blur, ZERO opacity!) */}
      {drawerOpen && (
        <aside className="mobile-drawer no-print" aria-label="મોબાઇલ મેનૂ">
          <SidebarContent />
        </aside>
      )}

      {/* Main Content */}
      <div className="app-main">
        <header className="topbar no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="btn-icon mobile-menu-trigger"
              onClick={() => setDrawerOpen(true)}
              aria-label="મેનૂ ખોલો"
              style={{ display: 'inline-flex' }}
            >
              <Menu size={20} />
            </button>
            <img
              src={settings.logoDataUrl || './logo.png'}
              alt=""
              style={{ width: 30, height: 30, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '0.96rem',
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentLabel}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>{settings.shopNameGu || 'તુલસી ઓટો એન્ડ પાર્ટ'}</span>
                {!isOnline && (
                  <span className="badge badge-amber" style={{ padding: '1px 6px', fontSize: '0.66rem' }}>
                    <WifiOff size={10} /> ઓફલાઈન
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={togglePrivacyMode}
              title={privacyMode ? 'રકમ બતાવો' : 'રકમ છુપાવો (પ્રાઈવસી)'}
              aria-label="નાણાકીય ગોપનીયતા"
            >
              {privacyMode ? <EyeOff size={18} color="var(--accent)" /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'લાઈટ મોડ' : 'ડાર્ક મોડ'}
              aria-label="થીમ બદલો"
            >
              {theme === 'dark' ? <Sun size={18} color="var(--warning)" /> : <Moon size={18} />}
            </button>
            {settings.appLockEnabled && settings.appLockPinHash && (
              <button type="button" className="btn-icon" onClick={lockApp} title="એપ લોક કરો" aria-label="લોક">
                <Lock size={17} />
              </button>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav no-print" aria-label="ઝડપી નેવિગેશન">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
