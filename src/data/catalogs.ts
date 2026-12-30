import type {
  CustomerType,
  FuelType,
  InventoryItem,
  InventoryUnit,
  JobStatus,
  LabourService,
  LedgerAccount,
  PaymentMode,
  ShopSettings,
  VehicleBrandModel,
  VehicleType,
} from '../types/erp';

export const CUSTOMER_TYPES: CustomerType[] = [
  'સામાન્ય ગ્રાહક',
  'રિક્ષા ચાલક',
  'નિયમિત ગ્રાહક',
  'ગેરેજ / મિકેનિક',
  'હોલસેલ ગ્રાહક',
  'કંપની ગ્રાહક',
];

export const VEHICLE_TYPES: VehicleType[] = [
  'ઓટો રિક્ષા',
  'પેસેન્જર રિક્ષા',
  'લોડિંગ રિક્ષા',
  'મોટરસાઈકલ',
  'સ્કૂટર',
  'મોપેડ',
  'અન્ય વાહન',
];

export const FUEL_TYPES: FuelType[] = ['પેટ્રોલ', 'ડીઝલ', 'CNG', 'LPG', 'ઇલેક્ટ્રિક', 'અન્ય'];

export const JOB_STATUSES: JobStatus[] = [
  'વાહન આવેલ છે',
  'તપાસ ચાલુ',
  'અંદાજ આપેલ',
  'ગ્રાહકની મંજૂરી બાકી',
  'રિપેરિંગ ચાલુ',
  'પાર્ટ્સની રાહમાં',
  'રિપેરિંગ પૂર્ણ',
  'ટેસ્ટિંગ ચાલુ',
  'ડિલિવરી માટે તૈયાર',
  'ડિલિવરી પૂર્ણ',
  'રદ થયેલ',
];

export const PAYMENT_MODES: PaymentMode[] = [
  'રોકડ',
  'UPI',
  'બેંક ટ્રાન્સફર',
  'ચેક',
  'કાર્ડ',
  'ઉધાર',
];

export const INVENTORY_UNITS: InventoryUnit[] = [
  'નંગ',
  'સેટ',
  'કિટ',
  'જોડી',
  'બોટલ',
  'લિટર',
  'મિલિલિટર',
  'કિલોગ્રામ',
  'પેકેટ',
  'બોક્સ',
  'મીટર',
];

export const OIL_BRANDS = [
  'Bajaj Genuine',
  'Castrol',
  'Motul',
  'HP Auto Shakti',
  'MAK',
  'Servo',
  'Gulf',
  'Shell',
  'Mobil',
  'Valvoline',
  'Hero Genuine',
  'Honda Genuine',
  'TVS Genuine',
];

export const OIL_PACK_SIZES: { label: string; ml: number | null }[] = [
  { label: '100 ml', ml: 100 },
  { label: '200 ml', ml: 200 },
  { label: '500 ml', ml: 500 },
  { label: '800 ml', ml: 800 },
  { label: '900 ml', ml: 900 },
  { label: '1 litre', ml: 1000 },
  { label: '1.2 litre', ml: 1200 },
  { label: '1.5 litre', ml: 1500 },
  { label: '2 litre', ml: 2000 },
  { label: '2.5 litre', ml: 2500 },
  { label: '3 litre', ml: 3000 },
  { label: '5 litre', ml: 5000 },
  { label: '20 litre', ml: 20000 },
  { label: 'Custom', ml: null },
];

export const BEARING_BRANDS = ['SKF', 'NBC', 'FAG', 'ARB', 'NSK', 'NTN', 'Koyo', 'Timken', 'Other'];

export const EXPENSE_CATEGORIES = [
  'દુકાન ભાડું',
  'વીજળી બિલ',
  'પાણી બિલ',
  'મિકેનિક પગાર',
  'કર્મચારી મજૂરી',
  'ચા અને નાસ્તો',
  'ટ્રાન્સપોર્ટ ખર્ચ',
  'સાધનોની ખરીદી',
  'સાધનોનું રિપેરિંગ',
  'ગેરેજ મશીન મેન્ટેનન્સ',
  'સફાઈ ખર્ચ',
  'મોબાઇલ બિલ',
  'ઇન્ટરનેટ બિલ',
  'બેંક ચાર્જ',
  'માર્કેટિંગ ખર્ચ',
  'અન્ય પરચૂરણ ખર્ચ',
];

export const INITIAL_SHOP_SETTINGS: ShopSettings = {
  id: 'shop_settings',
  shopNameGu: 'તુલસી ઓટો એન્ડ પાર્ટ',
  shopNameEn: 'Tulsi Auto and Part',
  taglineGu: 'રિક્ષા અને બાઈક રિપેરિંગ તથા સ્પેરપાર્ટ્સનો સંપૂર્ણ હિસાબ',
  ownerName: '',
  mobile: '',
  altMobile: '',
  address: '',
  city: '',
  gstin: '',
  registrationNumber: '',
  logoDataUrl: null,
  gstEnabled: false,
  defaultTaxInclusive: false,
  invoicePrefix: 'INV',
  counterBillPrefix: 'CS',
  jobCardPrefix: 'JOB',
  purchasePrefix: 'PUR',
  receiptPrefix: 'RCP',
  financialYearStartMonth: 4,
  currencySymbol: '₹',
  defaultPrinterFormat: 'a4',
  defaultPaymentMode: 'રોકડ',
  termsAndConditions: '',
  theme: 'dark',
  appLockEnabled: false,
  appLockPinHash: null,
  updatedAt: new Date().toISOString(),
};

