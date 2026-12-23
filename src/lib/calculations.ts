import type {
  Category,
  Condition,
  DealDraft,
  DealEvaluation,
  InventoryItem,
  SellPlatform,
  SoldItem,
  StaleLevel,
  VelocityBreakdownItem,
  VerdictType,
  WatchlistItem,
} from '../types';
import { daysBetween, num, roundNicePrice } from './format';

const FAST_ELECTRONICS_RE =
  /\b(iphone|macbook|ipad|airpods|ps5|ps4|playstation|xbox|switch|steam deck|rtx|gtx|gpu|monitor|pixel|galaxy|oneplus|sony|canon|nikon|fujifilm|gopro|watch|kindle|bose|dyson)\b/i;

const FAST_SNEAKERS_RE =
  /\b(jordan|dunk|nike|yeezy|adidas|samba|gazelle|new balance|nb\s?\d|salomon|asics|puma|air force|af1|ultraboost)\b/i;

const FAST_BIKES_RE =
  /\b(trek|giant|cannondale|specialized|scott|btwin|triban|rockrider|firefox|montra|hero|mtb|hybrid|road bike|shimano|disc)\b/i;

const FAST_FURNITURE_RE =
  /\b(herman miller|steelcase|standing desk|ergonomic|ikea|study table|office chair|monitor arm|teak|solid wood)\b/i;

const BULKY_FURNITURE_RE =
  /\b(sofa|couch|bed|queen|king|wardrobe|almirah|cupboard|mattress|dining table|recliner|sectional|fridge|washing machine)\b/i;

const FAST_RETAIL_RE =
  /\b(sealed|bnib|nwt|lego|stanley|dyson|bose|jbl|apple|ninja|philips|braun|nike|adidas|clearance)\b/i;

function computeCategorySpeed(title: string, category: Category): { score: number; detail: string } {
  const max = 35;
  let score = 18;
  let detail = 'Average local resale turnover';

  switch (category) {
    case 'Electronics':
      score = 30;
      detail = 'High buyer liquidity';
      if (FAST_ELECTRONICS_RE.test(title)) {
        score = 35;
        detail = 'Tier-1 high-velocity tech model';
      }
      break;
    case 'Sneakers':
      score = 28;
      detail = 'Strong thrift & collector demand';
      if (FAST_SNEAKERS_RE.test(title)) {
        score = 34;
        detail = 'Hype / fast-moving sneaker brand';
      }
      break;
    case 'Bikes':
      score = 25;
      detail = 'Solid weekend commuter demand';
      if (FAST_BIKES_RE.test(title)) {
        score = 31;
        detail = 'Recognized brand / easy resale';
      }
      break;
    case 'Retail Clearance':
      score = 24;
      detail = 'Good sealed arbitrage velocity';
      if (FAST_RETAIL_RE.test(title)) {
        score = 30;
        detail = 'Branded sealed clearance flip';
      }
      break;
    case 'Furniture':
      score = 15;
      detail = 'Slower turnover, local pickup only';
      if (FAST_FURNITURE_RE.test(title)) {
        score = 24;
        detail = 'WFH / branded ergonomic demand';
      } else if (BULKY_FURNITURE_RE.test(title)) {
        score = 8;
        detail = 'Bulky furniture — high stale risk';
      }
      break;
    default:
      score = 17;
      detail = 'General category — verify demand';
      break;
  }

  return { score: Math.max(5, Math.min(max, score)), detail };
}

