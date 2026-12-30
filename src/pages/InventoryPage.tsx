import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit3,
  Barcode,
  ScanBarcode,
  SlidersHorizontal,
  Wrench,
  Droplets,
  CircleDot,
  History,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { getDB, nextSequentialId } from '../db/database';
import { adjustStock, setOpeningStock } from '../db/engine';
import { useApp } from '../contexts/AppContext';
import { usePdfExport } from '../utils/usePdfExport';
import { BEARING_BRANDS, INVENTORY_UNITS, OIL_BRANDS, OIL_PACK_SIZES } from '../data/catalogs';
import type {
  InventoryItem,
  InventoryUnit,
  ItemCategory,
  LabourService,
  StockMovement,
  Supplier,
} from '../types/erp';
import {
  formatCurrency,
  formatCurrencyStrict,
  formatDateDDMMYYYY,
  formatNumberIN,
  formatOilQuantity,
  paiseToInputString,
  rupeesToPaise,
} from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { PhotoPicker } from '../components/ui/PhotoPicker';
import { BarcodeLabelModal, BarcodeScannerModal } from '../components/ui/BarcodeModal';

type InvTab = 'all' | 'bike_part' | 'rickshaw_part' | 'oil_lubricant' | 'bearing' | 'labour' | 'movements';

