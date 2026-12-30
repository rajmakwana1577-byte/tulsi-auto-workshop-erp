export type ThemeMode = 'dark' | 'light';

export type CustomerType =
  | 'સામાન્ય ગ્રાહક'
  | 'રિક્ષા ચાલક'
  | 'નિયમિત ગ્રાહક'
  | 'ગેરેજ / મિકેનિક'
  | 'હોલસેલ ગ્રાહક'
  | 'કંપની ગ્રાહક';

export type VehicleType =
  | 'ઓટો રિક્ષા'
  | 'પેસેન્જર રિક્ષા'
  | 'લોડિંગ રિક્ષા'
  | 'મોટરસાઈકલ'
  | 'સ્કૂટર'
  | 'મોપેડ'
  | 'અન્ય વાહન';

export type FuelType = 'પેટ્રોલ' | 'ડીઝલ' | 'CNG' | 'LPG' | 'ઇલેક્ટ્રિક' | 'અન્ય';

export type JobStatus =
  | 'વાહન આવેલ છે'
  | 'તપાસ ચાલુ'
  | 'અંદાજ આપેલ'
  | 'ગ્રાહકની મંજૂરી બાકી'
  | 'રિપેરિંગ ચાલુ'
  | 'પાર્ટ્સની રાહમાં'
  | 'રિપેરિંગ પૂર્ણ'
  | 'ટેસ્ટિંગ ચાલુ'
  | 'ડિલિવરી માટે તૈયાર'
  | 'ડિલિવરી પૂર્ણ'
  | 'રદ થયેલ';

export type PaymentMode = 'રોકડ' | 'UPI' | 'બેંક ટ્રાન્સફર' | 'ચેક' | 'કાર્ડ' | 'ઉધાર';

export type ItemCategory = 'bike_part' | 'rickshaw_part' | 'oil_lubricant' | 'bearing' | 'consumable';

export type InventoryUnit =
  | 'નંગ'
  | 'સેટ'
  | 'કિટ'
  | 'જોડી'
  | 'બોટલ'
  | 'લિટર'
  | 'મિલિલિટર'
  | 'કિલોગ્રામ'
  | 'પેકેટ'
  | 'બોક્સ'
  | 'મીટર';

export type StockMovementType =
  | 'opening_stock'
  | 'purchase_receipt'
  | 'job_reservation'
  | 'job_reservation_release'
  | 'workshop_consumption'
  | 'counter_sale'
  | 'customer_return'
  | 'supplier_return'
  | 'damaged_stock'
  | 'stock_adjustment'
  | 'warranty_replacement';

export type PrinterFormat = 'a4' | 'a4_landscape' | '80mm' | '58mm';

export type PageId =
  | 'dashboard'
  | 'customers'
  | 'vehicles'
  | 'job_cards'
  | 'counter_sales'
  | 'billing'
  | 'payments'
  | 'inventory'
  | 'suppliers'
  | 'purchases'
  | 'employees'
  | 'expenses'
  | 'accounting'
  | 'service_history'
  | 'reports'
  | 'settings';

export interface ShopSettings {
  id: 'shop_settings';
  shopNameGu: string;
  shopNameEn: string;
  taglineGu: string;
  ownerName: string;
  mobile: string;
  altMobile: string;
  address: string;
  city: string;
  gstin: string;
  registrationNumber: string;
  logoDataUrl: string | null;
  gstEnabled: boolean;
  defaultTaxInclusive: boolean;
  invoicePrefix: string;
  counterBillPrefix: string;
  jobCardPrefix: string;
  purchasePrefix: string;
  receiptPrefix: string;
  financialYearStartMonth: number; // 4 = April
  currencySymbol: string;
  defaultPrinterFormat: PrinterFormat;
  defaultPaymentMode: PaymentMode;
  termsAndConditions: string;
  theme: ThemeMode;
  appLockEnabled: boolean;
  appLockPinHash: string | null;
  updatedAt: string;
}