function computeSpreadScore(spreadPct: number, spreadSource: string): { score: number; detail: string } {
  let score = 0;
  if (spreadPct >= 35) {
    score = 35;
  } else if (spreadPct >= 25) {
    score = 28 + Math.round(((spreadPct - 25) / 10) * 7);
  } else if (spreadPct >= 20) {
    score = 23 + Math.round(((spreadPct - 20) / 5) * 5);
  } else if (spreadPct >= 10) {
    score = 12 + Math.round(((spreadPct - 10) / 10) * 10);
  } else if (spreadPct >= 0) {
    score = Math.round((spreadPct / 10) * 11);
  } else {
    score = 0;
  }

  const label =
    spreadPct >= 25
      ? `${spreadPct.toFixed(1)}% below ${spreadSource} (strong edge)`
      : spreadPct >= 20
        ? `${spreadPct.toFixed(1)}% below ${spreadSource} (meets min threshold)`
        : spreadPct >= 0
          ? `${spreadPct.toFixed(1)}% below ${spreadSource} (aim for ≥20–25%)`
          : `${Math.abs(spreadPct).toFixed(1)}% above ${spreadSource} (overpaying)`;

  return { score: Math.max(0, Math.min(35, score)), detail: label };
}

function computeConditionLogisticsScore(
  condition: Condition,
  category: Category,
  pickupCost: number,
  packagingCost: number,
): { score: number; detail: string } {
  const condMap: Record<Condition, number> = {
    Sealed: 13,
    Mint: 11,
    Good: 8,
    'Needs Minor Repair': 4,
  };
  const baseCond = condMap[condition];

  let ease = 6;
  if (category === 'Electronics' || category === 'Sneakers' || category === 'Retail Clearance') {
    ease = 7;
  } else if (category === 'Bikes') {
    ease = 4;
  } else if (category === 'Furniture') {
    ease = 2;
  }

  const transportPenalty = pickupCost + packagingCost > 1200 ? 3 : pickupCost + packagingCost > 600 ? 1 : 0;
  const score = Math.max(2, Math.min(20, baseCond + ease - transportPenalty));

  const easeNote =
    category === 'Furniture'
      ? 'bulky pickup'
      : category === 'Bikes'
        ? 'local handoff'
        : 'easy to ship/carry';
  return {
    score,
    detail: `${condition} · ${easeNote}${transportPenalty ? ' (high freight)' : ''}`,
  };
}

function computeLiquidityAndDesperation(daysLive: number): {
  score: number;
  detail: string;
  desperationLabel: string;
  desperationHint: string;
} {
  if (daysLive <= 3) {
    return {
      score: 9,
      detail: `${daysLive}d live — fresh active demand`,
      desperationLabel: 'Low — Act Fast',
      desperationHint: 'Fresh listing. Competition may move quickly; stay polite and offer immediate pickup.',
    };
  }
  if (daysLive <= 10) {
    return {
      score: 7,
      detail: `${daysLive}d live — healthy local liquidity`,
      desperationLabel: 'Medium — Good Leverage',
      desperationHint: 'Sitting for ~1 week. Most sellers accept 10–15% off for a hassle-free pickup.',
    };
  }
  if (daysLive <= 21) {
    return {
      score: 5,
      detail: `${daysLive}d live — slowing down`,
      desperationLabel: 'High — Seller Eager',
      desperationHint: 'Over 2 weeks unsold. Seller is likely open to a firm, respectful cash/UPI offer.',
    };
  }
  if (daysLive <= 35) {
    return {
      score: 3,
      detail: `${daysLive}d live — weak demand signal`,
      desperationLabel: 'Very High — Push Lower',
      desperationHint: '3+ weeks live. Negotiate hard or verify defects/pricing before buying.',
    };
  }
  return {
    score: 1,
    detail: `${daysLive}d live — stale local market`,
    desperationLabel: 'Extreme — Stale Warning',
    desperationHint: 'Over 35 days unsold. Only buy at deep liquidation discount with proven comps.',
  };
}

