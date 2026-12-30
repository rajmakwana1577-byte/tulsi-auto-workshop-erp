import { getDB, nextSequentialId } from './database';
import type {
  ExpenseRecord,
  InventoryItem,
  Invoice,
  InvoiceLine,
  JobCard,
  JournalEntry,
  JournalLine,
  PaymentMode,
  PaymentRecord,
  Purchase,
  PurchaseReturn,
  SalesReturn,
  StockMovement,
} from '../types/erp';
import { getTodayISO, genLocalId } from '../utils/format';

export function paymentModeToAccountId(mode: PaymentMode): string {
  switch (mode) {
    case 'રોકડ':
      return 'ACC-CASH';
    case 'UPI':
      return 'ACC-UPI';
    case 'બેંક ટ્રાન્સફર':
    case 'ચેક':
    case 'કાર્ડ':
      return 'ACC-BANK';
    case 'ઉધાર':
    default:
      return 'ACC-AR';
  }
}

export async function postJournalEntry(params: {
  date: string;
  description: string;
  referenceType: string;
  referenceId: string;
  lines: JournalLine[];
}): Promise<JournalEntry> {
  const validLines = params.lines.filter((l) => l.debitPaise > 0 || l.creditPaise > 0);
  const totalDebit = validLines.reduce((sum, l) => sum + l.debitPaise, 0);
  const totalCredit = validLines.reduce((sum, l) => sum + l.creditPaise, 0);

  if (totalDebit !== totalCredit) {
    throw new Error(
      `ડબલ-એન્ટ્રી મેળ ખાતી નથી: ઉધાર ${totalDebit} ≠ જમા ${totalCredit}. (સંદર્ભ: ${params.referenceId})`
    );
  }

  const db = await getDB();
  const id = await nextSequentialId('journal', 'JRN', 5);
  const entry: JournalEntry = {
    id,
    date: params.date,
    description: params.description,
    referenceType: params.referenceType,
    referenceId: params.referenceId,
    lines: validLines,
    totalDebitPaise: totalDebit,
    totalCreditPaise: totalCredit,
    createdAt: new Date().toISOString(),
  };
  await db.put('journalEntries', entry);
  return entry;
}

export async function recordStockMovement(
  item: InventoryItem,
  type: StockMovement['type'],
  quantityDelta: number,
  ratePaise: number | null,
  referenceType: StockMovement['referenceType'],
  referenceId: string,
  reason: string,
  date?: string,
  isSaleable = true
): Promise<StockMovement> {
  const db = await getDB();
  const id = await nextSequentialId('movement', 'MOV', 5);
  const movement: StockMovement = {
    id,
    itemId: item.id,
    itemName: item.name,
    type,
    quantity: quantityDelta,
    unit: item.unit,
    ratePaise,
    valuePaise: ratePaise !== null ? Math.round(Math.abs(quantityDelta) * ratePaise) : null,
    balanceAfter: item.currentQty,
    referenceType,
    referenceId,
    reason,
    isSaleable,
    date: date || getTodayISO(),
    createdAt: new Date().toISOString(),
  };
  await db.put('stockMovements', movement);
  return movement;
}

/** Configure Opening Stock cleanly with weighted-average baseline */
export async function setOpeningStock(
  itemId: string,
  qty: number,
  unitCostPaise: number | null,
  reason = 'શરૂઆતનો સ્ટોક સેટ કરેલ'
): Promise<InventoryItem> {
  const db = await getDB();
  const item = await db.get('inventory', itemId);
  if (!item) throw new Error('સ્ટોક વસ્તુ મળી નથી.');
  if (qty < 0) throw new Error('સ્ટોક જથ્થો શૂન્યથી ઓછો હોઈ શકતો નથી.');

  const diff = qty - (item.openingQty ?? 0);
  const newCurrent = item.currentQty + diff;
  if (newCurrent < 0) throw new Error('નેગેટિવ સ્ટોક મંજૂર નથી.');

  const updated: InventoryItem = {
    ...item,
    isStockConfigured: true,
    openingQty: qty,
    currentQty: newCurrent,
    purchaseRatePaise: unitCostPaise ?? item.purchaseRatePaise,
    avgCostPaise: unitCostPaise ?? item.avgCostPaise,
    updatedAt: new Date().toISOString(),
  };
  if (item.category === 'oil_lubricant') {
    if (item.oilTrackMode === 'bulk') {
      updated.bulkQtyMl = newCurrent;
    } else {
      updated.bottleQty = newCurrent;
    }
  }
  await db.put('inventory', updated);
  await recordStockMovement(updated, 'opening_stock', diff, unitCostPaise, 'opening', item.id, reason);

  if (unitCostPaise && diff > 0) {
    const val = Math.round(diff * unitCostPaise);
    await postJournalEntry({
      date: getTodayISO(),
      description: `શરૂઆતનો સ્ટોક: ${item.name}`,
      referenceType: 'opening_stock',
      referenceId: item.id,
      lines: [
        { accountId: 'ACC-INV', accountName: 'સ્ટોક ખાતું', debitPaise: val, creditPaise: 0 },
        { accountId: 'ACC-CAP', accountName: 'માલિકની મૂડી / શરૂઆતની બાકી', debitPaise: 0, creditPaise: val },
      ],
    });
  }
  return updated;
}

