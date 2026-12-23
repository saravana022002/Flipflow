import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  Flame,
  Gauge,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  Category,
  Condition,
  DealDraft,
  SavedEvaluation,
  SellPlatform,
  SourcePlatform,
} from '../types';
import {
  CATEGORIES,
  CONDITIONS,
  SELL_PLATFORMS,
  SOURCE_PLATFORMS,
} from '../types';
import { evaluateDeal } from '../lib/calculations';
import { formatINR, formatPct, num, roundNicePrice } from '../lib/format';
import { generateNegotiationMessages, generateResaleListing } from '../lib/generators';
import { EMPTY_DEAL_DRAFT } from '../lib/sampleData';
import { CopyButton } from './CopyButton';

interface DealEvaluatorTabProps {
  draft: DealDraft;
  onDraftChange: (draft: DealDraft) => void;
  savedEvaluations: SavedEvaluation[];
  onSaveEvaluation: (draft: DealDraft) => void;
  onDeleteEvaluation: (id: string) => void;
  onMoveToInventory: (draft: DealDraft) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

const TEST_PRESETS: { label: string; tone: string; draft: DealDraft }[] = [
  {
    label: 'Strong Buy',
    tone: 'text-[var(--emerald-bright)] border-[var(--emerald-border)] bg-[var(--emerald-bg)]',
    draft: {
      title: 'Sony WH-1000XM4 Headphones',
      category: 'Electronics',
      sourcePlatform: 'OLX',
      askingPrice: '13500',
      targetBuyPrice: '10500',
      resalePrice: '15500',
      lowestComp: '14800',
      avgSoldComp: '15200',
      repairCost: '300',
      pickupCost: '200',
      packagingCost: '150',
      platformFeePct: '2',
      condition: 'Mint',
      daysLive: '6',
      notes: 'Original case, cable & invoice. Check earcup cushions and ANC mic.',
    },
  },
  {
    label: 'Negotiate',
    tone: 'text-[var(--amber-bright)] border-[var(--amber-border)] bg-[var(--amber-bg)]',
    draft: {
      title: 'Sony PS5 Disc Edition (1 Controller)',
      category: 'Electronics',
      sourcePlatform: 'FB Marketplace',
      askingPrice: '33500',
      targetBuyPrice: '',
      resalePrice: '38000',
      lowestComp: '37000',
      avgSoldComp: '38500',
      repairCost: '0',
      pickupCost: '400',
      packagingCost: '250',
      platformFeePct: '2',
      condition: 'Good',
      daysLive: '14',
      notes: 'Check HDMI port, disc drive & DualSense stick drift.',
    },
  },
  {
    label: 'Stale Risk',
    tone: 'text-[var(--rose-bright)] border-[var(--rose-border)] bg-[var(--rose-bg)]',
    draft: {
      title: 'Fabric 3-Seater Sofa (Brown)',
      category: 'Furniture',
      sourcePlatform: 'OLX',
      askingPrice: '10500',
      targetBuyPrice: '9800',
      resalePrice: '12000',
      lowestComp: '11000',
      avgSoldComp: '11500',
      repairCost: '600',
      pickupCost: '1400',
      packagingCost: '0',
      platformFeePct: '0',
      condition: 'Good',
      daysLive: '38',
      notes: 'Heavy pickup requires tempo/Porter; slow turnover.',
    },
  },
];

export function DealEvaluatorTab({
  draft,
  onDraftChange,
  savedEvaluations,
  onSaveEvaluation,
  onDeleteEvaluation,
  onMoveToInventory,
  onNotify,
}: DealEvaluatorTabProps) {
  const [listingPlatform, setListingPlatform] = useState<SellPlatform>('OLX');
  const [offerAnchor, setOfferAnchor] = useState<'target' | 'max25'>('target');
  const [editedMsgs, setEditedMsgs] = useState<Record<string, string>>({});

  const result = useMemo(() => evaluateDeal(draft), [draft]);

  const activeOfferAmount =
    offerAnchor === 'max25' &&
    result.maxBuyFor25Roi > 0 &&
    result.maxBuyFor25Roi < result.buyPrice
      ? result.maxBuyFor25Roi
      : result.suggestedOfferPrice;

  const baseMessages = useMemo(
    () => generateNegotiationMessages(draft, result, activeOfferAmount),
    [draft, result, activeOfferAmount],
  );

  // Reset manual message tweaks when inputs change meaningfully
  useEffect(() => {
    setEditedMsgs({});
  }, [
    draft.title,
    draft.targetBuyPrice,
    draft.askingPrice,
    draft.daysLive,
    draft.condition,
    draft.sourcePlatform,
    offerAnchor,
    result.maxBuyFor25Roi,
  ]);

  const listing = useMemo(
    () =>
      generateResaleListing({
        title: draft.title,
        category: draft.category,
        condition: draft.condition,
        targetResalePrice: result.resalePrice,
        platform: listingPlatform,
        notes: draft.notes,
      }),
    [draft.title, draft.category, draft.condition, draft.notes, result.resalePrice, listingPlatform],
  );

  const updateField = <K extends keyof DealDraft>(key: K, value: DealDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };

  const verdictStyle =
    result.verdict === 'STRONG BUY'
      ? {
          wrap: 'border-[var(--emerald-border)] bg-[var(--emerald-bg)]',
          badge: 'bg-[var(--emerald)] text-[#04130d]',
          text: 'text-[var(--emerald-bright)]',
          icon: CheckCircle2,
        }
      : result.verdict === 'NEGOTIATE DOWN'
        ? {
            wrap: 'border-[var(--amber-border)] bg-[var(--amber-bg)]',
            badge: 'bg-[var(--amber)] text-[#1a1002]',
            text: 'text-[var(--amber-bright)]',
            icon: Flame,
          }
        : {
            wrap: 'border-[var(--rose-border)] bg-[var(--rose-bg)]',
            badge: 'bg-[var(--rose)] text-white',
            text: 'text-[var(--rose-bright)]',
            icon: ShieldAlert,
          };

  const VerdictIcon = verdictStyle.icon;

  const velocityColor =
    result.velocityScore >= 70
      ? 'var(--emerald-bright)'
      : result.velocityScore >= 45
        ? 'var(--amber-bright)'
        : 'var(--rose-bright)';

  return (
    <div className="space-y-5">
      {/* Top compact intro + quick presets */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
            <Calculator className="h-5 w-5 text-[var(--emerald-bright)]" />
            Deal Evaluator
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Live arbitrage math, comp spread velocity score, negotiation outreach &amp; resale copy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Try preset:</span>
          {TEST_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onDraftChange({ ...preset.draft });
                onNotify(`Loaded "${preset.label}" example`, 'info');
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-opacity hover:opacity-85 cursor-pointer ${preset.tone}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] gap-5 items-start">
        {/* LEFT COLUMN: Input Form + Saved Drafts */}
        <div className="space-y-4 min-w-0">
          <div className="card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Listing Details
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSaveEvaluation(draft)}
                  disabled={!draft.title.trim() && !result.hasInput}
                  className="btn btn-secondary px-2.5 py-1 text-[11px]"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[var(--sky)]" />
                  Save Deal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDraftChange({ ...EMPTY_DEAL_DRAFT });
                    onNotify('Evaluator cleared', 'info');
                  }}
                  className="btn btn-ghost px-2 py-1 text-[11px]"
                  title="Clear all fields"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Item Title / Model
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g., iPhone 13 128GB, Nike Dunk Low, BTwin Triban RC100"
                className="input-field w-full px-3 py-2.5 text-sm"
              />
            </div>