export const InventoryPage: React.FC = () => {
  const { privacyMode, dataVersion, bumpDataVersion, notify } = useApp();
  const { exporting, downloadPdf } = usePdfExport();
  const [tab, setTab] = useState<InvTab>('all');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [services, setServices] = useState<LabourService[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [barcodeItem, setBarcodeItem] = useState<InventoryItem | null>(null);

  // Item Edit/Add Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [itemForm, setItemForm] = useState<Record<string, string | boolean | null>>({});

  // Stock Adjustment Modal
  const [adjItem, setAdjItem] = useState<InventoryItem | null>(null);
  const [adjMode, setAdjMode] = useState<'opening' | 'add' | 'remove' | 'damaged' | 'warranty'>('opening');
  const [adjQty, setAdjQty] = useState('');
  const [adjCost, setAdjCost] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // Labour Service Edit Modal
  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [editingSrv, setEditingSrv] = useState<LabourService | null>(null);
  const [srvForm, setSrvForm] = useState({
    name: '',
    category: 'જનરલ સર્વિસ',
    applicableVehicleType: 'તમામ વાહન',
    standardRate: '',
    estimatedMinutes: '',
    mechanicCommission: '',
    warrantyPeriod: '',
    notes: '',
  });

  const load = useCallback(async () => {
    const db = await getDB();
    const [it, srv, mov, sup] = await Promise.all([
      db.getAll('inventory'),
      db.getAll('labourServices'),
      db.getAll('stockMovements'),
      db.getAll('suppliers'),
    ]);
    setItems(it.sort((a, b) => a.id.localeCompare(b.id)));
    setServices(srv.sort((a, b) => a.id.localeCompare(b.id)));
    setMovements(mov.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setSuppliers(sup);
  }, []);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  const subCategories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (tab === 'all' || tab === 'labour' || tab === 'movements' || i.category === tab || (tab === 'oil_lubricant' && i.category === 'consumable')) {
        set.add(i.subCategory);
      }
    });
    return Array.from(set);
  }, [items, tab]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (tab === 'oil_lubricant') {
        if (i.category !== 'oil_lubricant' && i.category !== 'consumable') return false;
      } else if (tab !== 'all' && tab !== 'labour' && tab !== 'movements' && i.category !== tab) {
        return false;
      }
      if (subFilter && i.subCategory !== subFilter) return false;
      if (stockFilter === 'unconfigured' && i.isStockConfigured) return false;
      if (stockFilter === 'low' && (!i.isStockConfigured || i.minStock === null || i.currentQty > i.minStock || i.currentQty <= 0)) return false;
      if (stockFilter === 'out' && (!i.isStockConfigured || i.currentQty > 0)) return false;
      if (stockFilter === 'configured' && !i.isStockConfigured) return false;
      if (!q) return true;
      return `${i.id} ${i.name} ${i.partNumber} ${i.barcode} ${i.brand} ${i.bearingNumber ?? ''} ${i.saeGrade ?? ''} ${i.subCategory} ${i.compatibleVehicle}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, tab, subFilter, stockFilter, search]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (!q) return true;
      return `${s.id} ${s.name} ${s.category} ${s.applicableVehicleType}`.toLowerCase().includes(q);
    });
  }, [services, search]);

  const stats = useMemo(() => {
    const configured = items.filter((i) => i.isStockConfigured);
    const low = configured.filter((i) => i.minStock !== null && i.currentQty > 0 && i.currentQty <= i.minStock);
    const out = configured.filter((i) => i.currentQty <= 0);
    const totalVal = configured.reduce((s, i) => s + Math.round(i.currentQty * (i.avgCostPaise ?? i.purchaseRatePaise ?? 0)), 0);
    return { total: items.length, configured: configured.length, unconfigured: items.length - configured.length, low: low.length, out: out.length, totalVal };
  }, [items]);

  const openItemNew = (defaultCategory: ItemCategory = tab === 'bike_part' || tab === 'rickshaw_part' || tab === 'oil_lubricant' || tab === 'bearing' ? tab : 'bike_part') => {
    setEditingItem(null);
    setItemForm({
      name: '',
      category: defaultCategory,
      subCategory: '',
      brand: '',
      partNumber: '',
      barcode: '',
      compatibleVehicle: '',
      modelVariantYear: '',
      unit: defaultCategory === 'oil_lubricant' ? 'લિટર' : 'નંગ',
      purchaseRate: '',
      sellingRate: '',
      mrp: '',
      wholesaleRate: '',
      gstRate: '',
      hsnCode: '',
      minStock: '',
      rackLocation: '',
      godownLocation: '',
      supplierId: '',
      warrantyInfo: '',
      notes: '',
      photoDataUrl: null,
      oilTrackMode: 'packaged',
      saeGrade: '',
      apiSpec: '',
      jasoSpec: '',
      engineType: '',
      packSizeLabel: '',
      packSizeMl: '',
      batchNumber: '',
      bearingNumber: '',
      bearingType: '',
      sealType: '',
      clearanceGrade: '',
      innerDiameterMm: '',
      outerDiameterMm: '',
      widthMm: '',
      usageLocation: '',
      manufacturerVerified: false,
    });
    setItemModalOpen(true);
  };

  const openItemEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      category: item.category,
      subCategory: item.subCategory,
      brand: item.brand,
      partNumber: item.partNumber,
      barcode: item.barcode,
      compatibleVehicle: item.compatibleVehicle,
      modelVariantYear: item.modelVariantYear,
      unit: item.unit,
      purchaseRate: paiseToInputString(item.purchaseRatePaise),
      sellingRate: paiseToInputString(item.sellingRatePaise),
      mrp: paiseToInputString(item.mrpPaise),
      wholesaleRate: paiseToInputString(item.wholesaleRatePaise),
      gstRate: item.gstRate !== null ? String(item.gstRate) : '',
      hsnCode: item.hsnCode,
      minStock: item.minStock !== null ? String(item.minStock) : '',
      rackLocation: item.rackLocation,
      godownLocation: item.godownLocation,
      supplierId: item.supplierId,
      warrantyInfo: item.warrantyInfo,
      notes: item.notes,
      photoDataUrl: item.photoDataUrl,
      oilTrackMode: item.oilTrackMode || 'packaged',
      saeGrade: item.saeGrade || '',
      apiSpec: item.apiSpec || '',
      jasoSpec: item.jasoSpec || '',
      engineType: item.engineType || '',
      packSizeLabel: item.packSizeLabel || '',
      packSizeMl: item.packSizeMl ? String(item.packSizeMl) : '',
      batchNumber: item.batchNumber || '',
      bearingNumber: item.bearingNumber || '',
      bearingType: item.bearingType || '',
      sealType: item.sealType || '',
      clearanceGrade: item.clearanceGrade || '',
      innerDiameterMm: item.innerDiameterMm || '',
      outerDiameterMm: item.outerDiameterMm || '',
      widthMm: item.widthMm || '',
      usageLocation: item.usageLocation || '',
      manufacturerVerified: Boolean(item.manufacturerVerified),
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = async () => {
    const name = String(itemForm.name || '').trim();
    if (!name) {
      notify('કૃપા કરીને વસ્તુનું નામ દાખલ કરો.', 'error');
      return;
    }
    const db = await getDB();
    const cat = itemForm.category as ItemCategory;
    const prefix = cat === 'bike_part' ? 'BP' : cat === 'rickshaw_part' ? 'RP' : cat === 'bearing' ? 'BRG' : 'OIL';
    const id = editingItem ? editingItem.id : await nextSequentialId(`inv_${prefix}`, `${prefix}C`, 4);
    const now = new Date().toISOString();
    const pr = rupeesToPaise(itemForm.purchaseRate as string);
    const record: InventoryItem = {
      id,
      name,
      category: cat,
      subCategory: String(itemForm.subCategory || 'અન્ય'),
      brand: String(itemForm.brand || '').trim(),
      partNumber: String(itemForm.partNumber || '').trim(),
      barcode: String(itemForm.barcode || id).trim(),
      compatibleVehicle: String(itemForm.compatibleVehicle || '').trim(),
      modelVariantYear: String(itemForm.modelVariantYear || '').trim(),
      unit: (itemForm.unit as InventoryUnit) || 'નંગ',
      isStockConfigured: editingItem ? editingItem.isStockConfigured : false,
      openingQty: editingItem ? editingItem.openingQty : null,
      purchasedQty: editingItem ? editingItem.purchasedQty : 0,
      soldQty: editingItem ? editingItem.soldQty : 0,
      currentQty: editingItem ? editingItem.currentQty : 0,
      reservedQty: editingItem ? editingItem.reservedQty : 0,
      damagedQty: editingItem ? editingItem.damagedQty : 0,
      purchaseRatePaise: pr,
      avgCostPaise: editingItem?.avgCostPaise ?? pr,
      sellingRatePaise: rupeesToPaise(itemForm.sellingRate as string),
      mrpPaise: rupeesToPaise(itemForm.mrp as string),
      wholesaleRatePaise: rupeesToPaise(itemForm.wholesaleRate as string),
      gstRate: itemForm.gstRate !== '' ? Number(itemForm.gstRate) : null,
      hsnCode: String(itemForm.hsnCode || '').trim(),
      minStock: itemForm.minStock !== '' ? Number(itemForm.minStock) : null,
      rackLocation: String(itemForm.rackLocation || '').trim(),
      godownLocation: String(itemForm.godownLocation || '').trim(),
      supplierId: String(itemForm.supplierId || ''),
      photoDataUrl: (itemForm.photoDataUrl as string | null) ?? null,
      warrantyInfo: String(itemForm.warrantyInfo || '').trim(),
      notes: String(itemForm.notes || '').trim(),
      oilTrackMode: cat === 'oil_lubricant' ? ((itemForm.oilTrackMode as 'packaged' | 'bulk') || 'packaged') : undefined,
      saeGrade: String(itemForm.saeGrade || ''),
      apiSpec: String(itemForm.apiSpec || ''),
      jasoSpec: String(itemForm.jasoSpec || ''),
      engineType: String(itemForm.engineType || ''),
      packSizeLabel: String(itemForm.packSizeLabel || ''),
      packSizeMl: itemForm.packSizeMl ? Number(itemForm.packSizeMl) : null,
      bottleQty: editingItem?.bottleQty ?? null,
      bulkQtyMl: editingItem?.bulkQtyMl ?? null,
      batchNumber: String(itemForm.batchNumber || ''),
      bearingNumber: String(itemForm.bearingNumber || ''),
      bearingType: String(itemForm.bearingType || ''),
      sealType: String(itemForm.sealType || ''),
      clearanceGrade: String(itemForm.clearanceGrade || ''),
      innerDiameterMm: String(itemForm.innerDiameterMm || ''),
      outerDiameterMm: String(itemForm.outerDiameterMm || ''),
      widthMm: String(itemForm.widthMm || ''),
      usageLocation: String(itemForm.usageLocation || ''),
      manufacturerVerified: Boolean(itemForm.manufacturerVerified),
      createdAt: editingItem ? editingItem.createdAt : now,
      updatedAt: now,
    };
    await db.put('inventory', record);
    notify(editingItem ? 'વસ્તુ અપડેટ થઈ.' : `નવી વસ્તુ ${record.id} ઉમેરાઈ.`, 'success');
    setItemModalOpen(false);
    bumpDataVersion();
  };

  const handleAdjustSave = async () => {
    if (!adjItem) return;
    const qty = Number(adjQty);
    if (!Number.isFinite(qty) || (adjMode === 'opening' ? qty < 0 : qty <= 0)) {
      notify('માન્ય જથ્થો દાખલ કરો.', 'error');
      return;
    }
    try {
      if (adjMode === 'opening') {
        await setOpeningStock(adjItem.id, qty, rupeesToPaise(adjCost), adjReason || 'શરૂઆતનો સ્ટોક સેટ કરેલ');
        notify('શરૂઆતનો સ્ટોક સફળતાપૂર્વક સેટ થયો.', 'success');
      } else {
        await adjustStock({ itemId: adjItem.id, mode: adjMode, quantity: qty, reason: adjReason });
        notify('સ્ટોક ફેરફાર નોંધાયો.', 'success');
      }
      setAdjItem(null);
      bumpDataVersion();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSaveService = async () => {
    if (!srvForm.name.trim()) {
      notify('સેવાનું નામ દાખલ કરો.', 'error');
      return;
    }
    const db = await getDB();
    const now = new Date().toISOString();
    const record: LabourService = {
      id: editingSrv ? editingSrv.id : await nextSequentialId('service', 'SRVC', 4),
      name: srvForm.name.trim(),
      category: srvForm.category,
      applicableVehicleType: srvForm.applicableVehicleType,
      standardRatePaise: rupeesToPaise(srvForm.standardRate),
      estimatedMinutes: srvForm.estimatedMinutes ? Number(srvForm.estimatedMinutes) : null,
      mechanicCommissionPaise: rupeesToPaise(srvForm.mechanicCommission),
      warrantyPeriod: srvForm.warrantyPeriod.trim(),
      notes: srvForm.notes.trim(),
      createdAt: editingSrv ? editingSrv.createdAt : now,
      updatedAt: now,
    };
    await db.put('labourServices', record);
    notify(editingSrv ? 'મજૂરી સેવા અપડેટ થઈ.' : 'નવી મજૂરી સેવા ઉમેરાઈ.', 'success');
    setSrvModalOpen(false);
    bumpDataVersion();
  };

  const catLabel = (c: ItemCategory) =>
    c === 'bike_part'
      ? 'બાઈક પાર્ટ'
      : c === 'rickshaw_part'
      ? 'રિક્ષા પાર્ટ'
      : c === 'oil_lubricant'
      ? 'ઓઈલ / લુબ્રિકન્ટ'
      : c === 'bearing'
      ? 'બેરિંગ'
      : 'કન્ઝ્યુમેબલ';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Package size={22} color="var(--accent)" /> સ્ટોક વ્યવસ્થાપન</h1>
          <p className="page-subtitle">
            કુલ વસ્તુઓ: {stats.total} • સેટ કરેલ: {stats.configured} • સેટ નથી: {stats.unconfigured} • સ્ટોક કિંમત: {formatCurrencyStrict(stats.totalVal, privacyMode)}
          </p>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-success btn-sm"
            disabled={exporting}
            onClick={() => {
              const title = tab === 'oil_lubricant' ? 'ઓઈલ સ્ટોક રિપોર્ટ' : tab === 'bearing' ? 'બેરિંગ સ્ટોક રિપોર્ટ' : tab === 'labour' ? 'રિપેરિંગ મજૂરી યાદી' : 'સ્ટોક રિપોર્ટ';
              const rows = tab === 'labour'
                ? filteredServices.map((s) => [s.id, s.name, s.category, s.standardRatePaise !== null ? formatCurrencyStrict(s.standardRatePaise) : 'સેટ નથી'])
                : filteredItems.map((i) => [i.id, i.name, i.brand || '—', i.bearingNumber || i.partNumber || '—', i.isStockConfigured ? `${i.currentQty} ${i.unit}` : 'સેટ નથી', i.sellingRatePaise !== null ? formatCurrencyStrict(i.sellingRatePaise) : 'સેટ નથી']);
              const headers = tab === 'labour' ? ['ID', 'સેવાનું નામ', 'કેટેગરી', 'ભાવ'] : ['SKU', 'વસ્તુનું નામ', 'બ્રાન્ડ', 'Part No.', 'સ્ટોક', 'વેચાણ ભાવ'];
              downloadPdf({ kind: 'table', title, subtitle: `કુલ નોંધો: ${rows.length}`, fileSlug: `Inventory-${tab}`, headers, rows, rightAlignCols: tab === 'labour' ? [3] : [4, 5] });
            }}
          >
            <Download size={16} /> 📥 PDF
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setScannerOpen(true)}>
            <ScanBarcode size={17} /> સ્કેન
          </button>
          {tab === 'labour' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingSrv(null);
                setSrvForm({ name: '', category: 'જનરલ સર્વિસ', applicableVehicleType: 'તમામ વાહન', standardRate: '', estimatedMinutes: '', mechanicCommission: '', warrantyPeriod: '', notes: '' });
                setSrvModalOpen(true);
              }}
            >
              <Plus size={17} /> નવી મજૂરી સેવા
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => openItemNew()}>
              <Plus size={17} /> નવી વસ્તુ / SKU
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'all' ? 'active' : ''}`} onClick={() => { setTab('all'); setSubFilter(''); }}>
          બધો સ્ટોક ({items.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'bike_part' ? 'active' : ''}`} onClick={() => { setTab('bike_part'); setSubFilter(''); }}>
          બાઈક પાર્ટ્સ
        </button>
        <button type="button" className={`tab-btn ${tab === 'rickshaw_part' ? 'active' : ''}`} onClick={() => { setTab('rickshaw_part'); setSubFilter(''); }}>
          રિક્ષા પાર્ટ્સ
        </button>
        <button type="button" className={`tab-btn ${tab === 'oil_lubricant' ? 'active' : ''}`} onClick={() => { setTab('oil_lubricant'); setSubFilter(''); }}>
          <Droplets size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />ઓઈલ અને લુબ્રિકન્ટ
        </button>
        <button type="button" className={`tab-btn ${tab === 'bearing' ? 'active' : ''}`} onClick={() => { setTab('bearing'); setSubFilter(''); }}>
          <CircleDot size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />બેરિંગ સ્ટોક
        </button>
        <button type="button" className={`tab-btn ${tab === 'labour' ? 'active' : ''}`} onClick={() => setTab('labour')}>
          <Wrench size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />રિપેરિંગ મજૂરી ({services.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'movements' ? 'active' : ''}`} onClick={() => setTab('movements')}>
          <History size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />સ્ટોક હિસ્ટ્રી ({movements.length})
        </button>
      </div>

      {tab === 'oil_lubricant' && (
        <div className="alert-banner alert-warning" style={{ marginBottom: 12 }}>
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>બધા ઓઈલ ગ્રેડ માત્ર કેટલોગ સૂચનો છે. વાહનનું મોડેલ, એન્જિન વેરિએન્ટ, વર્ષ અને ઉત્પાદકની ભલામણ ચકાસીને જ વાપરવું.</span>
        </div>
      )}
      {tab === 'bearing' && (
        <div className="alert-banner alert-info" style={{ marginBottom: 12 }}>
          <CircleDot size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>અલગ-અલગ સફિક્સ (જેમ કે 6204 vs 6204-2RS vs 6204ZZ) અને બ્રાન્ડને અલગ SKU તરીકે જ જાળવો. સુસંગતતા મેન્યુઅલી ચકાસો.</span>
        </div>
      )}

      {tab !== 'movements' && (
        <div className="toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              className="input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'bearing' ? 'બેરિંગ નં. (6301-2RS, C3), બ્રાન્ડ...' : tab === 'labour' ? 'સેવાનું નામ અથવા કેટેગરી...' : 'નામ, SKU, Part No., Barcode, બ્રાન્ડ...'}
            />
          </div>
          {tab !== 'labour' && (
            <>
              <select className="select" style={{ maxWidth: 210 }} value={subFilter} onChange={(e) => setSubFilter(e.target.value)}>
                <option value="">બધી સબ-કેટેગરી</option>
                {subCategories.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
              </select>
              <select className="select" style={{ maxWidth: 180 }} value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}>
                <option value="">બધો સ્ટોક</option>
                <option value="unconfigured">સ્ટોક સેટ નથી ({stats.unconfigured})</option>
                <option value="configured">સેટ કરેલ ({stats.configured})</option>
                <option value="low">ઓછો સ્ટોક ({stats.low})</option>
                <option value="out">સ્ટોક ખાલી ({stats.out})</option>
              </select>
            </>
          )}
        </div>
      )}

      {/* Labour Services Master Tab */}
      {tab === 'labour' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>સેવાનું નામ</th>
                <th>કેટેગરી</th>
                <th>વાહન પ્રકાર</th>
                <th className="text-right">મજૂરી ભાવ</th>
                <th className="text-right">કમિશન</th>
                <th className="text-right">ફેરફાર</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.map((s) => (
                <tr key={s.id}>
                  <td><span className="badge badge-muted">{s.id}</span></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    {s.requiresSafetyCheck && <span className="badge badge-amber" style={{ marginTop: 2 }}>સુરક્ષા ચકાસણી જરૂરી</span>}
                  </td>
                  <td>{s.category}</td>
                  <td>{s.applicableVehicleType}</td>
                  <td className="text-right num">{formatCurrency(s.standardRatePaise, privacyMode, 'સેટ નથી')}</td>
                  <td className="text-right num">{formatCurrency(s.mechanicCommissionPaise, privacyMode, 'સેટ નથી')}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => {
                        setEditingSrv(s);
                        setSrvForm({
                          name: s.name,
                          category: s.category,
                          applicableVehicleType: s.applicableVehicleType,
                          standardRate: paiseToInputString(s.standardRatePaise),
                          estimatedMinutes: s.estimatedMinutes ? String(s.estimatedMinutes) : '',
                          mechanicCommission: paiseToInputString(s.mechanicCommissionPaise),
                          warrantyPeriod: s.warrantyPeriod,
                          notes: s.notes,
                        });
                        setSrvModalOpen(true);
                      }}
                    >
                      <Edit3 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stock Movements Ledger Tab */}
      {tab === 'movements' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>તારીખ</th>
                <th>ID</th>
                <th>વસ્તુ</th>
                <th>પ્રકાર</th>
                <th className="text-right">ફેરફાર</th>
                <th className="text-right">પછીનો સ્ટોક</th>
                <th>સંદર્ભ / કારણ</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted">હજી કોઈ સ્ટોક હિલચાલ નોંધાઈ નથી.</td></tr>
              ) : (
                movements.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDateDDMMYYYY(m.date)}</td>
                    <td><span className="badge badge-muted">{m.id}</span></td>
                    <td style={{ fontWeight: 600 }}>{m.itemName}</td>
                    <td><span className={`badge ${m.isSaleable ? 'badge-blue' : 'badge-red'}`}>{m.type}</span></td>
                    <td className={`text-right num ${m.quantity > 0 ? 'text-success' : m.quantity < 0 ? 'text-danger' : ''}`} style={{ fontWeight: 700 }}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity} {m.unit}
                    </td>
                    <td className="text-right num">{m.balanceAfter} {m.unit}</td>
                    <td className="field-hint">{m.referenceId} • {m.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Physical Inventory Table */}
      {tab !== 'labour' && tab !== 'movements' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>SKU / Part No.</th>
                <th>વસ્તુનું નામ</th>
                <th>કેટેગરી</th>
                <th className="text-right">હાલનો સ્ટોક</th>
                <th className="text-right">ખરીદી ભાવ</th>
                <th className="text-right">વેચાણ ભાવ</th>
                <th className="text-right">ક્રિયાઓ</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.slice(0, 180).map((it) => {
                const isLow = it.isStockConfigured && it.minStock !== null && it.currentQty > 0 && it.currentQty <= it.minStock;
                const isOut = it.isStockConfigured && it.currentQty <= 0;
                return (
                  <tr key={it.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{it.id}</div>
                      {(it.partNumber || it.bearingNumber) && (
                        <div className="field-hint">{it.bearingNumber || it.partNumber}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{it.name}</div>
                      <div className="field-hint">
                        {it.brand && `${it.brand} • `}{it.subCategory}
                        {it.rackLocation && ` • રેક: ${it.rackLocation}`}
                      </div>
                    </td>
                    <td><span className="badge badge-blue">{catLabel(it.category)}</span></td>
                    <td className="text-right num">
                      {!it.isStockConfigured ? (
                        <span className="badge badge-muted">સેટ નથી</span>
                      ) : isOut ? (
                        <span className="badge badge-red">0 {it.unit} (ખાલી)</span>
                      ) : isLow ? (
                        <span className="badge badge-amber">{it.currentQty} {it.unit} (ઓછો)</span>
                      ) : it.category === 'oil_lubricant' && it.oilTrackMode === 'bulk' ? (
                        <span style={{ fontWeight: 700 }}>{formatOilQuantity(it.currentQty)}</span>
                      ) : (
                        <span style={{ fontWeight: 700 }}>{formatNumberIN(it.currentQty)} {it.unit}</span>
                      )}
                      {it.reservedQty > 0 && (
                        <div className="field-hint">રિઝર્વ: {it.reservedQty}</div>
                      )}
                      {it.damagedQty > 0 && (
                        <div className="field-hint text-danger">નુકસાન: {it.damagedQty}</div>
                      )}
                    </td>
                    <td className="text-right num">{formatCurrency(it.purchaseRatePaise, privacyMode, 'સેટ નથી')}</td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatCurrency(it.sellingRatePaise, privacyMode, 'સેટ નથી')}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          title="સ્ટોક સેટ / એડજસ્ટ"
                          onClick={() => {
                            setAdjItem(it);
                            setAdjMode(it.isStockConfigured ? 'add' : 'opening');
                            setAdjQty(it.isStockConfigured ? '' : it.openingQty !== null ? String(it.openingQty) : '');
                            setAdjCost(paiseToInputString(it.purchaseRatePaise));
                            setAdjReason('');
                          }}
                        >
                          <SlidersHorizontal size={15} color="var(--success)" />
                        </button>
                        <button type="button" className="btn-icon" title="બારકોડ" onClick={() => setBarcodeItem(it)}>
                          <Barcode size={15} color="var(--info)" />
                        </button>
                        <button type="button" className="btn-icon" title="ફેરફાર" onClick={() => openItemEdit(it)}>
                          <Edit3 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredItems.length > 180 && (
            <div style={{ padding: 10, textAlign: 'center' }} className="field-hint">
              પ્રથમ 180 વસ્તુઓ દેખાય છે (કુલ {filteredItems.length}). વધુ ચોક્કસ શોધ માટે સર્ચ વાપરો.
            </div>
          )}
        </div>
      )}

      {/* Item Edit / Add Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? `વસ્તુ ફેરફાર (${editingItem.id})` : 'નવી સ્ટોક વસ્તુ ઉમેરો'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setItemModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveItem}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field">
            <label>વસ્તુનું નામ <span className="req">*</span></label>
            <input className="input" value={String(itemForm.name || '')} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
          </div>
          <div className="field">
            <label>કેટેગરી</label>
            <select className="select" value={String(itemForm.category || 'bike_part')} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}>
              <option value="bike_part">બાઈક સ્પેરપાર્ટ</option>
              <option value="rickshaw_part">રિક્ષા સ્પેરપાર્ટ</option>
              <option value="oil_lubricant">એન્જિન ઓઈલ / લુબ્રિકન્ટ</option>
              <option value="bearing">બેરિંગ</option>
              <option value="consumable">કન્ઝ્યુમેબલ</option>
            </select>
          </div>
          <div className="field">
            <label>સબ-કેટેગરી</label>
            <input className="input" value={String(itemForm.subCategory || '')} onChange={(e) => setItemForm({ ...itemForm, subCategory: e.target.value })} />
          </div>
          <div className="field">
            <label>બ્રાન્ડ / કંપની</label>
            <input
              className="input"
              list="inv-brands"
              value={String(itemForm.brand || '')}
              onChange={(e) => setItemForm({ ...itemForm, brand: e.target.value })}
            />
            <datalist id="inv-brands">
              {(itemForm.category === 'oil_lubricant' ? OIL_BRANDS : itemForm.category === 'bearing' ? BEARING_BRANDS : []).map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label>Part Number / OEM Number</label>
            <input className="input" value={String(itemForm.partNumber || '')} onChange={(e) => setItemForm({ ...itemForm, partNumber: e.target.value })} />
          </div>
          <div className="field">
            <label>Barcode</label>
            <input className="input" value={String(itemForm.barcode || '')} onChange={(e) => setItemForm({ ...itemForm, barcode: e.target.value })} placeholder="ખાલી રાખો તો SKU બનશે" />
          </div>
          <div className="field">
            <label>એકમ</label>
            <select className="select" value={String(itemForm.unit || 'નંગ')} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}>
              {INVENTORY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="field">
            <label>સપ્લાયર</label>
            <select className="select" value={String(itemForm.supplierId || '')} onChange={(e) => setItemForm({ ...itemForm, supplierId: e.target.value })}>
              <option value="">પસંદ કરો</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label>ખરીદી ભાવ (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={String(itemForm.purchaseRate || '')} onChange={(e) => setItemForm({ ...itemForm, purchaseRate: e.target.value })} placeholder="ખાલી (સેટ નથી)" />
          </div>
          <div className="field">
            <label>વેચાણ ભાવ (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={String(itemForm.sellingRate || '')} onChange={(e) => setItemForm({ ...itemForm, sellingRate: e.target.value })} placeholder="ખાલી (સેટ નથી)" />
          </div>
          <div className="field">
            <label>MRP (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={String(itemForm.mrp || '')} onChange={(e) => setItemForm({ ...itemForm, mrp: e.target.value })} />
          </div>
          <div className="field">
            <label>હોલસેલ ભાવ (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={String(itemForm.wholesaleRate || '')} onChange={(e) => setItemForm({ ...itemForm, wholesaleRate: e.target.value })} />
          </div>
          <div className="field">
            <label>GST દર (%)</label>
            <input className="input" type="number" step="0.1" min="0" max="28" value={String(itemForm.gstRate || '')} onChange={(e) => setItemForm({ ...itemForm, gstRate: e.target.value })} placeholder="મેન્યુઅલ" />
          </div>
          <div className="field">
            <label>HSN Code</label>
            <input className="input" value={String(itemForm.hsnCode || '')} onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })} />
          </div>
          <div className="field">
            <label>ઓછામાં ઓછો સ્ટોક</label>
            <input className="input" type="number" min="0" value={String(itemForm.minStock || '')} onChange={(e) => setItemForm({ ...itemForm, minStock: e.target.value })} />
          </div>
          <div className="field">
            <label>રેક નંબર</label>
            <input className="input" value={String(itemForm.rackLocation || '')} onChange={(e) => setItemForm({ ...itemForm, rackLocation: e.target.value })} />
          </div>
          <div className="field">
            <label>સુસંગત વાહન / મોડેલ</label>
            <input className="input" value={String(itemForm.compatibleVehicle || '')} onChange={(e) => setItemForm({ ...itemForm, compatibleVehicle: e.target.value })} />
          </div>
          <div className="field">
            <label>વોરંટીની વિગત</label>
            <input className="input" value={String(itemForm.warrantyInfo || '')} onChange={(e) => setItemForm({ ...itemForm, warrantyInfo: e.target.value })} />
          </div>

          {itemForm.category === 'oil_lubricant' && (
            <>
              <div className="field span-full"><div className="divider" /><strong>એન્જિન ઓઈલ વિગતો</strong></div>
              <div className="field">
                <label>ટ્રેકિંગ પ્રકાર</label>
                <select className="select" value={String(itemForm.oilTrackMode || 'packaged')} onChange={(e) => setItemForm({ ...itemForm, oilTrackMode: e.target.value })}>
                  <option value="packaged">પેક્ડ બોટલ (Packaged)</option>
                  <option value="bulk">લુઝ / બલ્ક ઓઈલ (ml માં ટ્રેક)</option>
                </select>
              </div>
              <div className="field">
                <label>SAE ગ્રેડ</label>
                <input className="input" value={String(itemForm.saeGrade || '')} onChange={(e) => setItemForm({ ...itemForm, saeGrade: e.target.value })} placeholder="દા.ત. 20W-50" />
              </div>
              <div className="field">
                <label>API સ્પેસિફિકેશન</label>
                <input className="input" value={String(itemForm.apiSpec || '')} onChange={(e) => setItemForm({ ...itemForm, apiSpec: e.target.value })} />
              </div>
              <div className="field">
                <label>JASO સ્પેસિફિકેશન</label>
                <input className="input" value={String(itemForm.jasoSpec || '')} onChange={(e) => setItemForm({ ...itemForm, jasoSpec: e.target.value })} />
              </div>
              <div className="field">
                <label>પેક સાઈઝ</label>
                <select
                  className="select"
                  value={String(itemForm.packSizeLabel || '')}
                  onChange={(e) => {
                    const found = OIL_PACK_SIZES.find((p) => p.label === e.target.value);
                    setItemForm({ ...itemForm, packSizeLabel: e.target.value, packSizeMl: found?.ml ? String(found.ml) : '' });
                  }}
                >
                  <option value="">પસંદ કરો</option>
                  {OIL_PACK_SIZES.map((p) => <option key={p.label} value={p.label}>{p.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>બેચ નંબર</label>
                <input className="input" value={String(itemForm.batchNumber || '')} onChange={(e) => setItemForm({ ...itemForm, batchNumber: e.target.value })} />
              </div>
            </>
          )}

          {itemForm.category === 'bearing' && (
            <>
              <div className="field span-full"><div className="divider" /><strong>બેરિંગ વિગતો</strong></div>
              <div className="field">
                <label>બેરિંગ નંબર (Exact Designation)</label>
                <input className="input" value={String(itemForm.bearingNumber || '')} onChange={(e) => setItemForm({ ...itemForm, bearingNumber: e.target.value })} />
              </div>
              <div className="field">
                <label>સીલ પ્રકાર</label>
                <input className="input" value={String(itemForm.sealType || '')} onChange={(e) => setItemForm({ ...itemForm, sealType: e.target.value })} placeholder="2RS, ZZ, Open..." />
              </div>
              <div className="field">
                <label>ક્લિયરન્સ ગ્રેડ</label>
                <input className="input" value={String(itemForm.clearanceGrade || '')} onChange={(e) => setItemForm({ ...itemForm, clearanceGrade: e.target.value })} placeholder="C3..." />
              </div>
              <div className="field">
                <label>અંદર × બહાર × પહોળાઈ (mm)</label>
                <div className="flex-row" style={{ flexWrap: 'nowrap' }}>
                  <input className="input" placeholder="ID" value={String(itemForm.innerDiameterMm || '')} onChange={(e) => setItemForm({ ...itemForm, innerDiameterMm: e.target.value })} />
                  <input className="input" placeholder="OD" value={String(itemForm.outerDiameterMm || '')} onChange={(e) => setItemForm({ ...itemForm, outerDiameterMm: e.target.value })} />
                  <input className="input" placeholder="W" value={String(itemForm.widthMm || '')} onChange={(e) => setItemForm({ ...itemForm, widthMm: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>ઉપયોગનું સ્થાન</label>
                <input className="input" value={String(itemForm.usageLocation || '')} onChange={(e) => setItemForm({ ...itemForm, usageLocation: e.target.value })} />
              </div>
              <div className="field" style={{ justifyContent: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 18 }}>
                  <input type="checkbox" checked={Boolean(itemForm.manufacturerVerified)} onChange={(e) => setItemForm({ ...itemForm, manufacturerVerified: e.target.checked })} />
                  <span>ઉત્પાદક દ્વારા સુસંગતતા ચકાસેલ છે</span>
                </label>
              </div>
            </>
          )}

          <div className="field span-full">
            <label>વસ્તુનો ફોટો</label>
            <PhotoPicker value={(itemForm.photoDataUrl as string | null) ?? null} onChange={(url) => setItemForm({ ...itemForm, photoDataUrl: url })} />
          </div>
          <div className="field span-full">
            <label>નોંધ</label>
            <textarea className="textarea" value={String(itemForm.notes || '')} onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Quick Stock Adjustment / Opening Stock Modal */}
      {adjItem && (
        <Modal
          open={Boolean(adjItem)}
          onClose={() => setAdjItem(null)}
          title={`સ્ટોક ફેરફાર — ${adjItem.name}`}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setAdjItem(null)}>રદ કરો</button>
              <button type="button" className="btn btn-primary" onClick={handleAdjustSave}>સાચવો</button>
            </>
          }
        >
          <div className="card-compact" style={{ marginBottom: 12 }}>
            <div>હાલનો સ્ટોક: <strong>{adjItem.isStockConfigured ? `${adjItem.currentQty} ${adjItem.unit}` : 'સેટ નથી'}</strong></div>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>ફેરફારનો પ્રકાર</label>
            <select className="select" value={adjMode} onChange={(e) => setAdjMode(e.target.value as typeof adjMode)}>
              <option value="opening">શરૂઆતનો સ્ટોક સેટ કરો</option>
              <option value="add">સ્ટોક વધારો (+)</option>
              <option value="remove">સ્ટોક ઘટાડો (-)</option>
              <option value="damaged">નુકસાન થયેલ સ્ટોક</option>
              <option value="warranty">વોરંટી રિપ્લેસમેન્ટ (-)</option>
            </select>
          </div>
          <div className="field" style={{ marginBottom: 10 }}>
            <label>જથ્થો ({adjItem.unit}) <span className="req">*</span></label>
            <input className="input" type="number" step="0.01" min="0" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
          </div>
          {adjMode === 'opening' && (
            <div className="field" style={{ marginBottom: 10 }}>
              <label>એકમ ખરીદી ભાવ (₹)</label>
              <input className="input" type="number" step="0.01" min="0" value={adjCost} onChange={(e) => setAdjCost(e.target.value)} placeholder="વૈકલ્પિક" />
            </div>
          )}
          <div className="field">
            <label>કારણ {adjMode !== 'opening' && <span className="req">*</span>}</label>
            <input className="input" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="દા.ત. ભૌતિક ગણતરી મુજબ" />
          </div>
        </Modal>
      )}

      {/* Labour Service Edit Modal */}
      <Modal
        open={srvModalOpen}
        onClose={() => setSrvModalOpen(false)}
        title={editingSrv ? `મજૂરી સેવા ફેરફાર (${editingSrv.id})` : 'નવી મજૂરી સેવા'}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSrvModalOpen(false)}>રદ કરો</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveService}>સાચવો</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="field span-full">
            <label>સેવાનું નામ <span className="req">*</span></label>
            <input className="input" value={srvForm.name} onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })} />
          </div>
          <div className="field">
            <label>કેટેગરી</label>
            <input className="input" value={srvForm.category} onChange={(e) => setSrvForm({ ...srvForm, category: e.target.value })} />
          </div>
          <div className="field">
            <label>વાહન પ્રકાર</label>
            <input className="input" value={srvForm.applicableVehicleType} onChange={(e) => setSrvForm({ ...srvForm, applicableVehicleType: e.target.value })} />
          </div>
          <div className="field">
            <label>સામાન્ય મજૂરી ભાવ (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={srvForm.standardRate} onChange={(e) => setSrvForm({ ...srvForm, standardRate: e.target.value })} placeholder="ખાલી (સેટ નથી)" />
          </div>
          <div className="field">
            <label>મિકેનિક કમિશન (₹)</label>
            <input className="input" type="number" step="0.01" min="0" value={srvForm.mechanicCommission} onChange={(e) => setSrvForm({ ...srvForm, mechanicCommission: e.target.value })} placeholder="ખાલી" />
          </div>
          <div className="field">
            <label>અંદાજિત સમય (મિનિટ)</label>
            <input className="input" type="number" min="0" value={srvForm.estimatedMinutes} onChange={(e) => setSrvForm({ ...srvForm, estimatedMinutes: e.target.value })} />
          </div>
          <div className="field">
            <label>વોરંટી સમયગાળો</label>
            <input className="input" value={srvForm.warrantyPeriod} onChange={(e) => setSrvForm({ ...srvForm, warrantyPeriod: e.target.value })} />
          </div>
        </div>
      </Modal>

      <BarcodeLabelModal
        open={Boolean(barcodeItem)}
        onClose={() => setBarcodeItem(null)}
        code={barcodeItem?.barcode || barcodeItem?.id || ''}
        itemName={barcodeItem?.name || ''}
        partNumber={barcodeItem?.bearingNumber || barcodeItem?.partNumber}
        pricePaise={barcodeItem?.mrpPaise ?? barcodeItem?.sellingRatePaise}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(decoded) => {
          setSearch(decoded);
          notify(`બારકોડ સ્કેન: ${decoded}`, 'info');
        }}
      />
    </div>
  );
};