/** Quick Stock Adjustment with mandatory reason and optional damaged stock separation */
export async function adjustStock(params: {
  itemId: string;
  mode: 'add' | 'remove' | 'damaged' | 'warranty';
  quantity: number;
  reason: string;
  date?: string;
}): Promise<InventoryItem> {
  if (!params.reason.trim()) throw new Error('સ્ટોક ફેરફાર માટે કારણ લખવું ફરજિયાત છે.');
  if (params.quantity <= 0) throw new Error('જથ્થો શૂન્ય કરતાં વધુ હોવો જોઈએ.');

  const db = await getDB();
  const item = await db.get('inventory', params.itemId);
  if (!item) throw new Error('વસ્તુ મળી નથી.');

  const updated = { ...item, isStockConfigured: true, updatedAt: new Date().toISOString() };
  let delta = 0;
  let movType: StockMovement['type'] = 'stock_adjustment';
  let isSaleable = true;

  if (params.mode === 'add') {
    updated.currentQty += params.quantity;
    delta = params.quantity;
    movType = 'stock_adjustment';
  } else if (params.mode === 'remove') {
    if (updated.currentQty - params.quantity < 0) {
      throw new Error(`પૂરતો સ્ટોક નથી. હાલનો ઉપલબ્ધ સ્ટોક: ${updated.currentQty} ${updated.unit}`);
    }
    updated.currentQty -= params.quantity;
    delta = -params.quantity;
    movType = 'stock_adjustment';
  } else if (params.mode === 'damaged') {
    if (updated.currentQty - params.quantity < 0) {
      throw new Error(`પૂરતો સ્ટોક નથી. હાલનો ઉપલબ્ધ સ્ટોક: ${updated.currentQty} ${updated.unit}`);
    }
    updated.currentQty -= params.quantity;
    updated.damagedQty += params.quantity;
    delta = -params.quantity;
    movType = 'damaged_stock';
    isSaleable = false;
  } else if (params.mode === 'warranty') {
    if (updated.currentQty - params.quantity < 0) {
      throw new Error(`વોરંટી રિપ્લેસમેન્ટ માટે પૂરતો સ્ટોક નથી. ઉપલબ્ધ: ${updated.currentQty} ${updated.unit}`);
    }
    updated.currentQty -= params.quantity;
    delta = -params.quantity;
    movType = 'warranty_replacement';
  }

  if (updated.category === 'oil_lubricant') {
    if (updated.oilTrackMode === 'bulk') updated.bulkQtyMl = updated.currentQty;
    else updated.bottleQty = updated.currentQty;
  }

  await db.put('inventory', updated);
  await recordStockMovement(
    updated,
    movType,
    delta,
    updated.avgCostPaise ?? updated.purchaseRatePaise,
    'adjustment',
    updated.id,
    params.reason,
    params.date,
    isSaleable
  );
  return updated;
}

/** Save Purchase & update inventory using Weighted-Average Cost + Double-Entry Ledger */
export async function confirmPurchase(purchase: Purchase): Promise<Purchase> {
  const db = await getDB();
  const isNew = !(await db.get('purchases', purchase.id));
  if (!isNew) {
    // Allow simple metadata update if already received; avoid double stock receipt
    const existing = await db.get('purchases', purchase.id);
    if (existing && existing.status === 'received') {
      await db.put('purchases', purchase);
      return purchase;
    }
  }

  const totalExtra = purchase.transportPaise + purchase.otherChargesPaise;
  const lineSubtotal = purchase.lines.reduce((s, l) => s + Math.max(0, Math.round(l.receivedQty * l.ratePaise) - l.discountPaise), 0);

  if (purchase.status === 'received' || purchase.status === 'partial') {
    for (const line of purchase.lines) {
      if (line.receivedQty <= 0) continue;
      const item = await db.get('inventory', line.itemId);
      if (!item) continue;

      const lineBase = Math.max(0, Math.round(line.receivedQty * line.ratePaise) - line.discountPaise);
      const allocatedExtra = lineSubtotal > 0 ? Math.round((totalExtra * lineBase) / lineSubtotal) : 0;
      const landedTotal = lineBase + allocatedExtra;
      const landedUnitCost = Math.round(landedTotal / line.receivedQty);
      line.landedUnitCostPaise = landedUnitCost;

      const oldQty = Math.max(0, item.currentQty);
      const oldAvg = item.avgCostPaise ?? item.purchaseRatePaise ?? landedUnitCost;
      const newQty = oldQty + line.receivedQty;
      const weightedAvg = newQty > 0 ? Math.round((oldQty * oldAvg + landedTotal) / newQty) : landedUnitCost;

      const updated: InventoryItem = {
        ...item,
        isStockConfigured: true,
        purchasedQty: item.purchasedQty + line.receivedQty,
        currentQty: item.currentQty + line.receivedQty,
        purchaseRatePaise: line.ratePaise,
        avgCostPaise: weightedAvg,
        supplierId: purchase.supplierId || item.supplierId,
        updatedAt: new Date().toISOString(),
      };
      if (updated.category === 'oil_lubricant') {
        if (updated.oilTrackMode === 'bulk') updated.bulkQtyMl = updated.currentQty;
        else updated.bottleQty = updated.currentQty;
      }
      await db.put('inventory', updated);
      await recordStockMovement(
        updated,
        'purchase_receipt',
        line.receivedQty,
        landedUnitCost,
        'purchase',
        purchase.id,
        `ખરીદી આવક (${purchase.supplierName}) બિલ: ${purchase.supplierBillNumber || purchase.id}`,
        purchase.date
      );
    }

    // Balanced Double-Entry: DR Inventory Asset (+ DR GST Input), CR Accounts Payable
    // Notice: Inventory purchase is NOT recorded as immediate operating expense!
    const inventoryDebit = purchase.totalPaise - purchase.taxPaise;
    const jLines: JournalLine[] = [
      { accountId: 'ACC-INV', accountName: 'સ્ટોક ખાતું', debitPaise: inventoryDebit, creditPaise: 0 },
    ];
    if (purchase.taxPaise > 0) {
      jLines.push({ accountId: 'ACC-GST-IN', accountName: 'GST ઇનપુટ ક્રેડિટ', debitPaise: purchase.taxPaise, creditPaise: 0 });
    }
    jLines.push({ accountId: 'ACC-AP', accountName: 'સપ્લાયર ખાતાવહી (દેવા)', debitPaise: 0, creditPaise: purchase.totalPaise });

    await postJournalEntry({
      date: purchase.date,
      description: `માલ ખરીદી ${purchase.id} - ${purchase.supplierName}`,
      referenceType: 'purchase',
      referenceId: purchase.id,
      lines: jLines,
    });

    // If paid immediately at purchase time, record payment & clear AP proportionally
    if (purchase.paidPaise > 0) {
      await recordPayment({
        date: purchase.date,
        direction: 'out',
        category: 'supplier_purchase',
        partyType: 'supplier',
        partyId: purchase.supplierId,
        partyName: purchase.supplierName,
        invoiceId: null,
        purchaseId: purchase.id,
        jobCardId: null,
        amountPaise: purchase.paidPaise,
        paymentMode: purchase.paymentMode === 'ઉધાર' ? 'રોકડ' : purchase.paymentMode,
        accountId: paymentModeToAccountId(purchase.paymentMode === 'ઉધાર' ? 'રોકડ' : purchase.paymentMode),
        referenceNumber: purchase.supplierBillNumber,
        notes: `ખરીદી ${purchase.id} સામે ચુકવણી`,
        skipDocUpdate: true,
      });
    }
  }

  await db.put('purchases', purchase);
  return purchase;
}

