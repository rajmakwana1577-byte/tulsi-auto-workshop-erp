import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppBackupPayload,
  AttendanceRecord,
  Customer,
  Employee,
  ExpenseRecord,
  InventoryItem,
  Invoice,
  JobCard,
  JournalEntry,
  LabourService,
  LedgerAccount,
  PaymentRecord,
  Purchase,
  PurchaseReturn,
  SalesReturn,
  ShopSettings,
  StockMovement,
  Supplier,
  Vehicle,
  VehicleBrandModel,
  WarrantyClaim,
  WorkshopAsset,
} from '../types/erp';
import {
  buildPreloadedInventory,
  buildPreloadedLabourServices,
  buildVehicleCatalog,
  INITIAL_ACCOUNTS,
  INITIAL_SHOP_SETTINGS,
} from '../data/catalogs';

export const DB_NAME = 'tulsi_auto_erp_db';
export const DB_VERSION = 1;

export interface TulsiAutoDB extends DBSchema {
  settings: { key: string; value: ShopSettings };
  customers: { key: string; value: Customer; indexes: { 'by-mobile': string } };
  vehicles: { key: string; value: Vehicle; indexes: { 'by-customer': string; 'by-reg': string } };
  vehicleCatalog: { key: string; value: VehicleBrandModel };
  inventory: { key: string; value: InventoryItem; indexes: { 'by-category': string; 'by-barcode': string; 'by-partNumber': string } };
  labourServices: { key: string; value: LabourService; indexes: { 'by-category': string } };
  stockMovements: { key: string; value: StockMovement; indexes: { 'by-item': string; 'by-date': string; 'by-ref': string } };
  suppliers: { key: string; value: Supplier };
  purchases: { key: string; value: Purchase; indexes: { 'by-supplier': string; 'by-date': string } };
  purchaseReturns: { key: string; value: PurchaseReturn; indexes: { 'by-purchase': string } };
  jobCards: { key: string; value: JobCard; indexes: { 'by-customer': string; 'by-vehicle': string; 'by-status': string; 'by-date': string } };
  invoices: { key: string; value: Invoice; indexes: { 'by-customer': string; 'by-job': string; 'by-date': string } };
  salesReturns: { key: string; value: SalesReturn; indexes: { 'by-invoice': string } };
  payments: { key: string; value: PaymentRecord; indexes: { 'by-party': string; 'by-date': string; 'by-invoice': string } };
  employees: { key: string; value: Employee };
  attendance: { key: string; value: AttendanceRecord; indexes: { 'by-employee': string; 'by-date': string } };
  expenses: { key: string; value: ExpenseRecord; indexes: { 'by-date': string; 'by-category': string } };
  assets: { key: string; value: WorkshopAsset };
  accounts: { key: string; value: LedgerAccount };
  journalEntries: { key: string; value: JournalEntry; indexes: { 'by-date': string; 'by-ref': string } };
  warrantyClaims: { key: string; value: WarrantyClaim; indexes: { 'by-vehicle': string; 'by-customer': string } };
  counters: { key: string; value: { key: string; value: number } };
}