            {/* Category / Source / Condition */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Category
                </label>
                <select
                  value={draft.category}
                  onChange={(e) => updateField('category', e.target.value as Category)}
                  className="input-field w-full px-2.5 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Source Platform
                </label>
                <select
                  value={draft.sourcePlatform}
                  onChange={(e) => updateField('sourcePlatform', e.target.value as SourcePlatform)}
                  className="input-field w-full px-2.5 py-2 text-sm"
                >
                  {SOURCE_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Condition
                </label>
                <select
                  value={draft.condition}
                  onChange={(e) => updateField('condition', e.target.value as Condition)}
                  className="input-field w-full px-2.5 py-2 text-sm"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pricing core */}
            <div className="pt-2 border-t border-[var(--border)] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Asking Price (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={draft.askingPrice}
                      onChange={(e) => updateField('askingPrice', e.target.value)}
                      placeholder="13500"
                      className="input-field font-mono-num w-full pl-7 pr-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Target Buy Price (₹)
                    <span className="ml-1 font-normal text-[var(--text-muted)]">after haggle</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={draft.targetBuyPrice}
                      onChange={(e) => updateField('targetBuyPrice', e.target.value)}
                      placeholder={result.askingPrice ? String(result.askingPrice) : 'Optional'}
                      className="input-field font-mono-num w-full pl-7 pr-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {result.askingPrice > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateField('targetBuyPrice', String(result.askingPrice))}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                        >
                          = Asking
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'targetBuyPrice',
                              String(roundNicePrice(result.askingPrice * 0.85)),
                            )
                          }
                          className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text)] cursor-pointer"
                        >
                          −15% ({formatINR(roundNicePrice(result.askingPrice * 0.85))})
                        </button>
                      </>
                    )}
                    {result.maxBuyFor25Roi > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateField('targetBuyPrice', String(result.maxBuyFor25Roi))
                        }
                        className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--amber-bg)] border border-[var(--amber-border)] text-[var(--amber-bright)] hover:opacity-90 cursor-pointer"
                      >
                        Max 25% ROI ({formatINR(result.maxBuyFor25Roi)})
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Resale + Comps */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--emerald-bright)] mb-1.5">
                    Est. Market Resale (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={draft.resalePrice}
                      onChange={(e) => updateField('resalePrice', e.target.value)}
                      placeholder="15500"
                      className="input-field font-mono-num w-full pl-7 pr-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Lowest Current Comp
                    <span className="ml-1 font-normal text-[var(--text-muted)]">opt.</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={draft.lowestComp}
                      onChange={(e) => updateField('lowestComp', e.target.value)}
                      placeholder="14800"
                      className="input-field font-mono-num w-full pl-7 pr-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Avg Sold Comp
                    <span className="ml-1 font-normal text-[var(--text-muted)]">opt.</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={draft.avgSoldComp}
                      onChange={(e) => updateField('avgSoldComp', e.target.value)}
                      placeholder="15200"
                      className="input-field font-mono-num w-full pl-7 pr-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Extra Costs */}
            <div className="pt-2 border-t border-[var(--border)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Extra Costs &amp; Fees
                </span>
                <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                  Total extra: {formatINR(result.fixedExtraCosts + result.platformFee)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Repair / Clean (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={draft.repairCost}
                    onChange={(e) => updateField('repairCost', e.target.value)}
                    className="input-field font-mono-num w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Pickup / Fuel (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={draft.pickupCost}
                    onChange={(e) => updateField('pickupCost', e.target.value)}
                    className="input-field font-mono-num w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Pack / Ship (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={draft.packagingCost}
                    onChange={(e) => updateField('packagingCost', e.target.value)}
                    className="input-field font-mono-num w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Platform / Ad (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    inputMode="decimal"
                    value={draft.platformFeePct}
                    onChange={(e) => updateField('platformFeePct', e.target.value)}
                    className="input-field font-mono-num w-full px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Days Live & Seller Desperation */}
            <div className="pt-2 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 items-start">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Days Listing Live
                </label>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={draft.daysLive}
                  onChange={(e) => updateField('daysLive', e.target.value)}
                  className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Seller Desperation Signal
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      num(draft.daysLive) >= 11
                        ? 'text-[var(--amber-bright)]'
                        : num(draft.daysLive) <= 3
                          ? 'text-[var(--emerald-bright)]'
                          : 'text-[var(--sky)]'
                    }`}
                  >
                    {result.desperationLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                  {result.desperationHint}
                </p>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Inspection / Listing Notes
                <span className="ml-1 font-normal text-[var(--text-muted)]">
                  included in inventory &amp; resale copy
                </span>
              </label>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="e.g., Check battery health, invoice date, box accessories..."
                className="input-field w-full px-3 py-2 text-xs resize-y"
              />
            </div>
          </div>

          {/* Saved evaluations comparison strip */}
          {savedEvaluations.length > 0 && (
            <div className="card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                  <BookmarkCheck className="h-3.5 w-3.5 text-[var(--sky)]" />
                  Saved Deals to Compare ({savedEvaluations.length})
                </h3>
              </div>
              <div className="space-y-2">
                {savedEvaluations.map((saved) => {
                  const ev = evaluateDeal(saved);
                  const badgeTone =
                    ev.verdict === 'STRONG BUY'
                      ? 'text-[var(--emerald-bright)] bg-[var(--emerald-bg)] border-[var(--emerald-border)]'
                      : ev.verdict === 'NEGOTIATE DOWN'
                        ? 'text-[var(--amber-bright)] bg-[var(--amber-bg)] border-[var(--amber-border)]'
                        : 'text-[var(--rose-bright)] bg-[var(--rose-bg)] border-[var(--rose-border)]';
                  return (
                    <div
                      key={saved.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[var(--text)] truncate">
                            {saved.title || 'Untitled Listing'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${badgeTone}`}
                          >
                            {ev.verdict === 'PASS — STALE RISK' ? 'PASS' : ev.verdict}
                          </span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
                          Buy {formatINR(ev.buyPrice)} → Profit {formatINR(ev.netProfit, true)} ·{' '}
                          {formatPct(ev.roiPct)} ROI · Vel {ev.velocityScore}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const { id: _id, savedAt: _s, ...rest } = saved;
                            void _id;
                            void _s;
                            onDraftChange(rest);
                            onNotify(`Loaded "${saved.title}"`, 'info');
                          }}
                          className="btn btn-secondary px-2 py-1 text-[11px]"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvaluation(saved.id)}
                          aria-label="Remove saved evaluation"
                          className="btn btn-ghost p-1 text-[var(--text-muted)] hover:text-[var(--rose-bright)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Results + Velocity + Generators */}
        <div className="space-y-4 min-w-0">
          {/* Verdict Banner */}
          <div className={`rounded-2xl border p-4 sm:p-5 ${verdictStyle.wrap}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 flex-1 min-w-[200px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-extrabold tracking-wide ${verdictStyle.badge}`}
                  >
                    <VerdictIcon className="h-3.5 w-3.5" />
                    {result.verdict}
                  </span>
                  <span className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                    Evaluating @ {formatINR(result.buyPrice)}
                    {result.usingTargetBuy ? ' target' : ' asking'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text)] leading-relaxed">{result.verdictReason}</p>
              </div>
            </div>

            {/* Max offer bar + Move to Inventory */}
            <div className="mt-3.5 pt-3.5 border-t border-[var(--border-strong)]/60 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs">
                <span className="text-[var(--text-secondary)]">Max Offer (25% ROI): </span>
                <span className="font-mono-num font-bold text-[var(--text)]">
                  {formatINR(result.maxBuyFor25Roi)}
                </span>
                {result.maxBuyFor1000Profit > 0 &&
                  result.maxBuyFor1000Profit < result.maxBuyFor25Roi && (
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      (For ₹1,000+ profit floor: {formatINR(result.maxBuyFor1000Profit)})
                    </span>
                  )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result.maxBuyFor25Roi > 0 && result.buyPrice > result.maxBuyFor25Roi && (
                  <button
                    type="button"
                    onClick={() => updateField('targetBuyPrice', String(result.maxBuyFor25Roi))}
                    className="btn btn-secondary px-3 py-1.5 text-xs"
                  >
                    Apply {formatINR(result.maxBuyFor25Roi)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onMoveToInventory(draft)}
                  disabled={!draft.title.trim() || result.buyPrice <= 0}
                  className="btn btn-primary px-3.5 py-1.5 text-xs"
                >
                  <span>Add to Inventory</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 4 High-Contrast Live KPIs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Total Landed Cost
              </div>
              <div className="font-mono-num text-xl sm:text-2xl font-bold text-[var(--text)] mt-1">
                {formatINR(result.totalLandedCost)}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                {formatINR(result.buyPrice)} + {formatINR(result.fixedExtraCosts)} prep +{' '}
                {formatINR(result.platformFee)} fee
              </div>
            </div>

            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Net Profit / Margin
              </div>
              <div
                className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 ${
                  result.netProfit >= 1000
                    ? 'text-[var(--emerald-bright)]'
                    : result.netProfit > 0
                      ? 'text-[var(--amber-bright)]'
                      : 'text-[var(--rose-bright)]'
                }`}
              >
                {formatINR(result.netProfit, true)}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-1">
                Margin: <span className="text-[var(--text-secondary)]">{formatPct(result.netMarginPct)}</span>
                {' · '}List ~{formatINR(result.suggestedListPrice)}
              </div>
            </div>

            <div className="card p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  ROI %
                </span>
                <TrendingUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </div>
              <div
                className={`font-mono-num text-xl sm:text-2xl font-bold mt-1 ${
                  result.roiPct >= 25
                    ? 'text-[var(--emerald-bright)]'
                    : result.roiPct >= 10
                      ? 'text-[var(--amber-bright)]'
                      : 'text-[var(--rose-bright)]'
                }`}
              >
                {formatPct(result.roiPct)}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-1">
                {result.usingTargetBuy && result.askingPrice !== result.buyPrice
                  ? `At asking: ${formatPct(result.askingRoiPct)} (${formatINR(result.askingProfit, true)})`
                  : 'Target gate: ≥ 25.0%'}
              </div>
            </div>

            <div className="card p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Velocity Score
                </span>
                <Gauge className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </div>
              <div className="flex items-baseline gap-1 mt-1">
                <span
                  className="font-mono-num text-xl sm:text-2xl font-bold"
                  style={{ color: velocityColor }}
                >
                  {result.velocityScore}
                </span>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">/ 100</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-hover)] mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${result.velocityScore}%`,
                    backgroundColor: velocityColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Velocity Breakdown */}
          <div className="card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Velocity Breakdown
              </h3>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                Spread vs {result.spreadSource}:{' '}
                <span
                  className={
                    result.spreadBelowCompPct >= 20
                      ? 'text-[var(--emerald-bright)] font-semibold'
                      : result.spreadBelowCompPct >= 10
                        ? 'text-[var(--amber-bright)] font-semibold'
                        : 'text-[var(--rose-bright)] font-semibold'
                  }
                >
                  {result.spreadBelowCompPct >= 0 ? '−' : '+'}
                  {Math.abs(result.spreadBelowCompPct).toFixed(1)}%
                </span>
              </span>
            </div>

            <div className="space-y-2.5">
              {result.velocityBreakdown.map((item) => {
                const pct = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0;
                const barColor =
                  pct >= 70
                    ? 'var(--emerald)'
                    : pct >= 45
                      ? 'var(--amber)'
                      : 'var(--rose)';
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-[var(--text)]">{item.label}</span>
                      <span className="font-mono-num text-[var(--text-secondary)]">
                        {item.score}/{item.max}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* One-Click Negotiation Message Generator */}
          <div className="card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-[var(--emerald-bright)]" />
                Negotiation Message Generator
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border)] p-0.5">
                <button
                  type="button"
                  onClick={() => setOfferAnchor('target')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                    offerAnchor === 'target'
                      ? 'bg-[var(--bg-hover)] text-[var(--text)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Offer {formatINR(roundNicePrice(result.suggestedOfferPrice) || result.suggestedOfferPrice)}
                </button>
                {result.maxBuyFor25Roi > 0 &&
                  result.maxBuyFor25Roi < result.buyPrice &&
                  roundNicePrice(result.maxBuyFor25Roi) !==
                    roundNicePrice(result.suggestedOfferPrice) && (
                  <button
                    type="button"
                    onClick={() => setOfferAnchor('max25')}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                      offerAnchor === 'max25'
                        ? 'bg-[var(--amber-bg)] text-[var(--amber-bright)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Max 25% ({formatINR(roundNicePrice(result.maxBuyFor25Roi) || result.maxBuyFor25Roi)})
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {baseMessages.map((msg) => {
                const value = editedMsgs[msg.id] ?? msg.body;
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <div className="text-xs font-semibold text-[var(--text)]">{msg.label}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{msg.tone}</div>
                      </div>
                      <CopyButton
                        text={value}
                        label="Copy Message"
                        onCopy={() => onNotify(`Copied ${msg.label}`, 'success')}
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={value}
                      onChange={(e) =>
                        setEditedMsgs((prev) => ({ ...prev, [msg.id]: e.target.value }))
                      }
                      className="w-full bg-transparent text-xs text-[var(--text-secondary)] leading-relaxed focus:outline-none focus:text-[var(--text)] resize-y"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* One-Click Resale Listing Generator */}
          <div className="card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--sky)]" />
                Resale Listing Generator
              </h3>
              <div className="flex flex-wrap gap-1">
                {SELL_PLATFORMS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setListingPlatform(p)}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                      listingPlatform === p
                        ? 'border-[var(--sky-border)] bg-[var(--sky-bg)] text-[var(--sky)]'
                        : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-3.5 space-y-3">
              {/* Title */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                    SEO Title · List Price {formatINR(listing.suggestedPrice)} (+8% haggle room)
                  </div>
                  <div className="text-sm font-bold text-[var(--text)] mt-0.5 break-words">
                    {listing.title}
                  </div>
                </div>
                <CopyButton
                  text={listing.title}
                  label="Title"
                  onCopy={() => onNotify('Copied listing title', 'success')}
                />
              </div>

              {/* Body */}
              <div className="pt-2 border-t border-[var(--border)]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                    Description &amp; Highlights
                  </span>
                  <CopyButton
                    text={listing.description}
                    label="Description"
                    onCopy={() => onNotify('Copied listing description', 'success')}
                  />
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[var(--text-secondary)] leading-relaxed">
                  {listing.description}
                </pre>
              </div>

              {/* Tags */}
              <div className="pt-2 border-t border-[var(--border)]">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
                    <Tag className="h-3 w-3" />
                    Suggested Tags
                  </span>
                  <CopyButton
                    text={
                      listingPlatform === 'Instagram'
                        ? listing.tags.join(' ')
                        : listing.tags.join(', ')
                    }
                    label="Tags"
                    onCopy={() => onNotify('Copied tags', 'success')}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {listing.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-hover)] text-[var(--text-secondary)] border border-[var(--border)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border)]">
                <CopyButton
                  text={listing.fullText}
                  label={`Copy Full ${listingPlatform} Listing`}
                  size="md"
                  className="w-full"
                  onCopy={() => onNotify(`Copied full ${listingPlatform} listing`, 'success')}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
