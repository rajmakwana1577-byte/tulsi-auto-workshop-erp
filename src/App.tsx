import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { AppLockScreen } from './components/layout/AppLockScreen';
import { ToastContainer } from './components/ui/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { JobCardsPage } from './pages/JobCardsPage';
import { CounterSalesPage } from './pages/CounterSalesPage';
import { BillingPage } from './pages/BillingPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { InventoryPage } from './pages/InventoryPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { AccountingPage } from './pages/AccountingPage';
import { ServiceHistoryPage } from './pages/ServiceHistoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRouter: React.FC = () => {
  const { activePage, isReady, isLocked } = useApp();

  if (!isReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          background: '#111827',
          color: '#f8fafc',
        }}
      >
        <img src="./logo.png" alt="Tulsi Auto ERP" style={{ width: 64, height: 64, borderRadius: 16 }} />
        <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>તુલસી ઓટો એન્ડ પાર્ટ</div>
        <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>ઓફલાઈન ડેટાબેઝ તૈયાર થઈ રહ્યો છે...</div>
      </div>
    );
  }

  if (isLocked) {
    return <AppLockScreen />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <DashboardPage />;
      case 'customers': return <CustomersPage />;
      case 'vehicles': return <VehiclesPage />;
      case 'job_cards': return <JobCardsPage />;
      case 'counter_sales': return <CounterSalesPage />;
      case 'billing': return <BillingPage />;
      case 'payments': return <PaymentsPage />;
      case 'inventory': return <InventoryPage />;
      case 'suppliers': return <SuppliersPage />;
      case 'purchases': return <PurchasesPage />;
      case 'employees': return <EmployeesPage />;
      case 'expenses': return <ExpensesPage />;
      case 'accounting': return <AccountingPage />;
      case 'service_history': return <ServiceHistoryPage />;
      case 'reports': return <ReportsPage />;
      case 'settings': return <SettingsPage />;
      default: return <DashboardPage />;
    }
  };

  return (
    <AppLayout>
      {renderPage()}
      <ToastContainer />
    </AppLayout>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}

export default App;