let dbPromise: Promise<IDBPDatabase<TulsiAutoDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<TulsiAutoDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TulsiAutoDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // Non-destructive versioned migrations preserve all user data across app updates
        if (oldVersion < 1) {
          db.createObjectStore('settings', { keyPath: 'id' });

          const customers = db.createObjectStore('customers', { keyPath: 'id' });
          customers.createIndex('by-mobile', 'mobile');

          const vehicles = db.createObjectStore('vehicles', { keyPath: 'id' });
          vehicles.createIndex('by-customer', 'customerId');
          vehicles.createIndex('by-reg', 'registrationNumber');

          db.createObjectStore('vehicleCatalog', { keyPath: 'id' });

          const inventory = db.createObjectStore('inventory', { keyPath: 'id' });
          inventory.createIndex('by-category', 'category');
          inventory.createIndex('by-barcode', 'barcode');
          inventory.createIndex('by-partNumber', 'partNumber');

          const labour = db.createObjectStore('labourServices', { keyPath: 'id' });
          labour.createIndex('by-category', 'category');

          const movements = db.createObjectStore('stockMovements', { keyPath: 'id' });
          movements.createIndex('by-item', 'itemId');
          movements.createIndex('by-date', 'date');
          movements.createIndex('by-ref', 'referenceId');

          db.createObjectStore('suppliers', { keyPath: 'id' });

          const purchases = db.createObjectStore('purchases', { keyPath: 'id' });
          purchases.createIndex('by-supplier', 'supplierId');
          purchases.createIndex('by-date', 'date');

          const pReturns = db.createObjectStore('purchaseReturns', { keyPath: 'id' });
          pReturns.createIndex('by-purchase', 'purchaseId');

          const jobs = db.createObjectStore('jobCards', { keyPath: 'id' });
          jobs.createIndex('by-customer', 'customerId');
          jobs.createIndex('by-vehicle', 'vehicleId');
          jobs.createIndex('by-status', 'status');
          jobs.createIndex('by-date', 'arrivalDate');

          const invoices = db.createObjectStore('invoices', { keyPath: 'id' });
          invoices.createIndex('by-customer', 'customerId');
          invoices.createIndex('by-job', 'jobCardId');
          invoices.createIndex('by-date', 'date');

          const sReturns = db.createObjectStore('salesReturns', { keyPath: 'id' });
          sReturns.createIndex('by-invoice', 'invoiceId');

          const payments = db.createObjectStore('payments', { keyPath: 'id' });
          payments.createIndex('by-party', 'partyId');
          payments.createIndex('by-date', 'date');
          payments.createIndex('by-invoice', 'invoiceId');

          db.createObjectStore('employees', { keyPath: 'id' });

          const attendance = db.createObjectStore('attendance', { keyPath: 'id' });
          attendance.createIndex('by-employee', 'employeeId');
          attendance.createIndex('by-date', 'date');

          const expenses = db.createObjectStore('expenses', { keyPath: 'id' });
          expenses.createIndex('by-date', 'date');
          expenses.createIndex('by-category', 'category');

          db.createObjectStore('assets', { keyPath: 'id' });
          db.createObjectStore('accounts', { keyPath: 'id' });

          const journal = db.createObjectStore('journalEntries', { keyPath: 'id' });
          journal.createIndex('by-date', 'date');
          journal.createIndex('by-ref', 'referenceId');

          const warranty = db.createObjectStore('warrantyClaims', { keyPath: 'id' });
          warranty.createIndex('by-vehicle', 'vehicleId');
          warranty.createIndex('by-customer', 'customerId');

          db.createObjectStore('counters', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

/** Seed ONLY editable catalogs and blank business settings once. Never seeds fake customers/financials. */
export async function ensureSeeded(): Promise<void> {
  const db = await getDB();
  const existingSettings = await db.get('settings', 'shop_settings');
  if (!existingSettings) {
    await db.put('settings', INITIAL_SHOP_SETTINGS);
  }

  const accCount = await db.count('accounts');
  if (accCount === 0) {
    const tx = db.transaction('accounts', 'readwrite');
    for (const acc of INITIAL_ACCOUNTS) {
      await tx.store.put(acc);
    }
    await tx.done;
  }

  const vmCount = await db.count('vehicleCatalog');
  if (vmCount === 0) {
    const tx = db.transaction('vehicleCatalog', 'readwrite');
    for (const vm of buildVehicleCatalog()) {
      await tx.store.put(vm);
    }
    await tx.done;
  }

  const invCount = await db.count('inventory');
  if (invCount === 0) {
    const tx = db.transaction('inventory', 'readwrite');
    for (const item of buildPreloadedInventory()) {
      await tx.store.put(item);
    }
    await tx.done;
  }

  const srvCount = await db.count('labourServices');
  if (srvCount === 0) {
    const tx = db.transaction('labourServices', 'readwrite');
    for (const srv of buildPreloadedLabourServices()) {
      await tx.store.put(srv);
    }
    await tx.done;
  }
}

export async function nextSequentialId(counterKey: string, prefix: string, padLen = 4): Promise<string> {
  const db = await getDB();
  const tx = db.transaction('counters', 'readwrite');
  const rec = await tx.store.get(counterKey);
  const nextVal = (rec?.value ?? 0) + 1;
  await tx.store.put({ key: counterKey, value: nextVal });
  await tx.done;
  return `${prefix}-${String(nextVal).padStart(padLen, '0')}`;
}

export async function getSettings(): Promise<ShopSettings> {
  await ensureSeeded();
  const db = await getDB();
  return (await db.get('settings', 'shop_settings')) ?? INITIAL_SHOP_SETTINGS;
}

export async function saveSettings(settings: ShopSettings): Promise<ShopSettings> {
  const db = await getDB();
  const updated = { ...settings, id: 'shop_settings' as const, updatedAt: new Date().toISOString() };
  await db.put('settings', updated);
  return updated;
}

/** Complete JSON Backup with all attachments */
export async function exportFullBackup(): Promise<AppBackupPayload> {
  const db = await getDB();
  return {
    schemaVersion: DB_VERSION,
    appName: 'Tulsi Auto ERP',
    exportedAt: new Date().toISOString(),
    data: {
      settings: await db.getAll('settings'),
      customers: await db.getAll('customers'),
      vehicles: await db.getAll('vehicles'),
      vehicleCatalog: await db.getAll('vehicleCatalog'),
      inventory: await db.getAll('inventory'),
      labourServices: await db.getAll('labourServices'),
      stockMovements: await db.getAll('stockMovements'),
      suppliers: await db.getAll('suppliers'),
      purchases: await db.getAll('purchases'),
      purchaseReturns: await db.getAll('purchaseReturns'),
      jobCards: await db.getAll('jobCards'),
      invoices: await db.getAll('invoices'),
      salesReturns: await db.getAll('salesReturns'),
      payments: await db.getAll('payments'),
      employees: await db.getAll('employees'),
      attendance: await db.getAll('attendance'),
      expenses: await db.getAll('expenses'),
      assets: await db.getAll('assets'),
      accounts: await db.getAll('accounts'),
      journalEntries: await db.getAll('journalEntries'),
      warrantyClaims: await db.getAll('warrantyClaims'),
      counters: await db.getAll('counters'),
    },
  };
}

/** Validated Backup Restoration */
export async function restoreFullBackup(rawJson: string): Promise<{ restoredStores: number; summary: Record<string, number> }> {
  let parsed: AppBackupPayload;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('અમાન્ય JSON ફાઇલ છે. કૃપા કરીને સાચી બેકઅપ ફાઇલ પસંદ કરો.');
  }

  if (!parsed || parsed.appName !== 'Tulsi Auto ERP' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('આ ફાઇલ Tulsi Auto ERP નો માન્ય બેકઅપ નથી.');
  }

  if (parsed.schemaVersion > DB_VERSION) {
    throw new Error('આ બેકઅપ નવા વર્ઝનનો છે. કૃપા કરીને એપ અપડેટ કરો.');
  }

  const db = await getDB();
  const storeNames = [
    'settings',
    'customers',
    'vehicles',
    'vehicleCatalog',
    'inventory',
    'labourServices',
    'stockMovements',
    'suppliers',
    'purchases',
    'purchaseReturns',
    'jobCards',
    'invoices',
    'salesReturns',
    'payments',
    'employees',
    'attendance',
    'expenses',
    'assets',
    'accounts',
    'journalEntries',
    'warrantyClaims',
    'counters',
  ] as const;

  const tx = db.transaction([...storeNames], 'readwrite');
  const summary: Record<string, number> = {};
  let restoredStores = 0;

  for (const name of storeNames) {
    const records = parsed.data[name];
    if (Array.isArray(records)) {
      const store = tx.objectStore(name);
      await store.clear();
      for (const rec of records) {
        await store.put(rec as never);
      }
      summary[name] = records.length;
      restoredStores++;
    }
  }

  await tx.done;
  return { restoredStores, summary };
}

/** Reset ONLY transactional records while preserving catalogs & settings */
export async function clearTransactionalDataOnly(): Promise<void> {
  const db = await getDB();
  const stores = [
    'customers',
    'vehicles',
    'stockMovements',
    'suppliers',
    'purchases',
    'purchaseReturns',
    'jobCards',
    'invoices',
    'salesReturns',
    'payments',
    'employees',
    'attendance',
    'expenses',
    'assets',
    'journalEntries',
    'warrantyClaims',
    'counters',
  ] as const;
  const tx = db.transaction(
    [
      'customers', 'vehicles', 'stockMovements', 'suppliers', 'purchases', 'purchaseReturns',
      'jobCards', 'invoices', 'salesReturns', 'payments', 'employees', 'attendance',
      'expenses', 'assets', 'journalEntries', 'warrantyClaims', 'counters', 'inventory',
    ],
    'readwrite'
  );
  for (const s of stores) {
    await tx.objectStore(s).clear();
  }
  // Reset inventory quantities/rates back to blank while keeping catalog
  const invStore = tx.objectStore('inventory');
  const items = await invStore.getAll();
  for (const item of items) {
    await invStore.put({
      ...item,
      isStockConfigured: false,
      openingQty: null,
      purchasedQty: 0,
      soldQty: 0,
      currentQty: 0,
      reservedQty: 0,
      damagedQty: 0,
      purchaseRatePaise: null,
      avgCostPaise: null,
      sellingRatePaise: null,
      mrpPaise: null,
      wholesaleRatePaise: null,
      gstRate: null,
      minStock: null,
      bottleQty: null,
      bulkQtyMl: null,
    });
  }
  await tx.done;
}