export function evaluateDeal(draft: DealDraft): DealEvaluation {
  const askingPrice = Math.max(0, num(draft.askingPrice));
  const rawTarget = draft.targetBuyPrice.trim();
  const parsedTarget = Math.max(0, num(rawTarget));
  const usingTargetBuy = rawTarget !== '' && parsedTarget > 0;
  const buyPrice = usingTargetBuy ? parsedTarget : askingPrice;

  const resalePrice = Math.max(0, num(draft.resalePrice));
  const lowestComp = Math.max(0, num(draft.lowestComp));
  const avgSoldComp = Math.max(0, num(draft.avgSoldComp));

  const repairCost = Math.max(0, num(draft.repairCost));
  const pickupCost = Math.max(0, num(draft.pickupCost));
  const packagingCost = Math.max(0, num(draft.packagingCost));
  const fixedExtraCosts = repairCost + pickupCost + packagingCost;

  const platformFeePct = Math.max(0, Math.min(50, num(draft.platformFeePct)));
  const platformFee = resalePrice * (platformFeePct / 100);

  const totalLandedCost = buyPrice + fixedExtraCosts + platformFee;
  const netProfit = resalePrice - totalLandedCost;
  const netMarginPct = resalePrice > 0 ? (netProfit / resalePrice) * 100 : 0;
  const roiPct = totalLandedCost > 0 ? (netProfit / totalLandedCost) * 100 : 0;

  // Asking price comparison (for side-by-side insight)
  const askingLandedCost = askingPrice + fixedExtraCosts + platformFee;
  const askingProfit = resalePrice - askingLandedCost;
  const askingRoiPct = askingLandedCost > 0 ? (askingProfit / askingLandedCost) * 100 : 0;

  // Comp reference for velocity spread
  let spreadSource: 'Lowest Comp' | 'Avg Sold Comp' | 'Est. Resale' = 'Est. Resale';
  let referenceComp = resalePrice;
  if (lowestComp > 0) {
    spreadSource = 'Lowest Comp';
    referenceComp = lowestComp;
  } else if (avgSoldComp > 0) {
    spreadSource = 'Avg Sold Comp';
    referenceComp = avgSoldComp;
  }

  const spreadBelowCompPct =
    referenceComp > 0 ? ((referenceComp - buyPrice) / referenceComp) * 100 : 0;
  const landedSpreadPct =
    referenceComp > 0 ? ((referenceComp - totalLandedCost) / referenceComp) * 100 : 0;

  const daysLive = Math.max(0, Math.round(num(draft.daysLive)));
  const hasInput = askingPrice > 0 || buyPrice > 0 || resalePrice > 0;

  // Velocity breakdown
  const catResult = computeCategorySpeed(draft.title, draft.category);
  const spreadResult = computeSpreadScore(spreadBelowCompPct, spreadSource);
  const condResult = computeConditionLogisticsScore(
    draft.condition,
    draft.category,
    pickupCost,
    packagingCost,
  );
  const liqResult = computeLiquidityAndDesperation(daysLive);

  const velocityBreakdown: VelocityBreakdownItem[] = [
    {
      label: 'Category Demand',
      score: catResult.score,
      max: 35,
      detail: catResult.detail,
    },
    {
      label: 'Spread vs Comp',
      score: spreadResult.score,
      max: 35,
      detail: spreadResult.detail,
    },
    {
      label: 'Condition & Logistics',
      score: condResult.score,
      max: 20,
      detail: condResult.detail,
    },
    {
      label: 'Market Liquidity',
      score: liqResult.score,
      max: 10,
      detail: liqResult.detail,
    },
  ];

  const rawVelocity =
    catResult.score + spreadResult.score + condResult.score + liqResult.score;
  const velocityScore = hasInput ? Math.max(1, Math.min(100, rawVelocity)) : 0;

  // Exact offer prices for thresholds
  // ROI >= 25%: (R - L) / L >= 0.25 => L <= R / 1.25 => B <= R / 1.25 - fixedExtra - fee
  const maxBuyFor25Roi = Math.max(0, Math.floor(resalePrice / 1.25 - fixedExtraCosts - platformFee));
  const maxBuyFor1000Profit = Math.max(0, Math.floor(resalePrice - fixedExtraCosts - platformFee - 1000));
  const maxBuyForStrongBuy = Math.min(maxBuyFor25Roi, maxBuyFor1000Profit);

  // Verdict logic (matches prompt spec strictly)
  let verdict: VerdictType = 'PASS — STALE RISK';
  let verdictReason = 'Enter buy and estimated resale prices to calculate deal verdict.';

  if (hasInput && resalePrice > 0) {
    const passesStrongBuy = roiPct >= 25 && netProfit >= 1000 && velocityScore >= 70;
    const costsKillDeal = maxBuyFor25Roi <= 0;
    const bulkySlowFail =
      draft.category === 'Furniture' && velocityScore < 55 && spreadBelowCompPct < 28;
    const staleOverpriced = daysLive >= 45 && spreadBelowCompPct < 20;

    if (passesStrongBuy) {
      verdict = 'STRONG BUY';
      verdictReason = `Hits all 3 gates: ${roiPct.toFixed(1)}% ROI (≥25%), ₹${Math.round(netProfit).toLocaleString('en-IN')} profit (≥₹1,000), and ${velocityScore}/100 velocity (≥70).`;
    } else if (
      costsKillDeal ||
      (spreadBelowCompPct < 8 && maxBuyFor25Roi < askingPrice * 0.65) ||
      velocityScore < 42 ||
      bulkySlowFail ||
      staleOverpriced
    ) {
      verdict = 'PASS — STALE RISK';
      if (costsKillDeal) {
        verdictReason =
          'Prep costs, pickup, and fees wipe out a 25% ROI even at ₹0 buy price.';
      } else if (bulkySlowFail) {
        verdictReason =
          'Bulky/slow furniture with insufficient margin buffer — high risk of tied-up cash.';
      } else if (staleOverpriced) {
        verdictReason = `Listed ${daysLive}d+ with tight spread (${spreadBelowCompPct.toFixed(1)}%). Weak local demand.`;
      } else if (spreadBelowCompPct < 8) {
        verdictReason = `Only ${spreadBelowCompPct.toFixed(1)}% below ${spreadSource.toLowerCase()} — asking too close to resale value.`;
      } else {
        verdictReason = `Low velocity score (${velocityScore}/100). Slow mover or razor-thin discount.`;
      }
    } else {
      verdict = 'NEGOTIATE DOWN';
      const gaps: string[] = [];
      if (roiPct < 25) gaps.push(`ROI ${roiPct.toFixed(1)}% < 25%`);
      if (netProfit < 1000) gaps.push(`profit ₹${Math.round(netProfit).toLocaleString('en-IN')} < ₹1,000`);
      if (velocityScore < 70) gaps.push(`velocity ${velocityScore} < 70`);
      verdictReason = `Needs lower entry (${gaps.join(' · ')}). Max offer for 25% ROI: ₹${maxBuyFor25Roi.toLocaleString('en-IN')}.`;
    }
  }

  // Negotiation anchor price
  const suggestedOfferPrice =
    maxBuyFor25Roi > 0 && (verdict !== 'STRONG BUY' || !usingTargetBuy)
      ? Math.min(buyPrice > 0 ? buyPrice : maxBuyFor25Roi, maxBuyFor25Roi)
      : buyPrice;

  // Recommended resale list price (8% negotiation cushion above target resale)
  const suggestedListPrice = resalePrice > 0 ? roundNicePrice(resalePrice * 1.08) : 0;

  return {
    hasInput,
    askingPrice,
    buyPrice,
    usingTargetBuy,
    resalePrice,
    lowestComp,
    avgSoldComp,
    repairCost,
    pickupCost,
    packagingCost,
    fixedExtraCosts,
    platformFeePct,
    platformFee,
    totalLandedCost,
    netProfit,
    netMarginPct,
    roiPct,
    askingLandedCost,
    askingProfit,
    askingRoiPct,
    spreadSource,
    referenceComp,
    spreadBelowCompPct,
    landedSpreadPct,
    velocityScore,
    velocityBreakdown,
    desperationLabel: liqResult.desperationLabel,
    desperationHint: liqResult.desperationHint,
    verdict,
    verdictReason,
    maxBuyFor25Roi,
    maxBuyFor1000Profit,
    maxBuyForStrongBuy,
    suggestedOfferPrice,
    suggestedListPrice,
  };
}

