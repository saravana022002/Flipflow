import {
  ArrowUpRight,
  Calculator,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Radar,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, WatchlistItem } from '../types';
import { CATEGORIES } from '../types';
import { calcWatchlistMaxBuy } from '../lib/calculations';
import { formatINR, formatPct, makeId, num, todayISO } from '../lib/format';
import { Modal } from './Modal';

interface WatchlistTabProps {
  items: WatchlistItem[];
  cityHint: string;
  onCityHintChange: (city: string) => void;
  onAdd: (item: WatchlistItem) => void;
  onUpdate: (item: WatchlistItem) => void;
  onDelete: (id: string) => void;
  onSendToEvaluator: (item: WatchlistItem) => void;
}

interface WatchFormState {
  model: string;
  category: Category;
  fastSellPrice: string;
  targetProfit: string;
  estimatedFees: string;
  safetyBufferPct: string;
  keywords: string;
  notes: string;
}

const EMPTY_FORM: WatchFormState = {
  model: '',
  category: 'Electronics',
  fastSellPrice: '',
  targetProfit: '2000',
  estimatedFees: '500',
  safetyBufferPct: '5',
  keywords: '',
  notes: '',
};

function buildOlxUrl(query: string, city: string): string {
  const cleanQuery = query.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cleanCity = city.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (cleanCity) {
    return `https://www.olx.in/${cleanCity}/q-${cleanQuery}`;
  }
  return `https://www.olx.in/items/q-${cleanQuery}`;
}

function buildFbUrl(query: string, city: string): string {
  const fullQuery = city.trim() ? `${query.trim()} ${city.trim()}` : query.trim();
  return `https://www.facebook.com/marketplace/search/?query=${encodeURIComponent(fullQuery)}`;
}

