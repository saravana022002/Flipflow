export type TabId = 'evaluator' | 'watchlist' | 'inventory' | 'pnl';

export type Category =
  | 'Electronics'
  | 'Bikes'
  | 'Furniture'
  | 'Sneakers'
  | 'Retail Clearance'
  | 'Other';

export type SourcePlatform =
  | 'OLX'
  | 'FB Marketplace'
  | 'Local Store'
  | 'Offline';

export type SellPlatform =
  | 'OLX'
  | 'FB Marketplace'
  | 'Instagram'
  | 'Offline';

export type Condition =
  | 'Sealed'
  | 'Mint'
  | 'Good'
  | 'Needs Minor Repair';

export type InventoryStatus = 'Prep' | 'Listed' | 'Reserved';

export type VerdictType = 'STRONG BUY' | 'NEGOTIATE DOWN' | 'PASS — STALE RISK';

export type StaleLevel = 'fresh' | 'warning' | 'critical';

export interface DealDraft {
  title: string;
  category: Category;
  sourcePlatform: SourcePlatform;
  askingPrice: string;
  targetBuyPrice: string;
  resalePrice: string;
  lowestComp: string;
  avgSoldComp: string;
  repairCost: string;
  pickupCost: string;
  packagingCost: string;
  platformFeePct: string;
  condition: Condition;
  daysLive: string;
  notes: string;
}

export interface SavedEvaluation extends DealDraft {
  id: string;
  savedAt: string;
}

export interface VelocityBreakdownItem {
  label: string;
  score: number;
  max: number;
  detail: string;
}

export interface DealEvaluation {
  hasInput: boolean;
  askingPrice: number;
  buyPrice: number;
  usingTargetBuy: boolean;
  resalePrice: number;
  lowestComp: number;
  avgSoldComp: number;
  repairCost: number;
  pickupCost: number;
  packagingCost: number;
  fixedExtraCosts: number;
  platformFeePct: number;
  platformFee: number;
  totalLandedCost: number;
  netProfit: number;
  netMarginPct: number;
  roiPct: number;
  askingLandedCost: number;
  askingProfit: number;
  askingRoiPct: number;
  spreadSource: 'Lowest Comp' | 'Avg Sold Comp' | 'Est. Resale';
  referenceComp: number;
  spreadBelowCompPct: number;
  landedSpreadPct: number;
  velocityScore: number;
  velocityBreakdown: VelocityBreakdownItem[];
  desperationLabel: string;
  desperationHint: string;
  verdict: VerdictType;
  verdictReason: string;
  maxBuyFor25Roi: number;
  maxBuyFor1000Profit: number;
  maxBuyForStrongBuy: number;
  suggestedOfferPrice: number;
  suggestedListPrice: number;
}

export interface WatchlistItem {
  id: string;
  model: string;
  category: Category;
  fastSellPrice: number;
  targetProfit: number;
  estimatedFees: number;
  safetyBufferPct: number;
  keywords: string;
  notes: string;
  createdAt: string;
  isSample?: boolean;
}

export interface InventoryItem {
  id: string;
  title: string;
  category: Category;
  sourcePlatform: SourcePlatform;
  condition: Condition;
  purchaseDate: string; // YYYY-MM-DD
  purchasePrice: number;
  repairCost: number;
  pickupCost: number;
  packagingCost: number;
  platformFeePct: number;
  totalCost: number; // purchase + repair + pickup + packaging (pre-sale cash deployed)
  targetResalePrice: number;
  listedPrice: number;
  status: InventoryStatus;
  notes: string;
  isSample?: boolean;
}

export interface SoldItem {
  id: string;
  title: string;
  category: Category;
  sourcePlatform: SourcePlatform;
  sellPlatform: SellPlatform;
  condition: Condition;
  purchaseDate: string; // YYYY-MM-DD
  soldDate: string; // YYYY-MM-DD
  totalCost: number; // pre-sale cash deployed
  salePrice: number; // gross sale price
  sellingFees: number; // platform/ad/shipping fee on sale
  netProceeds: number; // salePrice - sellingFees
  netProfit: number; // netProceeds - totalCost
  daysToSell: number;
  notes: string;
  isSample?: boolean;
}

export interface FlipFlowData {
  version: number;
  savedEvaluations: SavedEvaluation[];
  watchlist: WatchlistItem[];
  inventory: InventoryItem[];
  sold: SoldItem[];
  cityHint: string;
  theme: 'dark' | 'light';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export const CATEGORIES: Category[] = [
  'Electronics',
  'Bikes',
  'Furniture',
  'Sneakers',
  'Retail Clearance',
  'Other',
];

export const SOURCE_PLATFORMS: SourcePlatform[] = [
  'OLX',
  'FB Marketplace',
  'Local Store',
  'Offline',
];

export const SELL_PLATFORMS: SellPlatform[] = [
  'OLX',
  'FB Marketplace',
  'Instagram',
  'Offline',
];

export const CONDITIONS: Condition[] = [
  'Sealed',
  'Mint',
  'Good',
  'Needs Minor Repair',
];

export const INVENTORY_STATUSES: InventoryStatus[] = [
  'Prep',
  'Listed',
  'Reserved',
];
