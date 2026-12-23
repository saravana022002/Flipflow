import type { Category, Condition, DealDraft, DealEvaluation, SellPlatform } from '../types';
import { formatINR, num, roundNicePrice } from './format';

export interface NegotiationMessage {
  id: string;
  label: string;
  tone: string;
  body: string;
}

export function generateNegotiationMessages(
  draft: DealDraft,
  evalResult: DealEvaluation,
  offerOverride?: number,
): NegotiationMessage[] {
  const title = draft.title.trim() || 'your item';
  const rawOffer = offerOverride && offerOverride > 0 ? offerOverride : evalResult.suggestedOfferPrice || evalResult.buyPrice;
  const offer = roundNicePrice(rawOffer) || Math.round(rawOffer);
  const asking = evalResult.askingPrice;
  const daysLive = Math.max(0, Math.round(num(draft.daysLive)));
  const channel =
    draft.sourcePlatform === 'Local Store' || draft.sourcePlatform === 'Offline'
      ? 'stop by'
      : 'pick up';

  const hasRepair = draft.condition === 'Needs Minor Repair' || evalResult.repairCost > 0;
  const isStaleListing = daysLive >= 10;

  const urgencyBit = isStaleListing
    ? `Noticed it's still available — if you're looking to clear it quickly`
    : `Ready to ${channel} today itself with instant UPI/cash`;

  const politeReason = hasRepair
    ? `factoring in a bit for servicing/cleanup and travel`
    : evalResult.pickupCost >= 300
      ? `since I'll arrange my own pickup/transport`
      : `based on similar listings selling locally`;

  const askRef = asking > offer ? ` (vs ${formatINR(asking)} listed)` : '';

  const msgA = `Hi! Is the ${title} still available? I'm genuinely interested and can ${channel} at your convenience with instant UPI/cash — zero back-and-forth. Would ${formatINR(offer)} work for you${askRef}?`;

  const msgB = `Hey! Really interested in your ${title}. ${urgencyBit}, I can do ${formatINR(offer)} ${politeReason}. Happy to inspect quickly and close the deal cleanly — let me know if that works or what's your best final price!`;

  return [
    {
      id: 'quick-close',
      label: 'Option 1 · Quick-Close Buyer',
      tone: 'Friendly · Instant UPI / Today Pickup',
      body: msgA,
    },
    {
      id: 'value-anchor',
      label: 'Option 2 · Value-Anchored',
      tone: isStaleListing
        ? `Polite · Leverages ${daysLive}d listing age`
        : hasRepair
          ? 'Polite · Mentions prep/service cost'
          : 'Polite · Market-anchored + counter invite',
      body: msgB,
    },
  ];
}

export interface GeneratedListing {
  platform: SellPlatform;
  suggestedPrice: number;
  title: string;
  bullets: string[];
  description: string;
  tags: string[];
  fullText: string;
}

const CATEGORY_SPECS: Record<Category, string[]> = {
  Electronics: [
    'Fully tested — all buttons, ports & display working cleanly',
    'Genuine product, zero hidden issues — open to live demo on pickup',
    'Great daily performance, reset & ready for next owner',
  ],
  Bikes: [
    'Smooth gears, responsive brakes & straight wheels — ready to ride',
    'Cleaned, tuned & checked for frame integrity',
    'Test ride welcome before purchase',
  ],
  Furniture: [
    'Sturdy build, zero wobble — clean & smoke-free use',
    'Well maintained with minimal signs of use',
    'Easy loading access for pickup',
  ],
  Sneakers: [
    '100% authentic pair — crisp shape, clean uppers & solid outsole',
    'Stored carefully in a smoke-free space',
    'Happy to share close-up stitching/size-tag photos',
  ],
  'Retail Clearance': [
    'Genuine retail item at well below MRP',
    'Unused / inspected cleanly before listing',
    'Grab it before stock goes — single unit available',
  ],
  Other: [
    'Checked thoroughly and priced fairly for a quick sale',
    'Clean condition — ready for immediate use',
    'Inspect in person before paying',
  ],
};

const CONDITION_BADGE: Record<Condition, string> = {
  Sealed: 'Brand New Sealed (BNIB)',
  Mint: 'Mint Condition (Like New)',
  Good: 'Good Working Condition',
  'Needs Minor Repair': 'Working — Priced for Minor Fix',
};