export function calcWatchlistMaxBuy(item: Pick<WatchlistItem, 'fastSellPrice' | 'targetProfit' | 'estimatedFees' | 'safetyBufferPct'>): {
  maxBuyPrice: number;
  bufferAmount: number;
  impliedRoiPct: number;
  totalCapital: number;
} {
  const bufferAmount = Math.round(item.fastSellPrice * (item.safetyBufferPct / 100));
  const rawMax = item.fastSellPrice - bufferAmount - item.targetProfit - item.estimatedFees;
  const maxBuyPrice = Math.max(0, Math.floor(rawMax));
  const totalCapital = maxBuyPrice + item.estimatedFees;
  const impliedRoiPct = totalCapital > 0 ? (item.targetProfit / totalCapital) * 100 : 0;
  return { maxBuyPrice, bufferAmount, impliedRoiPct, totalCapital };
}

export interface StaleInfo {
  daysHeld: number;
  level: StaleLevel;
  label: string;
  cut5Price: number;
  cut7Price: number;
  cut10Price: number;
  breakEvenPrice: number;
}

export function getStaleInfo(item: InventoryItem): StaleInfo {
  const daysHeld = daysBetween(item.purchaseDate);
  const activePrice = item.listedPrice > 0 ? item.listedPrice : item.targetResalePrice;
  const feeRate = Math.max(0, Math.min(0.45, item.platformFeePct / 100));
  const breakEvenPrice = Math.ceil(item.totalCost / (1 - feeRate));

  const cut5Price = roundNicePrice(activePrice * 0.95);
  const cut7Price = roundNicePrice(activePrice * 0.93);
  const cut10Price = roundNicePrice(activePrice * 0.9);

  if (daysHeld <= 7) {
    return {
      daysHeld,
      level: 'fresh',
      label: 'Fresh',
      cut5Price,
      cut7Price,
      cut10Price,
      breakEvenPrice,
    };
  }
  if (daysHeld <= 14) {
    return {
      daysHeld,
      level: 'warning',
      label: 'Price Drop Suggested',
      cut5Price,
      cut7Price,
      cut10Price,
      breakEvenPrice,
    };
  }
  return {
    daysHeld,
    level: 'critical',
    label: 'Liquidate Now',
    cut5Price,
    cut7Price,
    cut10Price,
    breakEvenPrice,
  };
}