/** Purchase Return & Supplier Credit Note */
export async function createPurchaseReturn(ret: PurchaseReturn): Promise<PurchaseReturn> {
  const db = await getDB();
  for (const line of ret.lines) {
    const item = await db.get('inventory', line.itemId);
    if (!item) continue;
    if (item.currentQty - line.qty < 0) {
      throw new Error(`${item.name} નો પૂરતો સ્ટોક રિટર્ન માટે ઉપલબ્ધ નથી (${item.currentQty} ${item.unit}).`);
    }
    const updated: InventoryItem = {
      ...item,
      currentQty: item.currentQty - line.qty,
      updatedAt: new Date().toISOString(),
    };
    if (updated.category === 'oil_lubricant') {
      if (updated.oilTrackMode === 'bulk') updated.bulkQtyMl = updated.currentQty;
      else updated.bottleQty = updated.currentQty;
    }
    await db.put('inventory', updated);
    await recordStockMovement(
      updated,
      'supplier_return',
      -line.qty,
      line.ratePaise,
      'return',
      ret.id,
      `સપ્લાયર રિટર્ન: ${ret.reason}`,
      ret.date
    );
  }

  await postJournalEntry({
    date: ret.date,
    description: `ખરીદી રિટર્ન ${ret.id} (ખરીદી: ${ret.purchaseId})`,
    referenceType: 'purchase_return',
    referenceId: ret.id,
    lines: [
      { accountId: 'ACC-AP', accountName: 'સપ્લાયર ખાતાવહી (દેવા)', debitPaise: ret.totalPaise, creditPaise: 0 },
      { accountId: 'ACC-INV', accountName: 'સ્ટોક ખાતું', debitPaise: 0, creditPaise: ret.totalPaise },
    ],
  });

  await db.put('purchaseReturns', ret);
  return ret;
}

/** Reserve stock on a Job Card without permanently reducing physical stock */
export async function reserveJobCardPart(jobId: string, itemId: string, qty: number): Promise<void> {
  const db = await getDB();
  const item = await db.get('inventory', itemId);
  if (!item) throw new Error('વસ્તુ મળી નથી.');
  const available = item.currentQty - item.reservedQty;
  if (available < qty) {
    throw new Error(
      `${item.name} માટે પૂરતો ઉપલબ્ધ સ્ટોક નથી. ભૌતિક: ${item.currentQty}, રિઝર્વ: ${item.reservedQty}, ઉપલબ્ધ: ${available} ${item.unit}`
    );
  }
  const updated: InventoryItem = {
    ...item,
    reservedQty: item.reservedQty + qty,
    updatedAt: new Date().toISOString(),
  };
  await db.put('inventory', updated);
  await recordStockMovement(
    updated,
    'job_reservation',
    0,
    updated.avgCostPaise,
    'job_card',
    jobId,
    `જોબ કાર્ડ ${jobId} માટે ${qty} ${item.unit} રિઝર્વ`
  );
}

/** Release reserved stock when a job part is removed or job cancelled */
export async function releaseJobCardReservation(jobId: string, itemId: string, qty: number): Promise<void> {
  const db = await getDB();
  const item = await db.get('inventory', itemId);
  if (!item) return;
  const releaseQty = Math.min(item.reservedQty, qty);
  if (releaseQty <= 0) return;
  const updated: InventoryItem = {
    ...item,
    reservedQty: item.reservedQty - releaseQty,
    updatedAt: new Date().toISOString(),
  };
  await db.put('inventory', updated);
  await recordStockMovement(
    updated,
    'job_reservation_release',
    0,
    updated.avgCostPaise,
    'job_card',
    jobId,
    `જોબ કાર્ડ ${jobId} નું રિઝર્વેશન મુક્ત (${releaseQty} ${item.unit})`
  );
}