function buildTags(title: string, category: Category, condition: Condition, platform: SellPlatform): string[] {
  const stopWords = new Set(['the', 'and', 'for', 'with', 'in', 'new', 'used', 'sale', 'price', 'gb', 'tb', 'inch', 'size']);
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .slice(0, 6);

  const catTagMap: Record<Category, string[]> = {
    Electronics: ['electronics', 'techdeals', 'gadgetsale', 'secondhandtech'],
    Bikes: ['cycle', 'bicycle', 'commuterbike', 'cyclingindia'],
    Furniture: ['furniture', 'wfhsetup', 'homedeals', 'prelovedfurniture'],
    Sneakers: ['sneakers', 'sneakerhead', 'thriftkicks', 'streetwearindia'],
    'Retail Clearance': ['clearancedeal', 'belowmrp', 'unopened', 'stealdeal'],
    Other: ['localdeal', 'preloved', 'resale', 'quickbuy'],
  };

  const baseTags = [
    ...tokens,
    ...catTagMap[category],
    condition === 'Sealed' ? 'bnib' : 'verified',
    'fastpickup',
  ];

  const unique = Array.from(new Set(baseTags)).slice(0, 10);
  if (platform === 'Instagram') {
    return unique.map((t) => `#${t.replace(/\s+/g, '')}`);
  }
  return unique;
}

export function generateResaleListing(params: {
  title: string;
  category: Category;
  condition: Condition;
  targetResalePrice: number;
  platform: SellPlatform;
  notes?: string;
}): GeneratedListing {
  const cleanTitle = params.title.trim() || 'Quality Pre-Owned Item';
  const condLabel = CONDITION_BADGE[params.condition];
  const suggestedPrice = params.targetResalePrice > 0 ? roundNicePrice(params.targetResalePrice * 1.08) : 0;
  const priceStr = suggestedPrice > 0 ? formatINR(suggestedPrice) : 'Fair Price';

  const bullets = [...CATEGORY_SPECS[params.category]];
  if (params.condition === 'Sealed') {
    bullets[0] = 'Factory-sealed & unopened — 100% genuine retail unit';
  } else if (params.condition === 'Mint') {
    bullets[0] = 'Barely used, zero major scuffs — looks nearly brand new';
  } else if (params.condition === 'Needs Minor Repair') {
    bullets[0] = 'Transparently priced to factor in minor touch-up/repair';
  }

  if (params.notes?.trim()) {
    bullets.push(params.notes.trim().slice(0, 120));
  }

  const tags = buildTags(cleanTitle, params.category, params.condition, params.platform);

  let title = '';
  let description = '';

  if (params.platform === 'OLX') {
    const suffix = params.condition === 'Sealed' ? ' — Brand New Sealed' : params.condition === 'Mint' ? ' — Mint' : '';
    title = `${cleanTitle}${suffix} | Ready for Pickup`.slice(0, 70);
    description = [
      `${cleanTitle} (${condLabel}) — priced fairly for a quick, hassle-free sale.`,
      '',
      'Highlights:',
      ...bullets.map((b) => `• ${b}`),
      '',
      `Price: ${priceStr} (slightly negotiable for serious same-day buyers).`,
      'Inspection & Pickup: Local face-to-face pickup preferred. UPI/Cash accepted after you inspect and are 100% happy.',
      'Message to book a quick slot — first come, first served!',
    ].join('\n');
  } else if (params.platform === 'FB Marketplace') {
    title = `${cleanTitle} — ${condLabel}`;
    description = [
      `Selling a ${cleanTitle} in ${params.condition.toLowerCase()} condition. Priced at ${priceStr} to move fast!`,
      '',
      ...bullets.map((b) => `✅ ${b}`),
      '',
      '📍 Local pickup available (can arrange Uber/Porter at buyer cost).',
      '💬 DM if available = yes! Serious buyers welcome to check everything in person before paying.',
    ].join('\n');
  } else if (params.platform === 'Instagram') {
    title = `STEAL ALERT: ${cleanTitle} — ${priceStr}`;
    description = [
      `🚨 ${cleanTitle.toUpperCase()} — ${condLabel}`,
      `💰 Price: ${priceStr} (shipping extra / local pickup free)`,
      '',
      ...bullets.map((b) => `✦ ${b}`),
      '',
      'Single piece only — DM "MINE" or message to claim before it\'s gone.',
      'UPI accepted · Dispatched within 24 hrs with tracking.',
    ].join('\n');
  } else {
    title = `${cleanTitle} (${condLabel})`;
    description = [
      `${cleanTitle} — ${condLabel}`,
      `Asking: ${priceStr}`,
      '',
      ...bullets.map((b) => `- ${b}`),
      '',
      'Available for immediate inspection and local pickup.',
    ].join('\n');
  }

  const tagsLine = params.platform === 'Instagram' ? tags.join(' ') : `Tags: ${tags.join(', ')}`;
  const fullText = `${title}\n\n${description}\n\n${tagsLine}`;

  return {
    platform: params.platform,
    suggestedPrice,
    title,
    bullets,
    description,
    tags,
    fullText,
  };
}