export interface CategoryStat {
  category: Category;
  count: number;
  totalProfit: number;
  totalDeployed: number;
  totalDays: number;
  avgDays: number;
  roiPct: number;
  profitPerDay: number;
}

export interface PlatformStat {
  platform: SellPlatform;
  count: number;
  totalProfit: number;
  totalRevenue: number;
  avgDays: number;
}

export interface PnLSummary {
  totalCount: number;
  cashDeployed: number;
  grossRevenue: number;
  totalSellingFees: number;
  cashRecovered: number; // net proceeds
  realizedProfit: number;
  overallRoiPct: number;
  avgDaysToSell: number;
  avgProfitPerFlip: number;
  winRatePct: number;
  profitPerDayOverall: number;
  categoryStats: CategoryStat[];
  bestCategory: CategoryStat | null;
  platformStats: PlatformStat[];
  timeline: { label: string; date: string; profit: number; cumulativeProfit: number; title: string }[];
}

export function computePnLSummary(sold: SoldItem[]): PnLSummary {
  if (sold.length === 0) {
    return {
      totalCount: 0,
      cashDeployed: 0,
      grossRevenue: 0,
      totalSellingFees: 0,
      cashRecovered: 0,
      realizedProfit: 0,
      overallRoiPct: 0,
      avgDaysToSell: 0,
      avgProfitPerFlip: 0,
      winRatePct: 0,
      profitPerDayOverall: 0,
      categoryStats: [],
      bestCategory: null,
      platformStats: [],
      timeline: [],
    };
  }

  let cashDeployed = 0;
  let grossRevenue = 0;
  let totalSellingFees = 0;
  let cashRecovered = 0;
  let realizedProfit = 0;
  let totalDays = 0;
  let wins = 0;

  const catMap = new Map<Category, { count: number; profit: number; deployed: number; days: number }>();
  const platMap = new Map<SellPlatform, { count: number; profit: number; revenue: number; days: number }>();

  for (const item of sold) {
    cashDeployed += item.totalCost;
    grossRevenue += item.salePrice;
    totalSellingFees += item.sellingFees;
    cashRecovered += item.netProceeds;
    realizedProfit += item.netProfit;
    const effectiveDays = Math.max(1, item.daysToSell);
    totalDays += item.daysToSell;
    if (item.netProfit > 0) wins += 1;

    const c = catMap.get(item.category) ?? { count: 0, profit: 0, deployed: 0, days: 0 };
    c.count += 1;
    c.profit += item.netProfit;
    c.deployed += item.totalCost;
    c.days += effectiveDays;
    catMap.set(item.category, c);

    const p = platMap.get(item.sellPlatform) ?? { count: 0, profit: 0, revenue: 0, days: 0 };
    p.count += 1;
    p.profit += item.netProfit;
    p.revenue += item.salePrice;
    p.days += effectiveDays;
    platMap.set(item.sellPlatform, p);
  }

  const categoryStats: CategoryStat[] = Array.from(catMap.entries())
    .map(([category, v]) => ({
      category,
      count: v.count,
      totalProfit: v.profit,
      totalDeployed: v.deployed,
      totalDays: v.days,
      avgDays: v.days / v.count,
      roiPct: v.deployed > 0 ? (v.profit / v.deployed) * 100 : 0,
      profitPerDay: v.days > 0 ? v.profit / v.days : 0,
    }))
    .sort((a, b) => b.profitPerDay - a.profitPerDay);

  const platformStats: PlatformStat[] = Array.from(platMap.entries())
    .map(([platform, v]) => ({
      platform,
      count: v.count,
      totalProfit: v.profit,
      totalRevenue: v.revenue,
      avgDays: v.days / v.count,
    }))
    .sort((a, b) => b.totalProfit - a.totalProfit);

  const totalEffectiveDays = Math.max(
    1,
    sold.reduce((acc, s) => acc + Math.max(1, s.daysToSell), 0),
  );

  const sortedByDate = [...sold].sort((a, b) => a.soldDate.localeCompare(b.soldDate));
  let running = 0;
  const timeline = sortedByDate.map((item) => {
    running += item.netProfit;
    return {
      label: item.soldDate.slice(5),
      date: item.soldDate,
      profit: item.netProfit,
      cumulativeProfit: running,
      title: item.title,
    };
  });

  return {
    totalCount: sold.length,
    cashDeployed,
    grossRevenue,
    totalSellingFees,
    cashRecovered,
    realizedProfit,
    overallRoiPct: cashDeployed > 0 ? (realizedProfit / cashDeployed) * 100 : 0,
    avgDaysToSell: totalDays / sold.length,
    avgProfitPerFlip: realizedProfit / sold.length,
    winRatePct: (wins / sold.length) * 100,
    profitPerDayOverall: realizedProfit / totalEffectiveDays,
    categoryStats,
    bestCategory: categoryStats[0] ?? null,
    platformStats,
    timeline,
  };
}