export interface Customer {
  id: string; // e.g., CUS-0001
  name: string;
  mobile: string;
  altMobile: string;
  whatsapp: string;
  city: string;
  address: string;
  customerType: CustomerType;
  creditLimitPaise: number | null;
  openingBalancePaise: number | null; // Positive = customer owes shop
  registrationDate: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleBrandModel {
  id: string;
  vehicleClass: 'three_wheeler' | 'two_wheeler' | 'other';
  brand: string;
  model: string;
  isCustom?: boolean;
}

export interface Vehicle {
  id: string; // VEH-0001
  customerId: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  brand: string;
  model: string;
  manufacturingYear: string;
  engineCc: string;
  fuelType: FuelType;
  bsStandard: string;
  engineNumber: string;
  chassisNumber: string;
  currentKm: number | null;
  lastServiceDate: string;
  nextServiceDate: string;
  nextServiceKm: number | null;
  photoDataUrl: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string; // SKU e.g., BP-0001, RP-0001, OIL-0001, BRG-0001
  name: string;
  category: ItemCategory;
  subCategory: string;
  brand: string;
  partNumber: string;
  barcode: string;
  compatibleVehicle: string;
  modelVariantYear: string;
  unit: InventoryUnit;
  isStockConfigured: boolean; // false until opening qty or purchase/adjustment explicitly entered
  openingQty: number | null;
  purchasedQty: number;
  soldQty: number;
  currentQty: number; // Saleable physical qty (for bulk oil, in millilitres or unit chosen; see oilTrackMode)
  reservedQty: number;
  damagedQty: number;
  purchaseRatePaise: number | null; // Manual / last purchase rate
  avgCostPaise: number | null; // Weighted-average cost in integer paise
  sellingRatePaise: number | null;
  mrpPaise: number | null;
  wholesaleRatePaise: number | null;
  gstRate: number | null; // e.g., 18, 28, null when unconfigured
  hsnCode: string;
  minStock: number | null;
  rackLocation: string;
  godownLocation: string;
  supplierId: string;
  photoDataUrl: string | null;
  warrantyInfo: string;
  notes: string;
  // Oil & Lubricant specifics
  oilTrackMode?: 'packaged' | 'bulk';
  saeGrade?: string;
  apiSpec?: string;
  jasoSpec?: string;
  engineType?: string;
  packSizeLabel?: string;
  packSizeMl?: number | null;
  bottleQty?: number | null;
  bulkQtyMl?: number | null;
  batchNumber?: string;
  // Bearing specifics
  bearingNumber?: string;
  bearingType?: string;
  sealType?: string;
  clearanceGrade?: string;
  innerDiameterMm?: string;
  outerDiameterMm?: string;
  widthMm?: string;
  usageLocation?: string;
  manufacturerVerified?: boolean;
  isPreloaded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LabourService {
  id: string; // SRV-0001
  name: string;
  category: string;
  applicableVehicleType: string;
  standardRatePaise: number | null; // MUST remain null by default
  estimatedMinutes: number | null;
  mechanicCommissionPaise: number | null; // MUST remain null by default
  warrantyPeriod: string; // Blank by default
  requiresSafetyCheck?: boolean; // True for CNG/LPG high-pressure services
  notes: string;
  isPreloaded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string; // MOV-00001
  itemId: string;
  itemName: string;
  type: StockMovementType;
  quantity: number; // Positive for IN, Negative for OUT (or delta)
  unit: InventoryUnit;
  ratePaise: number | null;
  valuePaise: number | null;
  balanceAfter: number;
  referenceType: 'opening' | 'purchase' | 'job_card' | 'invoice' | 'counter_sale' | 'return' | 'adjustment' | 'warranty';
  referenceId: string;
  reason: string;
  isSaleable: boolean;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface Supplier {
  id: string; // SUP-0001
  name: string;
  companyName: string;
  mobile: string;
  whatsapp: string;
  address: string;
  gstin: string;
  partsCategory: string;
  openingBalancePaise: number | null; // Positive = shop owes supplier
  creditDays: number | null;
  creditLimitPaise: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseLine {
  id: string;
  itemId: string;
  itemName: string;
  partNumber: string;
  orderedQty: number;
  receivedQty: number;
  unit: InventoryUnit;
  ratePaise: number;
  discountPaise: number;
  gstRate: number;
  taxPaise: number;
  landedUnitCostPaise: number;
  lineTotalPaise: number;
}

export interface Purchase {
  id: string; // PUR-0001
  date: string; // YYYY-MM-DD
  supplierId: string;
  supplierName: string;
  supplierBillNumber: string;
  status: 'received' | 'partial' | 'draft' | 'returned';
  lines: PurchaseLine[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  transportPaise: number;
  otherChargesPaise: number;
  totalPaise: number;
  paidPaise: number;
  duePaise: number;
  paymentMode: PaymentMode;
  billPhotoDataUrl: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseReturn {
  id: string; // PRET-0001
  purchaseId: string;
  supplierId: string;
  date: string;
  lines: {
    itemId: string;
    itemName: string;
    qty: number;
    unit: InventoryUnit;
    ratePaise: number;
    totalPaise: number;
  }[];
  totalPaise: number;
  creditNoteNumber: string;
  reason: string;
  createdAt: string;
}

export interface JobCardPartLine {
  id: string;
  itemId: string;
  itemName: string;
  partNumber: string;
  lineType: 'spare_part' | 'oil' | 'bearing' | 'consumable';
  quantity: number;
  unit: InventoryUnit;
  ratePaise: number;
  discountPaise: number;
  gstRate: number;
  taxPaise: number;
  totalPaise: number;
  reserved: boolean;
  consumed: boolean; // Ensures stock deducted EXACTLY ONCE
  costAtConsumptionPaise: number | null;
  isAdditionalApproved?: boolean;
  warrantyInfo?: string;
}

export interface JobCardLabourLine {
  id: string;
  serviceId: string;
  serviceName: string;
  mechanicId: string;
  ratePaise: number;
  discountPaise: number;
  gstRate: number;
  taxPaise: number;
  totalPaise: number;
  commissionPaise: number | null;
  warrantyPeriod: string;
  isAdditionalApproved?: boolean;
}

export interface FuelSafetyCheck {
  required: boolean;
  qualifiedTechnicianName: string;
  approvedComponentsNote: string;
  leakTestCompleted: boolean;
  visualInspectionCompleted: boolean;
  safetyCheckCompleted: boolean;
  checkedDate: string;
  remarks: string;
}

export interface JobCardPhoto {
  id: string;
  stage: 'before' | 'after' | 'damage' | 'inspection';
  dataUrl: string;
  caption: string;
  capturedAt: string;
}

export interface RevisedEstimate {
  id: string;
  date: string;
  estimatedPartsPaise: number;
  estimatedLabourPaise: number;
  estimatedTotalPaise: number;
  customerApproved: boolean;
  note: string;
}

export interface JobCard {
  id: string; // JOB-0001
  customerId: string;
  customerName: string;
  vehicleId: string;
  vehicleNumber: string;
  vehicleType: VehicleType;
  arrivalDate: string; // YYYY-MM-DD
  arrivalTime: string; // HH:mm
  currentKm: number | null;
  complaint: string;
  inspectionNote: string;
  repairDetails: string;
  mechanicId: string;
  mechanicName: string;
  status: JobStatus;
  estimatedPartsPaise: number | null;
  estimatedLabourPaise: number | null;
  estimatedTotalPaise: number | null;
  customerApproved: boolean;
  expectedDeliveryDate: string;
  actualDeliveryDate: string;
  vehicleCondition: string;
  parts: JobCardPartLine[];
  labour: JobCardLabourLine[];
  revisedEstimates: RevisedEstimate[];
  photos: JobCardPhoto[];
  fuelSafetyCheck: FuelSafetyCheck;
  advancePaidPaise: number;
  invoiceId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type InvoiceLineType = 'spare_part' | 'oil' | 'bearing' | 'labour' | 'other';

export interface InvoiceLine {
  id: string;
  lineType: InvoiceLineType;
  itemId?: string;
  serviceId?: string;
  name: string;
  partNumber: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  ratePaise: number;
  discountPaise: number;
  gstRate: number;
  taxPaise: number;
  lineTotalPaise: number;
  costPaise?: number | null;
  stockDeducted?: boolean; // True if already deducted via job card or counter sale
}

export interface Invoice {
  id: string; // INV-0001 or CS-0001
  sourceType: 'job_card' | 'counter_sale' | 'direct_bill';
  jobCardId: string | null;
  customerId: string | null; // null for walk-in
  customerName: string;
  customerMobile: string;
  vehicleId: string | null;
  vehicleNumber: string;
  saleTier: 'retail' | 'wholesale';
  date: string; // YYYY-MM-DD
  isGstBill: boolean;
  isTaxInclusive: boolean;
  lines: InvoiceLine[];
  sparePartsTotalPaise: number;
  oilTotalPaise: number;
  bearingTotalPaise: number;
  labourTotalPaise: number;
  otherChargesPaise: number;
  discountTotalPaise: number;
  taxableValuePaise: number;
  gstTotalPaise: number;
  grandTotalPaise: number;
  advanceAdjustedPaise: number;
  paidPaise: number;
  duePaise: number;
  paymentMode: PaymentMode;
  status: 'paid' | 'partial' | 'unpaid' | 'returned' | 'cancelled';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalesReturn {
  id: string; // SRET-0001
  invoiceId: string;
  customerId: string | null;
  date: string;
  lines: {
    itemId: string;
    itemName: string;
    qty: number;
    unit: string;
    ratePaise: number;
    totalPaise: number;
    condition: 'saleable' | 'damaged' | 'used';
  }[];
  totalPaise: number;
  refundMode: PaymentMode;
  reason: string;
  createdAt: string;
}

export type PaymentDirection = 'in' | 'out';
export type PaymentCategory =
  | 'customer_invoice'
  | 'customer_advance'
  | 'customer_old_due'
  | 'customer_refund'
  | 'supplier_purchase'
  | 'supplier_refund'
  | 'expense'
  | 'salary'
  | 'staff_advance'
  | 'account_transfer'
  | 'other_income';

export interface PaymentRecord {
  id: string; // RCP-0001 / PAY-0001
  date: string;
  direction: PaymentDirection;
  category: PaymentCategory;
  partyType: 'customer' | 'supplier' | 'employee' | 'shop' | 'other';
  partyId: string | null;
  partyName: string;
  invoiceId: string | null;
  purchaseId: string | null;
  jobCardId: string | null;
  amountPaise: number;
  paymentMode: PaymentMode;
  accountId: string; // e.g., ACC-CASH, ACC-BANK, ACC-UPI
  toAccountId?: string; // For transfers
  referenceNumber: string;
  notes: string;
  createdAt: string;
}

export interface Employee {
  id: string; // EMP-0001
  name: string;
  mobile: string;
  role: string;
  mechanicCategory: string;
  joinDate: string;
  monthlySalaryPaise: number | null; // Blank by default
  dailyWagePaise: number | null; // Blank by default
  commissionRatePercent: number | null; // Blank by default
  advanceBalancePaise: number;
  salaryPaidTotalPaise: number;
  notes: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'half_day' | 'leave';
  note: string;
}

export interface ExpenseRecord {
  id: string; // EXP-0001
  date: string;
  category: string;
  description: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  accountId: string;
  billPhotoDataUrl: string | null;
  notes: string;
  createdAt: string;
}

export interface WorkshopAsset {
  id: string; // AST-0001
  name: string;
  category: string;
  purchaseDate: string;
  costPaise: number | null;
  warrantyUntil: string;
  condition: string;
  notes: string;
  createdAt: string;
}

export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

export interface LedgerAccount {
  id: string;
  code: string;
  nameGu: string;
  nameEn: string;
  type: AccountType;
  isPaymentAccount?: boolean;
  openingBalancePaise: number;
  isSystem?: boolean;
}

export interface JournalLine {
  accountId: string;
  accountName: string;
  debitPaise: number;
  creditPaise: number;
}

export interface JournalEntry {
  id: string; // JRN-00001
  date: string;
  description: string;
  referenceType: string;
  referenceId: string;
  lines: JournalLine[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  createdAt: string;
}

export interface WarrantyClaim {
  id: string; // WAR-0001
  date: string;
  customerId: string;
  vehicleId: string;
  jobCardId: string | null;
  invoiceId: string | null;
  itemId: string;
  itemName: string;
  supplierId: string;
  complaint: string;
  supplierStatus: 'પેન્ડિંગ' | 'મંજૂર' | 'રિપ્લેસમેન્ટ મળ્યું' | 'નામંજૂર';
  replacementIssued: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppBackupPayload {
  schemaVersion: number;
  appName: string;
  exportedAt: string;
  data: {
    settings: ShopSettings[];
    customers: Customer[];
    vehicles: Vehicle[];
    vehicleCatalog: VehicleBrandModel[];
    inventory: InventoryItem[];
    labourServices: LabourService[];
    stockMovements: StockMovement[];
    suppliers: Supplier[];
    purchases: Purchase[];
    purchaseReturns: PurchaseReturn[];
    jobCards: JobCard[];
    invoices: Invoice[];
    salesReturns: SalesReturn[];
    payments: PaymentRecord[];
    employees: Employee[];
    attendance: AttendanceRecord[];
    expenses: ExpenseRecord[];
    assets: WorkshopAsset[];
    accounts: LedgerAccount[];
    journalEntries: JournalEntry[];
    warrantyClaims: WarrantyClaim[];
    counters: { key: string; value: number }[];
  };
}
