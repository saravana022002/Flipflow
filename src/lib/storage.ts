import type {
  Category,
  Condition,
  FlipFlowData,
  InventoryItem,
  InventoryStatus,
  SellPlatform,
  SoldItem,
  SourcePlatform,
  WatchlistItem,
} from '../types';
import { escapeCSV, makeId, num, parseCSV, todayISO } from './format';
import { createSampleInventory, createSampleSold, createSampleWatchlist } from './sampleData';

export const STORAGE_KEY = 'flipflow_data_v1';

export function createInitialData(): FlipFlowData {
  return {
    version: 1,
    savedEvaluations: [],
    watchlist: createSampleWatchlist(),
    inventory: createSampleInventory(),
    sold: createSampleSold(),
    cityHint: '',
    theme: 'dark',
  };
}

export function loadData(): FlipFlowData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<FlipFlowData>;
    return {
      version: 1,
      savedEvaluations: Array.isArray(parsed.savedEvaluations) ? parsed.savedEvaluations : [],
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      sold: Array.isArray(parsed.sold) ? parsed.sold : [],
      cityHint: typeof parsed.cityHint === 'string' ? parsed.cityHint : '',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return createInitialData();
  }
}

export function saveData(data: FlipFlowData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJSON(data: FlipFlowData): void {
  const stamp = todayISO();
  triggerDownload(
    `flipflow-backup-${stamp}.json`,
    JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2),
    'application/json',
  );
}