/** Consume stock EXACTLY ONCE from a Job Card part line */
export async function consumeJobCardPartOnce(job: JobCard, partLineId: string): Promise<JobCard> {
  const db = await getDB();
  const lineIdx = job.parts.findIndex((p) => p.id === partLineId);
  if (lineIdx === -1) return job;
  const line = job.parts[lineIdx];
  if (line.consumed) return job; // Guard against double deduction!

  const item = await db.get('inventory', line.itemId);
  if (!item) throw new Error(`${line.itemName} સ્ટોકમાં મળ્યું નથી.`);
  if (item.currentQty - line.quantity < 0) {
    throw new Error(`નેગેટિવ સ્ટોક અટકાવાયો: ${item.name} નો હાલનો સ્ટોક ${item.currentQty} ${item.unit} છે.`);
  }

  const newReserved = line.reserved ? Math.max(0, item.reservedQty - line.quantity) : item.reservedQty;
  const costUnit = item.avgCostPaise ?? item.purchaseRatePaise ?? 0;

  const updatedItem: InventoryItem = {
    ...item,
    isStockConfigured: true,
    currentQty: item.currentQty - line.quantity,
    reservedQty: newReserved,
    soldQty: item.soldQty + line.quantity,
    updatedAt: new Date().toISOString(),
  };
  if (updatedItem.category === 'oil_lubricant') {
    if (updatedItem.oilTrackMode === 'bulk') updatedItem.bulkQtyMl = updatedItem.currentQty;
    else updatedItem.bottleQty = updatedItem.currentQty;
  }
  await db.put('inventory', updatedItem);

  await recordStockMovement(
    updatedItem,
    'workshop_consumption',
    -line.quantity,
    costUnit,
    'job_card',
    job.id,
    `જોબ કાર્ડ ${job.id} વપરાશ (${job.vehicleNumber})`,
    getTodayISO()
  );

  // COGS double-entry recorded at consumption
  if (costUnit > 0) {
    const cogsVal = Math.round(costUnit * line.quantity);
    await postJournalEntry({
      date: getTodayISO(),
      description: `વર્કશોપ વપરાશ COGS - ${job.id}: ${item.name}`,
      referenceType: 'job_consumption',
      referenceId: job.id,
      lines: [
        { accountId: 'ACC-COGS', accountName: 'વેચેલા માલની પડતર (COGS)', debitPaise: cogsVal, creditPaise: 0 },
        { accountId: 'ACC-INV', accountName: 'સ્ટોક ખાતું', debitPaise: 0, creditPaise: cogsVal },
      ],
    });
  }

  const updatedParts = [...job.parts];
  updatedParts[lineIdx] = {
    ...line,
    reserved: false,
    consumed: true,
    costAtConsumptionPaise: costUnit,
  };
  const updatedJob: JobCard = { ...job, parts: updatedParts, updatedAt: new Date().toISOString() };
  await db.put('jobCards', updatedJob);
  return updatedJob;
}