export const INITIAL_ACCOUNTS: LedgerAccount[] = [
  { id: 'ACC-CASH', code: '1001', nameGu: 'રોકડ ખાતું', nameEn: 'Cash Account', type: 'asset', isPaymentAccount: true, openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-BANK', code: '1002', nameGu: 'બેંક ખાતું', nameEn: 'Bank Account', type: 'asset', isPaymentAccount: true, openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-UPI', code: '1003', nameGu: 'UPI ખાતું', nameEn: 'UPI Account', type: 'asset', isPaymentAccount: true, openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-AR', code: '1100', nameGu: 'ગ્રાહક ખાતાવહી (લેણા)', nameEn: 'Accounts Receivable', type: 'asset', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-INV', code: '1200', nameGu: 'સ્ટોક ખાતું', nameEn: 'Inventory Asset', type: 'asset', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-AP', code: '2001', nameGu: 'સપ્લાયર ખાતાવહી (દેવા)', nameEn: 'Accounts Payable', type: 'liability', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-GST-OUT', code: '2101', nameGu: 'GST આઉટપુટ જવાબદારી', nameEn: 'GST Output Liability', type: 'liability', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-GST-IN', code: '1301', nameGu: 'GST ઇનપુટ ક્રેડિટ', nameEn: 'GST Input Credit', type: 'asset', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-CAP', code: '3001', nameGu: 'માલિકની મૂડી / શરૂઆતની બાકી', nameEn: 'Owner Equity', type: 'equity', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-SALES', code: '4001', nameGu: 'વેચાણ ખાતું (પાર્ટ્સ / ઓઈલ / બેરિંગ)', nameEn: 'Sales Revenue', type: 'income', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-LABOUR', code: '4002', nameGu: 'રિપેરિંગ મજૂરી આવક', nameEn: 'Labour Revenue', type: 'income', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-OTHER-INC', code: '4003', nameGu: 'અન્ય આવક ખાતું', nameEn: 'Other Income', type: 'income', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-SALES-RET', code: '4101', nameGu: 'વેચાણ રિટર્ન', nameEn: 'Sales Returns', type: 'income', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-COGS', code: '5001', nameGu: 'વેચેલા માલની પડતર (COGS)', nameEn: 'Cost of Goods Sold', type: 'expense', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-EXP', code: '5101', nameGu: 'દુકાનનો ખર્ચ ખાતું', nameEn: 'Operating Expenses', type: 'expense', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-SAL', code: '5102', nameGu: 'પગાર અને મજૂરી ખર્ચ', nameEn: 'Salary Expense', type: 'expense', openingBalancePaise: 0, isSystem: true },
  { id: 'ACC-PUR', code: '1201', nameGu: 'ખરીદી ખાતું (મેમો/સંદર્ભ)', nameEn: 'Purchase Tracking', type: 'asset', openingBalancePaise: 0, isSystem: true },
];

export function buildVehicleCatalog(): VehicleBrandModel[] {
  const threeWheelers: [string, string][] = [
    ['Bajaj', 'RE'],
    ['Bajaj', 'Maxima'],
    ['Piaggio', 'Ape'],
    ['TVS', 'King'],
    ['Mahindra', 'Alfa'],
    ['Atul', 'Shakti'],
    ['Atul', 'Gem'],
  ];
  const twoWheelers: [string, string][] = [
    ['Hero', 'Splendor'],
    ['Hero', 'HF Deluxe'],
    ['Hero', 'Passion'],
    ['Honda', 'Shine'],
    ['Honda', 'Activa'],
    ['Honda', 'Dio'],
    ['Bajaj', 'Platina'],
    ['Bajaj', 'CT'],
    ['Bajaj', 'Pulsar'],
    ['Bajaj', 'Discover'],
    ['Bajaj', 'Freedom 125'],
    ['TVS', 'Apache'],
    ['TVS', 'Jupiter'],
    ['TVS', 'XL100'],
    ['Yamaha', 'FZ'],
    ['Suzuki', 'Access'],
    ['Royal Enfield', 'Bullet'],
    ['Royal Enfield', 'Classic'],
  ];

  const list: VehicleBrandModel[] = [];
  threeWheelers.forEach(([brand, model], i) => {
    list.push({ id: `VM-3W-${i + 1}`, vehicleClass: 'three_wheeler', brand, model });
  });
  twoWheelers.forEach(([brand, model], i) => {
    list.push({ id: `VM-2W-${i + 1}`, vehicleClass: 'two_wheeler', brand, model });
  });
  return list;
}

function makeInventoryBlank(partial: Partial<InventoryItem> & Pick<InventoryItem, 'id' | 'name' | 'category' | 'subCategory' | 'unit'>): InventoryItem {
  const now = new Date().toISOString();
  return {
    id: partial.id,
    name: partial.name,
    category: partial.category,
    subCategory: partial.subCategory,
    brand: partial.brand ?? '',
    partNumber: partial.partNumber ?? '',
    barcode: partial.barcode ?? partial.id,
    compatibleVehicle: partial.compatibleVehicle ?? '',
    modelVariantYear: partial.modelVariantYear ?? '',
    unit: partial.unit,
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
    hsnCode: '',
    minStock: null,
    rackLocation: '',
    godownLocation: '',
    supplierId: '',
    photoDataUrl: null,
    warrantyInfo: '',
    notes: partial.notes ?? '',
    oilTrackMode: partial.oilTrackMode,
    saeGrade: partial.saeGrade,
    apiSpec: partial.apiSpec,
    jasoSpec: partial.jasoSpec,
    engineType: partial.engineType,
    packSizeLabel: partial.packSizeLabel,
    packSizeMl: partial.packSizeMl ?? null,
    bottleQty: partial.bottleQty ?? null,
    bulkQtyMl: partial.bulkQtyMl ?? null,
    batchNumber: partial.batchNumber ?? '',
    bearingNumber: partial.bearingNumber,
    bearingType: partial.bearingType,
    sealType: partial.sealType,
    clearanceGrade: partial.clearanceGrade,
    innerDiameterMm: partial.innerDiameterMm ?? '',
    outerDiameterMm: partial.outerDiameterMm ?? '',
    widthMm: partial.widthMm ?? '',
    usageLocation: partial.usageLocation ?? '',
    manufacturerVerified: false,
    isPreloaded: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildPreloadedInventory(): InventoryItem[] {
  const items: InventoryItem[] = [];
  let bp = 1;
  let rp = 1;
  let oil = 1;
  let brg = 1;

  const pad = (n: number, len = 4) => String(n).padStart(len, '0');

  // === 7. BIKE SPARE PARTS MASTER ===
  const bikeGroups: { subCategory: string; names: string[] }[] = [
    {
      subCategory: 'એન્જિન અને પાવરટ્રેન',
      names: [
        'પિસ્ટન', 'પિસ્ટન રિંગ્સ', 'પિસ્ટન કિટ', 'પિસ્ટન પિન', 'સિલિન્ડર બ્લોક',
        'સિલિન્ડર હેડ', 'એન્જિન વાલ્વ', 'વાલ્વ સીલ', 'કેમ શાફ્ટ', 'રોકર આર્મ',
        'ક્રાંક શાફ્ટ', 'કનેક્ટિંગ રોડ', 'સ્પાર્ક પ્લગ', 'કાર્બ્યુરેટર', 'ફ્યુઅલ ઇન્જેક્ટર',
        'એર ફિલ્ટર', 'ઓઈલ ફિલ્ટર', 'ફ્યુઅલ ફિલ્ટર', 'ક્લચ પ્લેટ', 'ક્લચ પ્રેશર પ્લેટ',
        'ક્લચ સેન્ટર', 'ક્લચ હબ', 'ક્લચ સ્પ્રિંગ', 'ટાઈમિંગ ચેઈન', 'ટાઈમિંગ ચેઈન ટેન્શનર',
        'કિક શાફ્ટ', 'કિક લીવર', 'ગિયર લીવર', 'ગિયર શાફ્ટ', 'ગિયર સેટ',
        'એન્જિન ગાસ્કેટ કિટ', 'એન્જિન ઓઈલ સીલ', 'ઓઈલ પંપ',
      ],
    },
    {
      subCategory: 'બ્રેક અને સસ્પેન્શન',
      names: [
        'બ્રેક શૂ', 'બ્રેક પેડ', 'ડિસ્ક પ્લેટ', 'બ્રેક કેલિપર', 'બ્રેક ડ્રમ',
        'બ્રેક કેબલ', 'ક્લચ કેબલ', 'એક્સિલરેટર કેબલ', 'માસ્ટર સિલિન્ડર', 'બ્રેક પાઈપ',
        'ફ્રન્ટ ફોર્ક', 'ફ્રન્ટ શોક એબ્સોર્બર', 'રિયર શોક એબ્સોર્બર', 'ફોર્ક ઓઈલ સીલ',
        'ફોર્ક સ્પ્રિંગ', 'કોન સેટ', 'બ્રેક લીવર', 'ક્લચ લીવર',
      ],
    },
    {
      subCategory: 'વ્હીલ અને ટ્રાન્સમિશન',
      names: [
        'ચેઈન સ્પ્રોકેટ કિટ', 'ડ્રાઇવ ચેઈન', 'ફ્રન્ટ સ્પ્રોકેટ', 'રિયર સ્પ્રોકેટ', 'ટાયર',
        'ટ્યુબ', 'ટ્યુબલેસ વાલ્વ', 'એલોય વ્હીલ', 'સ્પોક રિમ', 'વ્હીલ સ્પોક',
        'વ્હીલ બેરિંગ', 'ફ્રન્ટ એક્સલ', 'રિયર એક્સલ', 'વ્હીલ હબ', 'રબર ડેમ્પર',
      ],
    },
    {
      subCategory: 'ઇલેક્ટ્રિકલ અને લાઈટિંગ',
      names: [
        'બેટરી', 'હેડલાઈટ', 'ટેલલાઈટ', 'ઇન્ડિકેટર', 'હેડલાઈટ બલ્બ', 'LED બલ્બ',
        'સેલ્ફ સ્ટાર્ટર મોટર', 'સ્ટાર્ટર રીલે', 'વાયરિંગ હાર્નેસ', 'CDI યુનિટ',
        'ઇગ્નીશન કોઈલ', 'રેક્ટિફાયર', 'RR યુનિટ', 'મેગ્નેટ કોઈલ', 'સ્ટેટર કોઈલ',
        'હોર્ન', 'ફ્યુઝ', 'ઇગ્નીશન સ્વીચ', 'હેન્ડલબાર સ્વીચ', 'સ્પાર્ક પ્લગ કેપ',
      ],
    },
    {
      subCategory: 'બોડી અને કંટ્રોલ પાર્ટ્સ',
      names: [
        'હેન્ડલબાર', 'હેન્ડલ ગ્રિપ', 'સાઈડ મિરર', 'સ્પીડોમીટર', 'ઓડોમીટર',
        'સ્પીડોમીટર કેબલ', 'પેટ્રોલ ટેન્ક', 'ટેન્ક કેપ', 'પેટ્રોલ કોક', 'ફ્રન્ટ મડગાર્ડ',
        'રિયર મડગાર્ડ', 'ફૂટરેસ્ટ', 'સાઈડ સ્ટેન્ડ', 'મેઈન સ્ટેન્ડ', 'સાઈલેન્સર',
        'એક્ઝોસ્ટ પાઈપ', 'સીટ', 'સીટ કવર', 'સાઈડ પેનલ', 'હેડલાઈટ વાઈઝર',
        'નંબર પ્લેટ બ્રેકેટ', 'ચેઈન કવર', 'લેગ ગાર્ડ',
      ],
    },
    {
      subCategory: 'સ્કૂટર અને CVT પાર્ટ્સ',
      names: [
        'CVT ડ્રાઇવ બેલ્ટ', 'વેરિએટર કિટ', 'રોલર સેટ', 'ક્લચ શૂ એસેમ્બલી', 'ક્લચ બેલ',
        'સ્લાઇડર સેટ', 'સ્કૂટર એર ફિલ્ટર', 'સ્કૂટર કિક ગિયર', 'સ્કૂટર ગિયર ઓઈલ સીલ',
        'સીટ લોક', 'સ્કૂટર બોડી પેનલ',
      ],
    },
  ];

  for (const group of bikeGroups) {
    for (const name of group.names) {
      const unit: InventoryUnit = name.includes('કિટ') ? 'કિટ' : name.includes('સેટ') ? 'સેટ' : 'નંગ';
      items.push(
        makeInventoryBlank({
          id: `BP-${pad(bp++)}`,
          name,
          category: 'bike_part',
          subCategory: group.subCategory,
          compatibleVehicle: group.subCategory.includes('સ્કૂટર') ? 'સ્કૂટર' : 'મોટરસાઈકલ / સ્કૂટર',
          unit,
        })
      );
    }
  }

  // === 8. AUTO RICKSHAW SPARE PARTS MASTER ===
  const rickshawGroups: { subCategory: string; names: string[]; note?: string }[] = [
    {
      subCategory: 'CNG અને ફ્યુઅલ સિસ્ટમ',
      names: [
        'CNG રેગ્યુલેટર', 'CNG રિડ્યુસર', 'ફિલર કનેક્ટર યુનિટ', 'CNG ફિલર નોઝલ',
        'પ્રેશર ગેજ', 'હાઈ પ્રેશર પાઈપ', 'CNG ફિલ્ટર', 'ECU યુનિટ',
        'CNG સોલેનોઇડ વાલ્વ', 'CNG ઇન્જેક્ટર', 'ફ્યુઅલ સિલેક્ટર સ્વીચ', 'CNG સેન્સર',
        'થ્રોટલ બોડી', 'CNG સ્પાર્ક પ્લગ', 'પેટ્રોલ ફ્યુઅલ પંપ', 'પેટ્રોલ ફિલ્ટર', 'કાર્બ્યુરેટર',
      ],
    },
    {
      subCategory: 'એન્જિન અને ક્લચ',
      names: [
        'પિસ્ટન એસેમ્બલી', 'પિસ્ટન રિંગ્સ', 'સિલિન્ડર બ્લોક', 'સિલિન્ડર હેડ',
        'ક્રાંક શાફ્ટ', 'કનેક્ટિંગ રોડ', 'એન્જિન બેરિંગ', 'કેમ શાફ્ટ', 'વાલ્વ સેટ',
        'એર ફિલ્ટર', 'ઓઈલ ફિલ્ટર', 'ક્લચ પ્લેટ', 'ક્લચ સેન્ટર', 'ક્લચ પ્રેશર પ્લેટ',
        'ક્લચ સ્પ્રિંગ', 'ગિયર સેટ', 'ગિયર શાફ્ટ', 'ડિફરન્શિયલ હાઉસિંગ',
        'ડિફરન્શિયલ ગિયર્સ', 'ડિફરન્શિયલ બેરિંગ', 'એક્ઝોસ્ટ', 'સાઈલેન્સર',
        'એન્જિન ગાસ્કેટ કિટ', 'એન્જિન માઉન્ટિંગ', 'ગિયરબોક્સ માઉન્ટિંગ', 'ઓઈલ સીલ',
      ],
    },
    {
      subCategory: 'ડીઝલ રિક્ષાના પાર્ટ્સ',
      note: 'દરેક ડીઝલ રિક્ષા મોડેલની સુસંગતતા અલગ હોવાથી મેન્યુઅલી ખાતરી કરવી.',
      names: [
        'ડીઝલ ફ્યુઅલ ઇન્જેક્ટર', 'ઇન્જેક્ટર નોઝલ', 'ડીઝલ ઇન્જેક્શન પંપ', 'ફ્યુઅલ પંપ',
        'ડીઝલ ફિલ્ટર', 'વોટર સેપરેટર', 'ગ્લો પ્લગ', 'ડીઝલ ફ્યુઅલ પાઈપ',
        'ફ્યુઅલ રિટર્ન પાઈપ', 'સિલિન્ડર લાઇનર', 'એન્જિન પિસ્ટન કિટ', 'કનેક્ટિંગ રોડ બેરિંગ',
        'ક્રાંક બેરિંગ', 'થ્રસ્ટ વોશર', 'હેડ ગાસ્કેટ', 'ઓઈલ પંપ', 'વોટર પંપ',
        'રેડિયેટર', 'કૂલિંગ ફેન', 'ફેન બેલ્ટ', 'થર્મોસ્ટેટ', 'રેડિયેટર હોઝ',
        'કૂલન્ટ ટેન્ક', 'સ્ટાર્ટર મોટર', 'અલ્ટરનેટર', 'ડીઝલ એન્જિન માઉન્ટિંગ',
      ],
    },
    {
      subCategory: 'કેબલ્સ',
      names: [
        'ક્લચ કેબલ', 'ગિયર કેબલ', 'એક્સિલરેટર કેબલ', 'બ્રેક કેબલ',
        'સ્પીડોમીટર કેબલ', 'હેન્ડબ્રેક કેબલ', 'ચોક કેબલ',
      ],
    },
    {
      subCategory: 'બ્રેક અને સસ્પેન્શન',
      names: [
        'બ્રેક શૂ સેટ', 'બ્રેક ડ્રમ', 'માસ્ટર સિલિન્ડર', 'વ્હીલ સિલિન્ડર', 'બ્રેક પાઈપ',
        'બ્રેક હોઝ', 'ફ્રન્ટ શોક એબ્સોર્બર', 'રિયર શોક એબ્સોર્બર', 'ફોર્ક કોન સેટ',
        'સ્ટીયરિંગ કોલમ', 'રિયર વ્હીલ એક્સલ', 'વ્હીલ રિમ', 'વ્હીલ હબ',
        'સસ્પેન્શન બુશ', 'સસ્પેન્શન સ્પ્રિંગ', 'એક્સલ ઓઈલ સીલ',
      ],
    },
    {
      subCategory: 'ઇલેક્ટ્રિકલ અને બોડી',
      names: [
        'હેડલાઈટ', 'ટેલલાઈટ', 'ઇન્ડિકેટર', 'હેન્ડલબાર સ્વીચ', 'વાયરિંગ હાર્નેસ',
        'બેટરી', 'હોર્ન', 'ફ્યુઝ', 'ઇગ્નીશન સ્વીચ', 'વાઈપર મોટર', 'વાઈપર બ્લેડ',
        'ફ્રન્ટ મડગાર્ડ', 'ગ્લાસ ફ્રેમ', 'વિન્ડસ્ક્રીન ગ્લાસ', 'બોર્ડ પેનલ',
        'હૂડ / છત', 'સીટ', 'સીટ કવર', 'રિક્ષા ફ્લોર મેટ', 'સાઈડ મિરર', 'લોડિંગ બોડી પાર્ટ્સ',
      ],
    },
  ];

  for (const group of rickshawGroups) {
    for (const name of group.names) {
      const unit: InventoryUnit = name.includes('કિટ') ? 'કિટ' : name.includes('સેટ') ? 'સેટ' : 'નંગ';
      items.push(
        makeInventoryBlank({
          id: `RP-${pad(rp++)}`,
          name,
          category: 'rickshaw_part',
          subCategory: group.subCategory,
          compatibleVehicle: 'ઓટો રિક્ષા',
          unit,
          notes: group.note ?? '',
        })
      );
    }
  }

  // === 9. ENGINE OIL AND LUBRICANT MASTER ===
  const oilGroups: { subCategory: string; category: 'oil_lubricant' | 'consumable'; compatible: string; names: { name: string; sae?: string; api?: string; jaso?: string; unit?: InventoryUnit }[] }[] = [
    {
      subCategory: 'ઓટો રિક્ષા ઓઈલ',
      category: 'oil_lubricant',
      compatible: 'ઓટો રિક્ષા',
      names: [
        { name: '20W-50 CNG Special', sae: '20W-50' },
        { name: '10W-30', sae: '10W-30' },
        { name: '2T CNG Oil', sae: '2T' },
        { name: '2T Petrol Oil', sae: '2T' },
        { name: '15W-40 API CI-4', sae: '15W-40', api: 'CI-4' },
        { name: '15W-40 API CH-4', sae: '15W-40', api: 'CH-4' },
        { name: '20W-40', sae: '20W-40' },
        { name: '80W-90 Gear Oil API GL-4', sae: '80W-90', api: 'GL-4' },
        { name: '85W-140 Gear Oil', sae: '85W-140' },
        { name: 'Differential Oil' },
        { name: 'Transmission Oil' },
      ],
    },
    {
      subCategory: 'મોટરસાઈકલ અને સ્કૂટર ઓઈલ',
      category: 'oil_lubricant',
      compatible: 'મોટરસાઈકલ / સ્કૂટર',
      names: [
        { name: '10W-30 4T', sae: '10W-30' },
        { name: '20W-40 4T', sae: '20W-40' },
        { name: '20W-50 4T', sae: '20W-50' },
        { name: '15W-50 Semi Synthetic', sae: '15W-50' },
        { name: '15W-50 Fully Synthetic', sae: '15W-50' },
        { name: 'CNG Compatible 4T Oil' },
        { name: 'JASO MA', jaso: 'JASO MA' },
        { name: 'JASO MA2', jaso: 'JASO MA2' },
        { name: 'JASO MB Scooter Oil', jaso: 'JASO MB' },
        { name: 'Fork Oil 10W', sae: '10W' },
        { name: 'Fork Oil 20W', sae: '20W' },
        { name: 'Scooter Gear Oil' },
      ],
    },
    {
      subCategory: 'અન્ય લુબ્રિકન્ટ્સ અને કન્ઝ્યુમેબલ્સ',
      category: 'consumable',
      compatible: 'તમામ વાહન',
      names: [
        { name: 'DOT 3 Brake Fluid', unit: 'બોટલ' },
        { name: 'DOT 4 Brake Fluid', unit: 'બોટલ' },
        { name: 'Coolant', unit: 'બોટલ' },
        { name: 'Multipurpose Grease', unit: 'કિલોગ્રામ' },
        { name: 'Bearing Grease', unit: 'કિલોગ્રામ' },
        { name: 'Chain Lubricant', unit: 'બોટલ' },
        { name: 'Chain Cleaner', unit: 'બોટલ' },
        { name: 'Carburetor Cleaner', unit: 'બોટલ' },
        { name: 'Brake Cleaner', unit: 'બોટલ' },
        { name: 'Engine Flush', unit: 'બોટલ' },
        { name: 'Distilled Battery Water', unit: 'બોટલ' },
        { name: 'Gasket Sealant', unit: 'નંગ' },
        { name: 'Cleaning Cloth', unit: 'નંગ' },
        { name: 'Workshop Cleaning Material', unit: 'પેકેટ' },
      ],
    },
  ];

  for (const group of oilGroups) {
    for (const entry of group.names) {
      items.push(
        makeInventoryBlank({
          id: `OIL-${pad(oil++)}`,
          name: entry.name,
          category: group.category,
          subCategory: group.subCategory,
          compatibleVehicle: group.compatible,
          unit: entry.unit ?? 'લિટર',
          oilTrackMode: group.category === 'oil_lubricant' ? 'packaged' : undefined,
          saeGrade: entry.sae ?? '',
          apiSpec: entry.api ?? '',
          jasoSpec: entry.jaso ?? '',
          notes: 'કેટલોગ સૂચન માત્ર છે. વાહનનું મોડેલ, એન્જિન વેરિએન્ટ, વર્ષ અને ઉત્પાદકની ભલામણ ચકાસીને જ વાપરવું.',
        })
      );
    }
  }

  // === 10. BEARING MASTER (Separate SKUs preserving exact designations & suffixes) ===
  const rickshawBearings = [
    '6301-2RS', '6204-2RS', '6204', 'SL3520', '6305', '6205',
    '1838001 C3', '6204ZZ', '16007', '98205', 'L25N',
    'Steering Cone Set', 'Steering Steel Balls',
  ];
  const bikeBearings = [
    '6301-2RS', '6300-2RS', '6202-2RS', '6302-2RS', '6004-2RS', '6203-2RS',
    '6304 C3', '6205 C3', '6305 C3', '6201', '6203', '6001', '6006', '6002', '6003',
  ];

  const seenBearing = new Set<string>();
  const addBearing = (ref: string, vehicleClass: string, subCategory: string) => {
    // Merge exact duplicate catalog ref (e.g., 6301-2RS) while noting both vehicle classes;
    // keep distinct suffixes (e.g. 6204 vs 6204-2RS vs 6204ZZ) strictly separate!
    if (seenBearing.has(ref)) {
      const existing = items.find((it) => it.bearingNumber === ref);
      if (existing && !existing.compatibleVehicle.includes(vehicleClass)) {
        existing.compatibleVehicle = `${existing.compatibleVehicle} / ${vehicleClass}`;
      }
      return;
    }
    seenBearing.add(ref);
    const sealType = ref.includes('2RS') ? '2RS (રબર સીલ)' : ref.includes('ZZ') ? 'ZZ (મેટલ શીલ્ડ)' : ref.includes('C3') ? 'ઓપન' : '';
    const clearanceGrade = ref.includes('C3') ? 'C3' : '';
    items.push(
      makeInventoryBlank({
        id: `BRG-${pad(brg++)}`,
        name: `બેરિંગ ${ref}`,
        category: 'bearing',
        subCategory,
        partNumber: ref,
        bearingNumber: ref,
        sealType,
        clearanceGrade,
        bearingType: ref.includes('Steering') ? 'સ્ટીયરિંગ' : 'બોલ બેરિંગ',
        compatibleVehicle: vehicleClass,
        unit: ref.includes('Set') ? 'સેટ' : 'નંગ',
        notes: 'અલગ-અલગ બ્રાન્ડ, સીલ પ્રકાર અથવા ક્લિયરન્સ ગ્રેડ માટે અલગ SKU બનાવો. સુસંગતતા મેન્યુઅલી ચકાસવી.',
      })
    );
  };

  rickshawBearings.forEach((b) => addBearing(b, 'ઓટો રિક્ષા', 'રિક્ષા બેરિંગ'));
  bikeBearings.forEach((b) => addBearing(b, 'મોટરસાઈકલ', 'બાઈક બેરિંગ'));

  return items;
}

export function buildPreloadedLabourServices(): LabourService[] {
  const now = new Date().toISOString();
  let idx = 1;
  const pad = (n: number) => String(n).padStart(4, '0');

  const groups: { category: string; vehicleType: string; safety?: boolean; names: string[] }[] = [
    {
      category: 'જનરલ સર્વિસ',
      vehicleType: 'તમામ વાહન',
      names: [
        'બાઈક જનરલ સર્વિસ', 'સ્કૂટર જનરલ સર્વિસ', 'પેટ્રોલ રિક્ષા જનરલ સર્વિસ',
        'CNG રિક્ષા જનરલ સર્વિસ', 'ડીઝલ રિક્ષા જનરલ સર્વિસ', 'એન્જિન ઓઈલ બદલવાની મજૂરી',
        'ગિયર ઓઈલ બદલવાની મજૂરી', 'ડિફરન્શિયલ ઓઈલ બદલવાની મજૂરી', 'એર ફિલ્ટર સફાઈ',
        'એર ફિલ્ટર બદલવું', 'ઓઈલ ફિલ્ટર બદલવું', 'સ્પાર્ક પ્લગ બદલવો',
        'ચેઈન સફાઈ અને લુબ્રિકેશન', 'વાહન વોશિંગ', 'સંપૂર્ણ વાહન તપાસ',
      ],
    },
    {
      category: 'એન્જિન રિપેરિંગ',
      vehicleType: 'તમામ વાહન',
      names: [
        'એન્જિન ખોલવાની મજૂરી', 'એન્જિન ફિટિંગ', 'સંપૂર્ણ એન્જિન ઓવરહોલ',
        'હાફ એન્જિન રિપેરિંગ', 'પિસ્ટન રિંગ બદલવા', 'પિસ્ટન કિટ ફિટિંગ',
        'સિલિન્ડર હેડ રિપેરિંગ', 'વાલ્વ રિપેરિંગ', 'ટાઈમિંગ ચેઈન બદલવી',
        'ક્રાંક શાફ્ટ રિપેરિંગ', 'કનેક્ટિંગ રોડ બદલવો', 'એન્જિન ગાસ્કેટ બદલવી',
        'એન્જિન ઓઈલ લીક રિપેરિંગ', 'કાર્બ્યુરેટર સર્વિસ', 'ફ્યુઅલ ઇન્જેક્ટર સર્વિસ',
        'થ્રોટલ બોડી સર્વિસ', 'એન્જિન ડાયગ્નોસ્ટિક તપાસ', 'ડીઝલ પંપ તપાસ',
        'ડીઝલ ઇન્જેક્ટર તપાસ', 'રેડિયેટર અને કૂલિંગ સિસ્ટમ સર્વિસ',
      ],
    },
    {
      category: 'ક્લચ અને ટ્રાન્સમિશન',
      vehicleType: 'તમામ વાહન',
      names: [
        'ક્લચ પ્લેટ બદલવી', 'ક્લચ એસેમ્બલી રિપેરિંગ', 'ગિયરબોક્સ ખોલવું',
        'ગિયરબોક્સ રિપેરિંગ', 'ગિયર શાફ્ટ બદલવો', 'ડિફરન્શિયલ રિપેરિંગ',
        'ડિફરન્શિયલ બેરિંગ બદલવું', 'ચેઈન સ્પ્રોકેટ કિટ ફિટિંગ', 'ચેઈન એડજસ્ટમેન્ટ',
        'કિક શાફ્ટ રિપેરિંગ', 'સ્કૂટર CVT સર્વિસ', 'સ્કૂટર ડ્રાઇવ બેલ્ટ બદલવો',
        'વેરિએટર અને રોલર બદલવા',
      ],
    },
    {
      category: 'બ્રેક અને સસ્પેન્શન',
      vehicleType: 'તમામ વાહન',
      names: [
        'ફ્રન્ટ બ્રેક સર્વિસ', 'રિયર બ્રેક સર્વિસ', 'બ્રેક શૂ બદલવા',
        'ડિસ્ક બ્રેક પેડ બદલવા', 'બ્રેક ડ્રમ રિપેરિંગ', 'માસ્ટર સિલિન્ડર બદલવો',
        'બ્રેક ઓઈલ બદલવું', 'બ્રેક કેબલ બદલવી', 'ફ્રન્ટ શોકઅપ રિપેરિંગ',
        'રિયર શોકઅપ બદલવું', 'ફોર્ક ઓઈલ સીલ બદલવી', 'ફોર્ક ઓઈલ બદલવું',
        'સ્ટીયરિંગ કોન સેટ બદલવો', 'સસ્પેન્શન બુશ બદલવી',
      ],
    },
    {
      category: 'વ્હીલ અને ટાયર',
      vehicleType: 'તમામ વાહન',
      names: [
        'ટાયર ફિટિંગ', 'ટ્યુબ બદલવી', 'પંચર રિપેરિંગ', 'ટ્યુબલેસ પંચર રિપેરિંગ',
        'ફ્રન્ટ વ્હીલ બેરિંગ બદલવું', 'રિયર વ્હીલ બેરિંગ બદલવું', 'વ્હીલ રિમ બદલવી',
        'વ્હીલ હબ રિપેરિંગ', 'એક્સલ બદલવો', 'વ્હીલ એલાઈન્મેન્ટ તપાસ', 'ટાયર પ્રેશર તપાસ',
      ],
    },
    {
      category: 'ઇલેક્ટ્રિકલ રિપેરિંગ',
      vehicleType: 'તમામ વાહન',
      names: [
        'ઇલેક્ટ્રિકલ તપાસ', 'વાયરિંગ રિપેરિંગ', 'સંપૂર્ણ વાયરિંગ ફિટિંગ',
        'બેટરી બદલવી', 'બેટરી ચાર્જિંગ', 'સેલ્ફ સ્ટાર્ટર રિપેરિંગ',
        'અલ્ટરનેટર રિપેરિંગ', 'હેડલાઈટ બદલવી', 'ઇન્ડિકેટર રિપેરિંગ',
        'હોર્ન ફિટિંગ', 'CDI યુનિટ બદલવું', 'RR યુનિટ બદલવું',
        'ઇગ્નીશન કોઈલ બદલવી', 'ફ્યુઝ બદલવો', 'મીટર રિપેરિંગ',
      ],
    },
    {
      category: 'CNG રિક્ષા સર્વિસ',
      vehicleType: 'ઓટો રિક્ષા',
      safety: true,
      names: [
        'CNG સિસ્ટમ તપાસ', 'CNG ફિલ્ટર સર્વિસ', 'CNG રેગ્યુલેટર તપાસ',
        'CNG લીક તપાસ', 'CNG ફ્યુઅલ સિસ્ટમ ડાયગ્નોસ્ટિક', 'CNG ઇન્જેક્ટર સર્વિસ',
        'CNG સ્પાર્ક પ્લગ બદલવો', 'CNG ECU ડાયગ્નોસ્ટિક', 'અધિકૃત CNG સિસ્ટમ સર્વિસ',
      ],
    },
    {
      category: 'બોડી અને અન્ય મજૂરી',
      vehicleType: 'તમામ વાહન',
      names: [
        'સાઈડ મિરર ફિટિંગ', 'સીટ કવર ફિટિંગ', 'મડગાર્ડ ફિટિંગ', 'રિક્ષા હૂડ ફિટિંગ',
        'ગ્લાસ ફિટિંગ', 'વાઈપર રિપેરિંગ', 'બોડી પાર્ટ ફિટિંગ', 'હેન્ડલ ફિટિંગ',
        'ક્લચ કેબલ બદલવી', 'ગિયર કેબલ બદલવી', 'એક્સિલરેટર કેબલ બદલવી',
        'સ્પીડોમીટર કેબલ બદલવી', 'બહાર જઈને રિપેરિંગ', 'વાહન ટોઇંગ ચાર્જ',
        'ઇમરજન્સી સર્વિસ', 'અન્ય રિપેરિંગ મજૂરી',
      ],
    },
  ];

  const services: LabourService[] = [];
  for (const g of groups) {
    for (const name of g.names) {
      services.push({
        id: `SRV-${pad(idx++)}`,
        name,
        category: g.category,
        applicableVehicleType: name.includes('રિક્ષા') ? 'ઓટો રિક્ષા' : name.includes('સ્કૂટર') ? 'સ્કૂટર' : name.includes('બાઈક') ? 'મોટરસાઈકલ' : g.vehicleType,
        standardRatePaise: null, // MUST remain blank!
        estimatedMinutes: null,
        mechanicCommissionPaise: null, // MUST remain blank!
        warrantyPeriod: '', // Blank by default!
        requiresSafetyCheck: Boolean(g.safety),
        notes: g.safety ? 'ફક્ત બિલિંગ અને નોંધ માટે. અધિકૃત ટેકનિશિયન અને સુરક્ષા ચકાસણી ફરજિયાત નોંધો.' : '',
        isPreloaded: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  return services;
}