export function exportWatchlistCSV(items: WatchlistItem[]): void {
  const header = ['model', 'category', 'fastSellPrice', 'targetProfit', 'estimatedFees', 'safetyBufferPct', 'keywords', 'notes'];
  const lines = [
    header.join(','),
    ...items.map((w) =>
      [w.model, w.category, w.fastSellPrice, w.targetProfit, w.estimatedFees, w.safetyBufferPct, w.keywords, w.notes]
        .map(escapeCSV)
        .join(','),
    ),
  ];
  triggerDownload(`flipflow-watchlist-${todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportInventoryCSV(items: InventoryItem[]): void {
  const header = [
    'title',
    'category',
    'sourcePlatform',
    'condition',
    'purchaseDate',
    'purchasePrice',
    'repairCost',
    'pickupCost',
    'packagingCost',
    'platformFeePct',
    'totalCost',
    'targetResalePrice',
    'listedPrice',
    'status',
    'notes',
  ];
  const lines = [
    header.join(','),
    ...items.map((i) =>
      [
        i.title,
        i.category,
        i.sourcePlatform,
        i.condition,
        i.purchaseDate,
        i.purchasePrice,
        i.repairCost,
        i.pickupCost,
        i.packagingCost,
        i.platformFeePct,
        i.totalCost,
        i.targetResalePrice,
        i.listedPrice,
        i.status,
        i.notes,
      ]
        .map(escapeCSV)
        .join(','),
    ),
  ];
  triggerDownload(`flipflow-inventory-${todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportSoldCSV(items: SoldItem[]): void {
  const header = [
    'title',
    'category',
    'sourcePlatform',
    'sellPlatform',
    'condition',
    'purchaseDate',
    'soldDate',
    'totalCost',
    'salePrice',
    'sellingFees',
    'netProceeds',
    'netProfit',
    'daysToSell',
    'notes',
  ];
  const lines = [
    header.join(','),
    ...items.map((s) =>
      [
        s.title,
        s.category,
        s.sourcePlatform,
        s.sellPlatform,
        s.condition,
        s.purchaseDate,
        s.soldDate,
        s.totalCost,
        s.salePrice,
        s.sellingFees,
        s.netProceeds,
        s.netProfit,
        s.daysToSell,
        s.notes,
      ]
        .map(escapeCSV)
        .join(','),
    ),
  ];
  triggerDownload(`flipflow-sold-${todayISO()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}

export type CSVImportResult =
  | { kind: 'watchlist'; items: WatchlistItem[] }
  | { kind: 'inventory'; items: InventoryItem[] }
  | { kind: 'sold'; items: SoldItem[] };

const VALID_CATEGORIES = new Set<Category>([
  'Electronics',
  'Bikes',
  'Furniture',
  'Sneakers',
  'Retail Clearance',
  'Other',
]);
const VALID_SOURCES = new Set<SourcePlatform>(['OLX', 'FB Marketplace', 'Local Store', 'Offline']);
const VALID_SELL = new Set<SellPlatform>(['OLX', 'FB Marketplace', 'Instagram', 'Offline']);
const VALID_CONDS = new Set<Condition>(['Sealed', 'Mint', 'Good', 'Needs Minor Repair']);
const VALID_STATUS = new Set<InventoryStatus>(['Prep', 'Listed', 'Reserved']);

function asCategory(v: string): Category {
  return VALID_CATEGORIES.has(v as Category) ? (v as Category) : 'Other';
}
function asSource(v: string): SourcePlatform {
  return VALID_SOURCES.has(v as SourcePlatform) ? (v as SourcePlatform) : 'OLX';
}
function asSell(v: string): SellPlatform {
  return VALID_SELL.has(v as SellPlatform) ? (v as SellPlatform) : 'OLX';
}
function asCond(v: string): Condition {
  return VALID_CONDS.has(v as Condition) ? (v as Condition) : 'Good';
}
function asStatus(v: string): InventoryStatus {
  return VALID_STATUS.has(v as InventoryStatus) ? (v as InventoryStatus) : 'Listed';
}

export function parseImportedCSV(text: string): CSVImportResult {
  const rows = parseCSV(text);
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one data row.');
  }
  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const idx = (name: string) => headers.indexOf(name.toLowerCase());
  const get = (row: string[], name: string) => {
    const i = idx(name);
    return i >= 0 ? (row[i] ?? '') : '';
  };

  if (headers.includes('fastsellprice') || headers.includes('model')) {
    const items: WatchlistItem[] = rows.slice(1).map((r) => ({
      id: makeId('w'),
      model: get(r, 'model') || 'Imported Item',
      category: asCategory(get(r, 'category')),
      fastSellPrice: num(get(r, 'fastSellPrice')),
      targetProfit: num(get(r, 'targetProfit')),
      estimatedFees: num(get(r, 'estimatedFees')),
      safetyBufferPct: num(get(r, 'safetyBufferPct')) || 5,
      keywords: get(r, 'keywords') || get(r, 'model'),
      notes: get(r, 'notes'),
      createdAt: todayISO(),
    }));
    return { kind: 'watchlist', items };
  }

  if (headers.includes('solddate') || headers.includes('saleprice')) {
    const items: SoldItem[] = rows.slice(1).map((r) => {
      const totalCost = num(get(r, 'totalCost'));
      const salePrice = num(get(r, 'salePrice'));
      const sellingFees = num(get(r, 'sellingFees'));
      const netProceeds = num(get(r, 'netProceeds')) || salePrice - sellingFees;
      const netProfit = num(get(r, 'netProfit')) || netProceeds - totalCost;
      return {
        id: makeId('s'),
        title: get(r, 'title') || 'Imported Sold Item',
        category: asCategory(get(r, 'category')),
        sourcePlatform: asSource(get(r, 'sourcePlatform')),
        sellPlatform: asSell(get(r, 'sellPlatform')),
        condition: asCond(get(r, 'condition')),
        purchaseDate: get(r, 'purchaseDate') || todayISO(),
        soldDate: get(r, 'soldDate') || todayISO(),
        totalCost,
        salePrice,
        sellingFees,
        netProceeds,
        netProfit,
        daysToSell: Math.max(0, Math.round(num(get(r, 'daysToSell')))),
        notes: get(r, 'notes'),
      };
    });
    return { kind: 'sold', items };
  }

  if (headers.includes('title') || headers.includes('totalcost')) {
    const items: InventoryItem[] = rows.slice(1).map((r) => {
      const purchasePrice = num(get(r, 'purchasePrice'));
      const repairCost = num(get(r, 'repairCost'));
      const pickupCost = num(get(r, 'pickupCost'));
      const packagingCost = num(get(r, 'packagingCost'));
      const totalCost =
        num(get(r, 'totalCost')) || purchasePrice + repairCost + pickupCost + packagingCost;
      const targetResalePrice = num(get(r, 'targetResalePrice'));
      return {
        id: makeId('i'),
        title: get(r, 'title') || 'Imported Item',
        category: asCategory(get(r, 'category')),
        sourcePlatform: asSource(get(r, 'sourcePlatform')),
        condition: asCond(get(r, 'condition')),
        purchaseDate: get(r, 'purchaseDate') || todayISO(),
        purchasePrice: purchasePrice || totalCost,
        repairCost,
        pickupCost,
        packagingCost,
        platformFeePct: num(get(r, 'platformFeePct')),
        totalCost,
        targetResalePrice,
        listedPrice: num(get(r, 'listedPrice')) || targetResalePrice,
        status: asStatus(get(r, 'status')),
        notes: get(r, 'notes'),
      };
    });
    return { kind: 'inventory', items };
  }

  throw new Error('Could not recognize CSV headers. Export a CSV first to match columns.');
}

export function parseImportedJSON(text: string): FlipFlowData {
  const parsed = JSON.parse(text) as Partial<FlipFlowData>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }
  const hasAny =
    Array.isArray(parsed.watchlist) ||
    Array.isArray(parsed.inventory) ||
    Array.isArray(parsed.sold);
  if (!hasAny) {
    throw new Error('JSON file does not contain FlipFlow watchlist, inventory, or sold arrays.');
  }
  return {
    version: 1,
    savedEvaluations: Array.isArray(parsed.savedEvaluations) ? parsed.savedEvaluations : [],
    watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [],
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
    sold: Array.isArray(parsed.sold) ? parsed.sold : [],
    cityHint: typeof parsed.cityHint === 'string' ? parsed.cityHint : '',
    theme: parsed.theme === 'light' ? 'light' : 'dark',
  };
}