/** Create Invoice from Job Card OR Counter Sale OR Direct Bill — NEVER double-deducts stock! */
export async function finalizeInvoice(invoice: Invoice): Promise<Invoice> {
  const db = await getDB();

  // Prevent duplicate invoices for the same job card
  if (invoice.sourceType === 'job_card' && invoice.jobCardId) {
    const existingForJob = await db.getAllFromIndex('invoices', 'by-job', invoice.jobCardId);
    const activeDup = existingForJob.find((inv) => inv.status !== 'cancelled' && inv.id !== invoice.id);
    if (activeDup) {
      throw new Error(`આ જોબ કાર્ડ (${invoice.jobCardId}) માટે પહેલેથી બિલ ${activeDup.id} બની ચૂક્યું છે.`);
    }
  }

  let totalCogsForNewDeductions = 0;

  // Deduct stock ONLY for lines NOT already deducted via job card consumption
  for (const line of invoice.lines) {
    if (line.lineType === 'labour' || line.lineType === 'other' || !line.itemId) continue;
    if (line.stockDeducted) continue; // Already deducted on job card — zero double deduction!

    const item = await db.get('inventory', line.itemId);
    if (!item) continue;
    if (item.currentQty - line.quantity < 0) {
      throw new Error(`પૂરતો સ્ટોક નથી: ${item.name} (ઉપલબ્ધ: ${item.currentQty} ${item.unit})`);
    }
    const costUnit = item.avgCostPaise ?? item.purchaseRatePaise ?? 0;
    const updatedItem: InventoryItem = {
      ...item,
      isStockConfigured: true,
      currentQty: item.currentQty - line.quantity,
      soldQty: item.soldQty + line.quantity,
      updatedAt: new Date().toISOString(),
    };
    if (updatedItem.category === 'oil_lubricant') {
      if (updatedItem.oilTrackMode === 'bulk') updatedItem.bulkQtyMl = updatedItem.currentQty;
      else updatedItem.bottleQty = updatedItem.currentQty;
    }
    await db.put('inventory', updatedItem);
    await recordStockMovement(
      updatedItem,
      invoice.sourceType === 'counter_sale' ? 'counter_sale' : 'workshop_consumption',
      -line.quantity,
      costUnit,
      invoice.sourceType === 'counter_sale' ? 'counter_sale' : 'invoice',
      invoice.id,
      invoice.sourceType === 'counter_sale' ? `કાઉન્ટર વેચાણ ${invoice.id}` : `બિલ ${invoice.id}`,
      invoice.date
    );
    line.stockDeducted = true;
    line.costPaise = costUnit;
    totalCogsForNewDeductions += Math.round(costUnit * line.quantity);
  }

  // Compute taxable sales vs labour vs GST strictly separated
  let goodsTaxable = 0;
  let labourTaxable = 0;
  for (const l of invoice.lines) {
    const taxableLine = invoice.isTaxInclusive ? l.lineTotalPaise - l.taxPaise : l.lineTotalPaise - l.taxPaise;
    if (l.lineType === 'labour' || l.lineType === 'other') labourTaxable += taxableLine;
    else goodsTaxable += taxableLine;
  }

  const jLines: JournalLine[] = [
    { accountId: 'ACC-AR', accountName: 'ગ્રાહક ખાતાવહી (લેણા)', debitPaise: invoice.grandTotalPaise, creditPaise: 0 },
  ];
  if (goodsTaxable > 0) {
    jLines.push({ accountId: 'ACC-SALES', accountName: 'વેચાણ ખાતું (પાર્ટ્સ / ઓઈલ / બેરિંગ)', debitPaise: 0, creditPaise: goodsTaxable });
  }
  if (labourTaxable > 0) {
    jLines.push({ accountId: 'ACC-LABOUR', accountName: 'રિપેરિંગ મજૂરી આવક', debitPaise: 0, creditPaise: labourTaxable });
  }
  if (invoice.gstTotalPaise > 0) {
    jLines.push({ accountId: 'ACC-GST-OUT', accountName: 'GST આઉટપુટ જવાબદારી', debitPaise: 0, creditPaise: invoice.gstTotalPaise });
  }
  // Rounding safeguard
  const diff =
    jLines.reduce((s, l) => s + l.debitPaise, 0) - jLines.reduce((s, l) => s + l.creditPaise, 0);
  if (diff !== 0) {
    if (goodsTaxable > 0) {
      const salesLine = jLines.find((l) => l.accountId === 'ACC-SALES');
      if (salesLine) salesLine.creditPaise += diff;
    } else {
      const labLine = jLines.find((l) => l.accountId === 'ACC-LABOUR');
      if (labLine) labLine.creditPaise += diff;
    }
  }

  await postJournalEntry({
    date: invoice.date,
    description: `${invoice.sourceType === 'counter_sale' ? 'કાઉન્ટર બિલ' : 'ગ્રાહક બિલ'} ${invoice.id} - ${invoice.customerName}`,
    referenceType: 'invoice',
    referenceId: invoice.id,
    lines: jLines,
  });

  if (totalCogsForNewDeductions > 0) {
    await postJournalEntry({
      date: invoice.date,
      description: `વેચેલા માલની પડતર (COGS) - ${invoice.id}`,
      referenceType: 'invoice_cogs',
      referenceId: invoice.id,
      lines: [
        { accountId: 'ACC-COGS', accountName: 'વેચેલા માલની પડતર (COGS)', debitPaise: totalCogsForNewDeductions, creditPaise: 0 },
        { accountId: 'ACC-INV', accountName: 'સ્ટોક ખાતું', debitPaise: 0, creditPaise: totalCogsForNewDeductions },
      ],
    });
  }

  // Record immediate payment (excluding advance already recorded previously!)
  const newPaymentAtBill = Math.max(0, invoice.paidPaise - invoice.advanceAdjustedPaise);
  if (newPaymentAtBill > 0) {
    await recordPayment({
      date: invoice.date,
      direction: 'in',
      category: 'customer_invoice',
      partyType: 'customer',
      partyId: invoice.customerId,
      partyName: invoice.customerName,
      invoiceId: invoice.id,
      purchaseId: null,
      jobCardId: invoice.jobCardId,
      amountPaise: newPaymentAtBill,
      paymentMode: invoice.paymentMode === 'ઉધાર' ? 'રોકડ' : invoice.paymentMode,
      accountId: paymentModeToAccountId(invoice.paymentMode === 'ઉધાર' ? 'રોકડ' : invoice.paymentMode),
      referenceNumber: invoice.id,
      notes: `બિલ ${invoice.id} સામે ચુકવણી`,
      skipDocUpdate: true,
    });
  }

  // Update Job Card linkage if converted
  if (invoice.jobCardId) {
    const job = await db.get('jobCards', invoice.jobCardId);
    if (job) {
      const updatedParts = job.parts.map((p) => ({ ...p, consumed: true, reserved: false }));
      await db.put('jobCards', {
        ...job,
        parts: updatedParts,
        invoiceId: invoice.id,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  await db.put('invoices', invoice);
  return invoice;
}

/** Convert an existing Job Card into a draft Invoice object cleanly */
export async function convertJobCardToInvoice(job: JobCard, prefix: string, isGstBill: boolean, isTaxInclusive: boolean): Promise<Invoice> {
  const db = await getDB();
  const existing = await db.getAllFromIndex('invoices', 'by-job', job.id);
  const dup = existing.find((i) => i.status !== 'cancelled');
  if (dup) {
    throw new Error(`આ જોબ કાર્ડ (${job.id}) નું બિલ ${dup.id} પહેલેથી બનાવેલ છે.`);
  }

  const customer = await db.get('customers', job.customerId);
  const invId = await nextSequentialId('invoice', prefix || 'INV', 4);
  const lines: InvoiceLine[] = [];

  let sparePartsTotal = 0;
  let oilTotal = 0;
  let bearingTotal = 0;
  let labourTotal = 0;
  let discountTotal = 0;
  let gstTotal = 0;

  for (const p of job.parts) {
    const lineType = p.lineType === 'oil' ? 'oil' : p.lineType === 'bearing' ? 'bearing' : 'spare_part';
    const tax = isGstBill ? p.taxPaise : 0;
    const total = isGstBill ? p.totalPaise : Math.max(0, Math.round(p.quantity * p.ratePaise) - p.discountPaise);
    lines.push({
      id: genLocalId('IL'),
      lineType,
      itemId: p.itemId,
      name: p.itemName,
      partNumber: p.partNumber,
      hsnSac: '',
      quantity: p.quantity,
      unit: p.unit,
      ratePaise: p.ratePaise,
      discountPaise: p.discountPaise,
      gstRate: isGstBill ? p.gstRate : 0,
      taxPaise: tax,
      lineTotalPaise: total,
      costPaise: p.costAtConsumptionPaise,
      stockDeducted: p.consumed, // Crucial: preserves consumed flag!
    });
    if (lineType === 'oil') oilTotal += total;
    else if (lineType === 'bearing') bearingTotal += total;
    else sparePartsTotal += total;
    discountTotal += p.discountPaise;
    gstTotal += tax;
  }

  for (const l of job.labour) {
    const tax = isGstBill ? l.taxPaise : 0;
    const total = isGstBill ? l.totalPaise : Math.max(0, l.ratePaise - l.discountPaise);
    lines.push({
      id: genLocalId('IL'),
      lineType: 'labour',
      serviceId: l.serviceId,
      name: l.serviceName,
      partNumber: '',
      hsnSac: '',
      quantity: 1,
      unit: 'સેવા',
      ratePaise: l.ratePaise,
      discountPaise: l.discountPaise,
      gstRate: isGstBill ? l.gstRate : 0,
      taxPaise: tax,
      lineTotalPaise: total,
    });
    labourTotal += total;
    discountTotal += l.discountPaise;
    gstTotal += tax;
  }

  const grandTotal = sparePartsTotal + oilTotal + bearingTotal + labourTotal;
  const adv = Math.min(job.advancePaidPaise || 0, grandTotal);
  const due = Math.max(0, grandTotal - adv);

  const invoice: Invoice = {
    id: invId,
    sourceType: 'job_card',
    jobCardId: job.id,
    customerId: job.customerId,
    customerName: job.customerName,
    customerMobile: customer?.mobile || '',
    vehicleId: job.vehicleId,
    vehicleNumber: job.vehicleNumber,
    saleTier: 'retail',
    date: getTodayISO(),
    isGstBill,
    isTaxInclusive,
    lines,
    sparePartsTotalPaise: sparePartsTotal,
    oilTotalPaise: oilTotal,
    bearingTotalPaise: bearingTotal,
    labourTotalPaise: labourTotal,
    otherChargesPaise: 0,
    discountTotalPaise: discountTotal,
    taxableValuePaise: grandTotal - gstTotal,
    gstTotalPaise: gstTotal,
    grandTotalPaise: grandTotal,
    advanceAdjustedPaise: adv,
    paidPaise: adv,
    duePaise: due,
    paymentMode: due > 0 ? 'ઉધાર' : 'રોકડ',
    status: due === 0 ? 'paid' : adv > 0 ? 'partial' : 'unpaid',
    notes: job.notes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return finalizeInvoice(invoice);
}

/** Sales Return (damaged/used parts NEVER re-enter saleable inventory!) */
export async function createSalesReturn(ret: SalesReturn): Promise<SalesReturn> {
  const db = await getDB();
  for (const line of ret.lines) {
    const item = await db.get('inventory', line.itemId);
    if (!item) continue;
    const isSaleable = line.condition === 'saleable';
    const updated: InventoryItem = {
      ...item,
      currentQty: isSaleable ? item.currentQty + line.qty : item.currentQty,
      damagedQty: isSaleable ? item.damagedQty : item.damagedQty + line.qty,
      updatedAt: new Date().toISOString(),
    };
    if (updated.category === 'oil_lubricant') {
      if (updated.oilTrackMode === 'bulk') updated.bulkQtyMl = updated.currentQty;
      else updated.bottleQty = updated.currentQty;
    }
    await db.put('inventory', updated);
    await recordStockMovement(
      updated,
      'customer_return',
      isSaleable ? line.qty : 0,
      line.ratePaise,
      'return',
      ret.id,
      `ગ્રાહક રિટર્ન (${line.condition === 'saleable' ? 'વેચાણલાયક' : line.condition === 'damaged' ? 'નુકસાનગ્રસ્ત' : 'વપરાયેલ'}): ${ret.reason}`,
      ret.date,
      isSaleable
    );
  }

  const refundAcc = ret.refundMode === 'ઉધાર' ? 'ACC-AR' : paymentModeToAccountId(ret.refundMode);
  await postJournalEntry({
    date: ret.date,
    description: `વેચાણ રિટર્ન ${ret.id} (બિલ: ${ret.invoiceId})`,
    referenceType: 'sales_return',
    referenceId: ret.id,
    lines: [
      { accountId: 'ACC-SALES-RET', accountName: 'વેચાણ રિટર્ન', debitPaise: ret.totalPaise, creditPaise: 0 },
      { accountId: refundAcc, accountName: ret.refundMode, debitPaise: 0, creditPaise: ret.totalPaise },
    ],
  });

  await db.put('salesReturns', ret);
  return ret;
}

/** Record Payment / Receipt / Transfer with Double-Entry Journal */
export async function recordPayment(
  input: Omit<PaymentRecord, 'id' | 'createdAt'> & { skipDocUpdate?: boolean }
): Promise<PaymentRecord> {
  const db = await getDB();
  const prefix = input.direction === 'in' ? 'RCP' : 'PAY';
  const id = await nextSequentialId(input.direction === 'in' ? 'receipt' : 'payment', prefix, 4);
  const { skipDocUpdate, ...rest } = input;
  const record: PaymentRecord = {
    ...rest,
    id,
    createdAt: new Date().toISOString(),
  };

  const accounts = await db.getAll('accounts');
  const accName = (accId: string) => accounts.find((a) => a.id === accId)?.nameGu ?? accId;

  let jLines: JournalLine[] = [];
  if (record.category === 'account_transfer' && record.toAccountId) {
    // Transfer is strictly Asset <-> Asset: NOT income, NOT expense!
    jLines = [
      { accountId: record.toAccountId, accountName: accName(record.toAccountId), debitPaise: record.amountPaise, creditPaise: 0 },
      { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: 0, creditPaise: record.amountPaise },
    ];
  } else if (record.direction === 'in') {
    if (record.category === 'other_income') {
      jLines = [
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: 'ACC-OTHER-INC', accountName: accName('ACC-OTHER-INC'), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    } else if (record.category === 'supplier_refund') {
      jLines = [
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: 'ACC-AP', accountName: accName('ACC-AP'), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    } else {
      // Customer invoice collection / old due / advance => clears AR (never new income!)
      jLines = [
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: 'ACC-AR', accountName: accName('ACC-AR'), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    }
  } else {
    if (record.category === 'supplier_purchase') {
      // Supplier settlement clears AP (never duplicate expense!)
      jLines = [
        { accountId: 'ACC-AP', accountName: accName('ACC-AP'), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    } else if (record.category === 'customer_refund') {
      jLines = [
        { accountId: 'ACC-AR', accountName: accName('ACC-AR'), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    } else if (record.category === 'salary' || record.category === 'staff_advance') {
      jLines = [
        { accountId: 'ACC-SAL', accountName: accName('ACC-SAL'), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    } else {
      jLines = [
        { accountId: 'ACC-EXP', accountName: accName('ACC-EXP'), debitPaise: record.amountPaise, creditPaise: 0 },
        { accountId: record.accountId, accountName: accName(record.accountId), debitPaise: 0, creditPaise: record.amountPaise },
      ];
    }
  }

  await postJournalEntry({
    date: record.date,
    description: `${record.partyName} — ${record.notes || record.category}`,
    referenceType: 'payment',
    referenceId: record.id,
    lines: jLines,
  });

  // Update linked invoice / purchase / job card balance
  if (!skipDocUpdate) {
    if (record.invoiceId) {
      const inv = await db.get('invoices', record.invoiceId);
      if (inv) {
        const newPaid = inv.paidPaise + record.amountPaise;
        const newDue = Math.max(0, inv.grandTotalPaise - newPaid);
        await db.put('invoices', {
          ...inv,
          paidPaise: newPaid,
          duePaise: newDue,
          status: newDue === 0 ? 'paid' : 'partial',
          updatedAt: new Date().toISOString(),
        });
      }
    }
    if (record.purchaseId) {
      const pur = await db.get('purchases', record.purchaseId);
      if (pur) {
        const newPaid = pur.paidPaise + record.amountPaise;
        const newDue = Math.max(0, pur.totalPaise - newPaid);
        await db.put('purchases', {
          ...pur,
          paidPaise: newPaid,
          duePaise: newDue,
          updatedAt: new Date().toISOString(),
        });
      }
    }
    if (record.jobCardId && record.category === 'customer_advance') {
      const job = await db.get('jobCards', record.jobCardId);
      if (job) {
        await db.put('jobCards', {
          ...job,
          advancePaidPaise: (job.advancePaidPaise || 0) + record.amountPaise,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  await db.put('payments', record);
  return record;
}

/** Record Shop Expense with Double-Entry */
export async function recordExpense(expense: ExpenseRecord): Promise<ExpenseRecord> {
  const db = await getDB();
  await db.put('expenses', expense);
  const accId = expense.accountId || paymentModeToAccountId(expense.paymentMode);
  await postJournalEntry({
    date: expense.date,
    description: `ખર્ચ (${expense.category}): ${expense.description}`,
    referenceType: 'expense',
    referenceId: expense.id,
    lines: [
      { accountId: 'ACC-EXP', accountName: 'દુકાનનો ખર્ચ ખાતું', debitPaise: expense.amountPaise, creditPaise: 0 },
      { accountId: accId, accountName: expense.paymentMode, debitPaise: 0, creditPaise: expense.amountPaise },
    ],
  });
  return expense;
}

/** Compute live Customer Outstanding Balance (opening + invoices - payments - salesReturns) */
export async function computeCustomerOutstandingMap(): Promise<Record<string, number>> {
  const db = await getDB();
  const [customers, invoices, payments, returns] = await Promise.all([
    db.getAll('customers'),
    db.getAll('invoices'),
    db.getAll('payments'),
    db.getAll('salesReturns'),
  ]);
  const map: Record<string, number> = {};
  for (const c of customers) {
    map[c.id] = c.openingBalancePaise ?? 0;
  }
  for (const inv of invoices) {
    if (inv.customerId && inv.status !== 'cancelled') {
      map[inv.customerId] = (map[inv.customerId] ?? 0) + inv.grandTotalPaise;
    }
  }
  for (const p of payments) {
    if (p.partyType === 'customer' && p.partyId) {
      if (p.direction === 'in') map[p.partyId] = (map[p.partyId] ?? 0) - p.amountPaise;
      else if (p.category === 'customer_refund') map[p.partyId] = (map[p.partyId] ?? 0) + p.amountPaise;
    }
  }
  for (const r of returns) {
    if (r.customerId && r.refundMode === 'ઉધાર') {
      map[r.customerId] = (map[r.customerId] ?? 0) - r.totalPaise;
    }
  }
  return map;
}

/** Compute live Supplier Payable Balance (opening + purchases - payments - purchaseReturns) */
export async function computeSupplierPayableMap(): Promise<Record<string, number>> {
  const db = await getDB();
  const [suppliers, purchases, payments, returns] = await Promise.all([
    db.getAll('suppliers'),
    db.getAll('purchases'),
    db.getAll('payments'),
    db.getAll('purchaseReturns'),
  ]);
  const map: Record<string, number> = {};
  for (const s of suppliers) {
    map[s.id] = s.openingBalancePaise ?? 0;
  }
  for (const pur of purchases) {
    if (pur.status !== 'draft') {
      map[pur.supplierId] = (map[pur.supplierId] ?? 0) + pur.totalPaise;
    }
  }
  for (const p of payments) {
    if (p.partyType === 'supplier' && p.partyId) {
      if (p.direction === 'out') map[p.partyId] = (map[p.partyId] ?? 0) - p.amountPaise;
      else if (p.category === 'supplier_refund') map[p.partyId] = (map[p.partyId] ?? 0) + p.amountPaise;
    }
  }
  for (const r of returns) {
    map[r.supplierId] = (map[r.supplierId] ?? 0) - r.totalPaise;
  }
  return map;
}

/** Compute Double-Entry Account Balances */
export function computeAccountBalances(
  accounts: { id: string; openingBalancePaise: number; type: string }[],
  entries: JournalEntry[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const acc of accounts) {
    balances[acc.id] = acc.openingBalancePaise || 0;
  }
  for (const entry of entries) {
    for (const line of entry.lines) {
      const acc = accounts.find((a) => a.id === line.accountId);
      const isDebitNormal = !acc || acc.type === 'asset' || acc.type === 'expense';
      const delta = isDebitNormal ? line.debitPaise - line.creditPaise : line.creditPaise - line.debitPaise;
      balances[line.accountId] = (balances[line.accountId] ?? 0) + delta;
    }
  }
  return balances;
}

/** Compute Profit & Loss strictly separated from GST & transfers */
export function computePnL(
  invoices: Invoice[],
  salesReturns: SalesReturn[],
  expenses: ExpenseRecord[],
  payments: PaymentRecord[],
  startDate?: string,
  endDate?: string
) {
  const inRange = (d: string) => (!startDate || d >= startDate) && (!endDate || d <= endDate);

  let grossSalesPaise = 0;
  let labourRevenuePaise = 0;
  let gstCollectedPaise = 0;
  let cogsPaise = 0;

  for (const inv of invoices) {
    if (inv.status === 'cancelled' || !inRange(inv.date)) continue;
    gstCollectedPaise += inv.gstTotalPaise;
    for (const l of inv.lines) {
      const net = l.lineTotalPaise - l.taxPaise;
      if (l.lineType === 'labour' || l.lineType === 'other') {
        labourRevenuePaise += net;
      } else {
        grossSalesPaise += net;
        if (l.costPaise) cogsPaise += Math.round(l.costPaise * l.quantity);
      }
    }
  }

  let salesReturnsPaise = 0;
  for (const r of salesReturns) {
    if (inRange(r.date)) salesReturnsPaise += r.totalPaise;
  }

  const netSalesPaise = grossSalesPaise - salesReturnsPaise;
  const totalRevenuePaise = netSalesPaise + labourRevenuePaise;
  const grossProfitPaise = totalRevenuePaise - cogsPaise;

  let operatingExpensesPaise = 0;
  for (const e of expenses) {
    if (inRange(e.date)) operatingExpensesPaise += e.amountPaise;
  }
  for (const p of payments) {
    if ((p.category === 'salary' || p.category === 'staff_advance') && inRange(p.date)) {
      operatingExpensesPaise += p.amountPaise;
    }
  }

  const netOperatingProfitPaise = grossProfitPaise - operatingExpensesPaise;

  const actualCashReceivedPaise = payments
    .filter((p) => p.direction === 'in' && p.category !== 'account_transfer' && inRange(p.date))
    .reduce((s, p) => s + p.amountPaise, 0);

  return {
    grossSalesPaise,
    salesReturnsPaise,
    netSalesPaise,
    labourRevenuePaise,
    totalRevenuePaise,
    gstCollectedPaise,
    cogsPaise,
    grossProfitPaise,
    operatingExpensesPaise,
    netOperatingProfitPaise,
    actualCashReceivedPaise,
  };
}