export function WatchlistTab({
  items,
  cityHint,
  onCityHintChange,
  onAdd,
  onUpdate,
  onDelete,
  onSendToEvaluator,
}: WatchlistTabProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<Category | 'All'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WatchlistItem | null>(null);
  const [form, setForm] = useState<WatchFormState>(EMPTY_FORM);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.model.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [items, search, catFilter]);

  const previewMaxBuy = useMemo(
    () =>
      calcWatchlistMaxBuy({
        fastSellPrice: num(form.fastSellPrice),
        targetProfit: num(form.targetProfit),
        estimatedFees: num(form.estimatedFees),
        safetyBufferPct: num(form.safetyBufferPct),
      }),
    [form.fastSellPrice, form.targetProfit, form.estimatedFees, form.safetyBufferPct],
  );

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEdit = (item: WatchlistItem) => {
    setEditing(item);
    setForm({
      model: item.model,
      category: item.category,
      fastSellPrice: String(item.fastSellPrice),
      targetProfit: String(item.targetProfit),
      estimatedFees: String(item.estimatedFees),
      safetyBufferPct: String(item.safetyBufferPct),
      keywords: item.keywords,
      notes: item.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.model.trim() || num(form.fastSellPrice) <= 0) return;

    const payload: WatchlistItem = {
      id: editing?.id ?? makeId('w'),
      model: form.model.trim(),
      category: form.category,
      fastSellPrice: Math.max(0, num(form.fastSellPrice)),
      targetProfit: Math.max(0, num(form.targetProfit)),
      estimatedFees: Math.max(0, num(form.estimatedFees)),
      safetyBufferPct: Math.max(0, Math.min(35, num(form.safetyBufferPct))),
      keywords: form.keywords.trim() || form.model.trim(),
      notes: form.notes.trim(),
      createdAt: editing?.createdAt ?? todayISO(),
      isSample: editing ? editing.isSample : false,
    };

    if (editing) {
      onUpdate(payload);
    } else {
      onAdd(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
            <Radar className="h-5 w-5 text-[var(--sky)]" />
            Velocity Watchlist
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Save high-demand models with pre-calculated Max Buy prices and 1-tap OLX / FB search radar.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-primary px-3.5 py-2 text-xs self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Add Target Model
        </button>
      </div>

      {/* Filters + Optional City Slug */}
      <div className="card p-3 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter watchlist models or keywords..."
            className="input-field w-full pl-8 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as Category | 'All')}
          className="input-field px-3 py-2 text-xs"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="relative md:w-48">
          <MapPin className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={cityHint}
            onChange={(e) => onCityHintChange(e.target.value)}
            placeholder="City (opt., e.g. bengaluru)"
            className="input-field w-full pl-8 pr-3 py-2 text-xs"
            title="Optional city filter appended to OLX and Facebook Marketplace links"
          />
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <Radar className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">No watchlist targets found</div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Add high-velocity models you actively hunt so you never overpay in the field.
            </p>
          </div>
          <button type="button" onClick={openNew} className="btn btn-primary px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add First Model
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const calc = calcWatchlistMaxBuy(item);
            const olxUrl = buildOlxUrl(item.keywords || item.model, cityHint);
            const fbUrl = buildFbUrl(item.keywords || item.model, cityHint);

            return (
              <div key={item.id} className="card p-4 flex flex-col gap-3.5 hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)]">
                        {item.category}
                      </span>
                      {item.isSample && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--sky-bg)] text-[var(--sky)] border border-[var(--sky-border)]">
                          Sample
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[var(--text)] mt-1.5 leading-snug">
                      {item.model}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.model}`}
                      className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete ${item.model}`}
                      className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--rose-bright)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Max Buy Hero */}
                <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--emerald-bright)]">
                        Max Buy Price
                      </div>
                      <div className="font-mono-num text-2xl font-bold text-[var(--text)]">
                        {formatINR(calc.maxBuyPrice)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Fast-Sell Resale
                      </div>
                      <div className="font-mono-num text-sm font-bold text-[var(--text-secondary)]">
                        {formatINR(item.fastSellPrice)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono-num text-[11px] text-[var(--text-muted)]">
                    <span>Profit: +{formatINR(item.targetProfit)}</span>
                    <span>Fees: {formatINR(item.estimatedFees)}</span>
                    <span>Buffer: {item.safetyBufferPct}% ({formatINR(calc.bufferAmount)})</span>
                  </div>
                  <div className="mt-1 font-mono-num text-[11px] text-[var(--emerald-bright)]">
                    Implied ROI @ Max Buy: {formatPct(calc.impliedRoiPct)}
                  </div>
                </div>

                {item.notes && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.notes}</p>
                )}

                {/* Action buttons */}
                <div className="mt-auto space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={olxUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary py-1.5 px-2.5 text-xs no-underline"
                    >
                      <span>Search OLX</span>
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                    <a
                      href={fbUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary py-1.5 px-2.5 text-xs no-underline"
                    >
                      <span>FB Market</span>
                      <ArrowUpRight className="h-3 w-3 opacity-70" />
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSendToEvaluator(item)}
                    className="btn btn-primary w-full py-2 text-xs"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>Found One? Evaluate Deal</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Watchlist Model' : 'Add Watchlist Target'}
        subtitle="Set your fast-sell benchmark — FlipFlow calculates your strict Max Buy ceiling."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Product / Model Name *
            </label>
            <input
              required
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="e.g., MacBook Air M1 8/256"
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                className="input-field w-full px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Search Keywords
              </label>
              <input
                type="text"
                value={form.keywords}
                onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                placeholder="Defaults to model name"
                className="input-field w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--emerald-bright)] mb-1">
                Fast-Sell Resale (₹) *
              </label>
              <input
                required
                min="1"
                type="number"
                inputMode="numeric"
                value={form.fastSellPrice}
                onChange={(e) => setForm({ ...form, fastSellPrice: e.target.value })}
                placeholder="32000"
                className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Target Profit (₹)
              </label>
              <input
                min="0"
                type="number"
                inputMode="numeric"
                value={form.targetProfit}
                onChange={(e) => setForm({ ...form, targetProfit: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Est. Fees &amp; Pickup (₹)
              </label>
              <input
                min="0"
                type="number"
                inputMode="numeric"
                value={form.estimatedFees}
                onChange={(e) => setForm({ ...form, estimatedFees: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Safety Buffer (%)
              </label>
              <input
                min="0"
                max="35"
                step="1"
                type="number"
                inputMode="decimal"
                value={form.safetyBufferPct}
                onChange={(e) => setForm({ ...form, safetyBufferPct: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[var(--emerald-bg)] border border-[var(--emerald-border)] px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--emerald-bright)]">
                Auto-Calculated Max Buy Price
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                Implied ROI: {formatPct(previewMaxBuy.impliedRoiPct)}
              </div>
            </div>
            <div className="font-mono-num text-xl font-bold text-[var(--text)]">
              {formatINR(previewMaxBuy.maxBuyPrice)}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Buyer / Inspection Checklist Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="e.g., Check battery health, box, warranty..."
              className="input-field w-full px-3 py-2 text-xs resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary px-4 py-2 text-xs">
              {editing ? 'Save Changes' : 'Add to Watchlist'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
