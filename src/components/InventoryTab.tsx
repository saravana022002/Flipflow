import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Flame,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  Category,
  Condition,
  InventoryItem,
  InventoryStatus,
  SellPlatform,
  SoldItem,
  SourcePlatform,
  StaleLevel,
} from '../types';
import {
  CATEGORIES,
  CONDITIONS,
  INVENTORY_STATUSES,
  SELL_PLATFORMS,
  SOURCE_PLATFORMS,
} from '../types';
import { getStaleInfo } from '../lib/calculations';
import {
  daysBetween,
  formatINR,
  formatPct,
  formatShortDate,
  makeId,
  num,
  todayISO,
} from '../lib/format';
import { generateResaleListing } from '../lib/generators';
import { CopyButton } from './CopyButton';
import { Modal } from './Modal';

interface InventoryTabProps {
  items: InventoryItem[];
  onAdd: (item: InventoryItem) => void;
  onUpdate: (item: InventoryItem) => void;
  onDelete: (id: string) => void;
  onMarkSold: (inventoryId: string, soldItem: SoldItem) => void;
  onNotify: (text: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

type FilterMode = 'All' | StaleLevel | InventoryStatus;

interface ItemFormState {
  title: string;
  category: Category;
  sourcePlatform: SourcePlatform;
  condition: Condition;
  purchaseDate: string;
  purchasePrice: string;
  repairCost: string;
  pickupCost: string;
  packagingCost: string;
  platformFeePct: string;
  targetResalePrice: string;
  listedPrice: string;
  status: InventoryStatus;
  notes: string;
}

const EMPTY_FORM = (): ItemFormState => ({
  title: '',
  category: 'Electronics',
  sourcePlatform: 'OLX',
  condition: 'Good',
  purchaseDate: todayISO(),
  purchasePrice: '',
  repairCost: '0',
  pickupCost: '0',
  packagingCost: '0',
  platformFeePct: '0',
  targetResalePrice: '',
  listedPrice: '',
  status: 'Prep',
  notes: '',
});

export function InventoryTab({
  items,
  onAdd,
  onUpdate,
  onDelete,
  onMarkSold,
  onNotify,
}: InventoryTabProps) {
  const [filter, setFilter] = useState<FilterMode>('All');
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<ItemFormState>(EMPTY_FORM);

  // Mark sold modal state
  const [sellingItem, setSellingItem] = useState<InventoryItem | null>(null);
  const [soldDate, setSoldDate] = useState(todayISO());
  const [salePrice, setSalePrice] = useState('');
  const [sellingFees, setSellingFees] = useState('0');
  const [sellPlatform, setSellPlatform] = useState<SellPlatform>('OLX');
  const [sellNotes, setSellNotes] = useState('');

  // Quick listing modal state
  const [listingItem, setListingItem] = useState<InventoryItem | null>(null);
  const [listingPlatform, setListingPlatform] = useState<SellPlatform>('OLX');

  const enriched = useMemo(
    () =>
      items
        .map((item) => ({ item, stale: getStaleInfo(item) }))
        .sort((a, b) => b.stale.daysHeld - a.stale.daysHeld),
    [items],
  );

  const stats = useMemo(() => {
    let capitalTied = 0;
    let expectedRevenue = 0;
    let freshCount = 0;
    let warningCount = 0;
    let criticalCount = 0;

    for (const { item, stale } of enriched) {
      capitalTied += item.totalCost;
      expectedRevenue += item.listedPrice > 0 ? item.listedPrice : item.targetResalePrice;
      if (stale.level === 'fresh') freshCount += 1;
      else if (stale.level === 'warning') warningCount += 1;
      else criticalCount += 1;
    }

    return {
      capitalTied,
      expectedRevenue,
      expectedProfit: expectedRevenue - capitalTied,
      freshCount,
      warningCount,
      criticalCount,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    if (filter === 'All') return enriched;
    if (filter === 'fresh' || filter === 'warning' || filter === 'critical') {
      return enriched.filter((e) => e.stale.level === filter);
    }
    return enriched.filter((e) => e.item.status === filter);
  }, [enriched, filter]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM());
    setEditOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      category: item.category,
      sourcePlatform: item.sourcePlatform,
      condition: item.condition,
      purchaseDate: item.purchaseDate,
      purchasePrice: String(item.purchasePrice),
      repairCost: String(item.repairCost),
      pickupCost: String(item.pickupCost),
      packagingCost: String(item.packagingCost),
      platformFeePct: String(item.platformFeePct),
      targetResalePrice: String(item.targetResalePrice),
      listedPrice: String(item.listedPrice),
      status: item.status,
      notes: item.notes,
    });
    setEditOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const purchasePrice = Math.max(0, num(form.purchasePrice));
    const repairCost = Math.max(0, num(form.repairCost));
    const pickupCost = Math.max(0, num(form.pickupCost));
    const packagingCost = Math.max(0, num(form.packagingCost));
    const totalCost = purchasePrice + repairCost + pickupCost + packagingCost;
    const targetResalePrice = Math.max(0, num(form.targetResalePrice));
    const listedPrice = Math.max(0, num(form.listedPrice)) || targetResalePrice;

    const payload: InventoryItem = {
      id: editing?.id ?? makeId('inv'),
      title: form.title.trim(),
      category: form.category,
      sourcePlatform: form.sourcePlatform,
      condition: form.condition,
      purchaseDate: form.purchaseDate || todayISO(),
      purchasePrice,
      repairCost,
      pickupCost,
      packagingCost,
      platformFeePct: Math.max(0, Math.min(45, num(form.platformFeePct))),
      totalCost,
      targetResalePrice,
      listedPrice,
      status: form.status,
      notes: form.notes.trim(),
      isSample: editing ? editing.isSample : false,
    };

    if (editing) onUpdate(payload);
    else onAdd(payload);
    setEditOpen(false);
  };

  const openMarkSold = (item: InventoryItem) => {
    setSellingItem(item);
    setSoldDate(todayISO());
    const defaultPrice = item.listedPrice > 0 ? item.listedPrice : item.targetResalePrice;
    setSalePrice(String(defaultPrice));
    const estFee = Math.round(defaultPrice * (item.platformFeePct / 100));
    setSellingFees(String(estFee));
    setSellPlatform('OLX');
    setSellNotes(item.notes);
  };

  const handleConfirmSold = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellingItem) return;
    const gross = Math.max(0, num(salePrice));
    const fees = Math.max(0, num(sellingFees));
    const netProceeds = gross - fees;
    const netProfit = netProceeds - sellingItem.totalCost;
    const daysToSell = daysBetween(sellingItem.purchaseDate, soldDate || todayISO());

    const soldRecord: SoldItem = {
      id: makeId('sold'),
      title: sellingItem.title,
      category: sellingItem.category,
      sourcePlatform: sellingItem.sourcePlatform,
      sellPlatform,
      condition: sellingItem.condition,
      purchaseDate: sellingItem.purchaseDate,
      soldDate: soldDate || todayISO(),
      totalCost: sellingItem.totalCost,
      salePrice: gross,
      sellingFees: fees,
      netProceeds,
      netProfit,
      daysToSell,
      notes: sellNotes.trim(),
      isSample: false,
    };

    onMarkSold(sellingItem.id, soldRecord);
    setSellingItem(null);
  };

  const applyQuickPrice = (item: InventoryItem, newPrice: number, reason: string) => {
    onUpdate({
      ...item,
      listedPrice: newPrice,
      status: item.status === 'Prep' ? 'Listed' : item.status,
    });
    onNotify(`${item.title}: price set to ${formatINR(newPrice)} (${reason})`, 'info');
  };

  const quickListing = useMemo(() => {
    if (!listingItem) return null;
    return generateResaleListing({
      title: listingItem.title,
      category: listingItem.category,
      condition: listingItem.condition,
      targetResalePrice: listingItem.listedPrice || listingItem.targetResalePrice,
      platform: listingPlatform,
      notes: listingItem.notes,
    });
  }, [listingItem, listingPlatform]);

  const sellPreview = sellingItem
    ? {
        days: daysBetween(sellingItem.purchaseDate, soldDate || todayISO()),
        netProceeds: Math.max(0, num(salePrice)) - Math.max(0, num(sellingFees)),
        profit:
          Math.max(0, num(salePrice)) - Math.max(0, num(sellingFees)) - sellingItem.totalCost,
      }
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
            <Package className="h-5 w-5 text-[var(--emerald-bright)]" />
            Active Inventory &amp; Stale-Stock Alerts
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            0–7d Fresh · 8–14d Price Drop (5–10%) · 15+d Liquidate at break-even to keep cash rotating.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn btn-primary px-3.5 py-2 text-xs self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Add Purchased Item
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Capital Tied Up
          </div>
          <div className="font-mono-num text-xl font-bold text-[var(--text)] mt-1">
            {formatINR(stats.capitalTied)}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {items.length} active unit{items.length === 1 ? '' : 's'}
          </div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Target Profit
          </div>
          <div
            className={`font-mono-num text-xl font-bold mt-1 ${
              stats.expectedProfit >= 0 ? 'text-[var(--emerald-bright)]' : 'text-[var(--rose-bright)]'
            }`}
          >
            {formatINR(stats.expectedProfit, true)}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
            Rev: {formatINR(stats.expectedRevenue)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFilter(filter === 'fresh' ? 'All' : 'fresh')}
          className={`card p-3.5 text-left transition-colors cursor-pointer ${
            filter === 'fresh' ? 'border-[var(--emerald-border)] bg-[var(--emerald-bg)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--emerald-bright)] flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Fresh (0–7d)
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text)] mt-1">
            {stats.freshCount}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === 'warning' ? 'All' : 'warning')}
          className={`card p-3.5 text-left transition-colors cursor-pointer ${
            filter === 'warning' ? 'border-[var(--amber-border)] bg-[var(--amber-bg)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--amber-bright)] flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            Drop (8–14d)
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text)] mt-1">
            {stats.warningCount}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === 'critical' ? 'All' : 'critical')}
          className={`card p-3.5 text-left transition-colors cursor-pointer col-span-2 lg:col-span-1 ${
            filter === 'critical' ? 'border-[var(--rose-border)] bg-[var(--rose-bg)]' : 'hover:border-[var(--border-strong)]'
          }`}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--rose-bright)] flex items-center gap-1">
            <Flame className="h-3.5 w-3.5" />
            Liquidate (15+d)
          </div>
          <div className="font-mono-num text-2xl font-bold text-[var(--text)] mt-1">
            {stats.criticalCount}
          </div>
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'All', label: `All (${items.length})` },
            { id: 'Prep', label: 'Prep' },
            { id: 'Listed', label: 'Listed' },
            { id: 'Reserved', label: 'Reserved' },
            { id: 'fresh', label: '0–7d Fresh' },
            { id: 'warning', label: '8–14d Price Drop' },
            { id: 'critical', label: '15+d Liquidate' },
          ] as { id: FilterMode; label: string }[]
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilter(pill.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              filter === pill.id
                ? 'border-[var(--emerald-border)] bg-[var(--emerald-bg)] text-[var(--emerald-bright)]'
                : 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text)]'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Inventory list */}
      {filtered.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <Package className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
          <div>
            <div className="text-sm font-semibold text-[var(--text)]">No matching inventory items</div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {items.length === 0
                ? 'Add a purchased item or promote a deal straight from the Deal Evaluator.'
                : 'Try switching filters above to view other active items.'}
            </p>
          </div>
          {items.length === 0 ? (
            <button type="button" onClick={openNew} className="btn btn-primary px-4 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add First Item
            </button>
          ) : (
            <button type="button" onClick={() => setFilter('All')} className="btn btn-secondary px-4 py-2 text-xs">
              Show All Items
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map(({ item, stale }) => {
            const activePrice = item.listedPrice > 0 ? item.listedPrice : item.targetResalePrice;
            const estFee = Math.round(activePrice * (item.platformFeePct / 100));
            const estProfit = activePrice - estFee - item.totalCost;
            const estRoi = item.totalCost > 0 ? (estProfit / item.totalCost) * 100 : 0;

            const borderTone =
              stale.level === 'critical'
                ? 'border-[var(--rose-border)]'
                : stale.level === 'warning'
                  ? 'border-[var(--amber-border)]'
                  : 'border-[var(--border)]';

            const badgeTone =
              stale.level === 'critical'
                ? 'bg-[var(--rose-bg)] text-[var(--rose-bright)] border-[var(--rose-border)]'
                : stale.level === 'warning'
                  ? 'bg-[var(--amber-bg)] text-[var(--amber-bright)] border-[var(--amber-border)]'
                  : 'bg-[var(--emerald-bg)] text-[var(--emerald-bright)] border-[var(--emerald-border)]';

            return (
              <div key={item.id} className={`card p-4 flex flex-col gap-3.5 ${borderTone}`}>
                {/* Top row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${badgeTone}`}
                      >
                        <Clock className="h-3 w-3" />
                        {stale.daysHeld}d · {stale.label}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)]">
                        {item.category}
                      </span>
                      {item.isSample && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sky-bg)] text-[var(--sky)] border border-[var(--sky-border)]">
                          Sample
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-[var(--text)] leading-snug">
                      {item.title}
                    </h3>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Bought {formatShortDate(item.purchaseDate)} via {item.sourcePlatform} · {item.condition}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <select
                      aria-label={`Status for ${item.title}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdate({ ...item, status: e.target.value as InventoryStatus })
                      }
                      className="input-field px-2 py-1 text-[11px] font-semibold"
                    >
                      {INVENTORY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--rose-bright)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Numbers grid */}
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Total Cost
                    </div>
                    <div className="font-mono-num text-sm sm:text-base font-bold text-[var(--text)]">
                      {formatINR(item.totalCost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Listed Price
                    </div>
                    <div className="font-mono-num text-sm sm:text-base font-bold text-[var(--sky)]">
                      {formatINR(activePrice)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Est. Profit
                    </div>
                    <div
                      className={`font-mono-num text-sm sm:text-base font-bold ${
                        estProfit >= 0 ? 'text-[var(--emerald-bright)]' : 'text-[var(--rose-bright)]'
                      }`}
                    >
                      {formatINR(estProfit, true)}
                    </div>
                    <div className="font-mono-num text-[10px] text-[var(--text-muted)]">
                      {formatPct(estRoi)} ROI
                    </div>
                  </div>
                </div>

                {/* Stale-stock action callouts */}
                {stale.level === 'warning' && (
                  <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[var(--text)] space-y-0.5">
                      <div className="font-bold text-[var(--amber-bright)] flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Aged {stale.daysHeld}d — Cut 5–10% to move cash
                      </div>
                      <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                        −5%: {formatINR(stale.cut5Price)} · −10%: {formatINR(stale.cut10Price)} (Break-even:{' '}
                        {formatINR(stale.breakEvenPrice)})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyQuickPrice(item, stale.cut5Price, '−5% drop')}
                        className="btn btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        Set {formatINR(stale.cut5Price)}
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickPrice(item, stale.cut10Price, '−10% drop')}
                        className="btn btn-secondary px-2.5 py-1 text-[11px] border-[var(--amber-border)] text-[var(--amber-bright)]"
                      >
                        −10%
                      </button>
                    </div>
                  </div>
                )}

                {stale.level === 'critical' && (
                  <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[var(--text)] space-y-0.5">
                      <div className="font-bold text-[var(--rose-bright)] flex items-center gap-1.5">
                        <Flame className="h-3.5 w-3.5" />
                        Stale {stale.daysHeld}d — Liquidate to recover cash
                      </div>
                      <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                        Break-even exit: <strong className="text-[var(--text)]">{formatINR(stale.breakEvenPrice)}</strong>
                        {item.platformFeePct > 0 ? ` (incl. ${item.platformFeePct}% fee)` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        applyQuickPrice(item, stale.breakEvenPrice, 'Break-even liquidation')
                      }
                      className="btn btn-danger px-2.5 py-1.5 text-[11px]"
                    >
                      Set Break-Even ({formatINR(stale.breakEvenPrice)})
                    </button>
                  </div>
                )}

                {item.notes && (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.notes}</p>
                )}

                {/* Bottom actions */}
                <div className="mt-auto pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openMarkSold(item)}
                    className="btn btn-primary flex-1 py-2 px-3 text-xs"
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    <span>Mark as Sold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setListingItem(item);
                      setListingPlatform('OLX');
                    }}
                    className="btn btn-secondary py-2 px-3 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--sky)]" />
                    <span>Copy Listing</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={editing ? 'Edit Inventory Item' : 'Add Purchased Item'}
        subtitle="Track actual landed cost and purchase date to power stale-stock alerts."
      >
        <form onSubmit={handleSaveItem} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Item Title *
            </label>
            <input
              required
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Apple Watch Series 8 45mm"
              className="input-field w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                className="input-field w-full px-2 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Source
              </label>
              <select
                value={form.sourcePlatform}
                onChange={(e) => setForm({ ...form, sourcePlatform: e.target.value as SourcePlatform })}
                className="input-field w-full px-2 py-2 text-xs"
              >
                {SOURCE_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Condition
              </label>
              <select
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value as Condition })}
                className="input-field w-full px-2 py-2 text-xs"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InventoryStatus })}
                className="input-field w-full px-2 py-2 text-xs"
              >
                {INVENTORY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Purchase Price (₹) *
              </label>
              <input
                required
                min="0"
                type="number"
                inputMode="numeric"
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Repair (₹)</label>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={form.repairCost}
                onChange={(e) => setForm({ ...form, repairCost: e.target.value })}
                className="input-field font-mono-num w-full px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Pickup (₹)</label>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={form.pickupCost}
                onChange={(e) => setForm({ ...form, pickupCost: e.target.value })}
                className="input-field font-mono-num w-full px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Pack (₹)</label>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={form.packagingCost}
                onChange={(e) => setForm({ ...form, packagingCost: e.target.value })}
                className="input-field font-mono-num w-full px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Fee (%)</label>
              <input
                type="number"
                min="0"
                max="45"
                step="0.5"
                inputMode="decimal"
                value={form.platformFeePct}
                onChange={(e) => setForm({ ...form, platformFeePct: e.target.value })}
                className="input-field font-mono-num w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--emerald-bright)] mb-1">
                Target Resale (₹) *
              </label>
              <input
                required
                min="1"
                type="number"
                inputMode="numeric"
                value={form.targetResalePrice}
                onChange={(e) => setForm({ ...form, targetResalePrice: e.target.value })}
                className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--sky)] mb-1">
                Current Listed Price (₹)
              </label>
              <input
                min="0"
                type="number"
                inputMode="numeric"
                value={form.listedPrice}
                onChange={(e) => setForm({ ...form, listedPrice: e.target.value })}
                placeholder="Defaults to Target"
                className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="rounded-lg bg-[var(--bg-input)] border border-[var(--border)] px-3 py-2 flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Total Pre-Sale Cash Cost</span>
            <span className="font-mono-num font-bold text-[var(--text)]">
              {formatINR(
                num(form.purchasePrice) +
                  num(form.repairCost) +
                  num(form.pickupCost) +
                  num(form.packagingCost),
              )}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field w-full px-3 py-2 text-xs resize-y"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditOpen(false)} className="btn btn-secondary px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary px-4 py-2 text-xs">
              {editing ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Mark as Sold Modal */}
      <Modal
        open={!!sellingItem}
        onClose={() => setSellingItem(null)}
        title="Record Sale → Move to P&L"
        subtitle={sellingItem ? `${sellingItem.title} · Cost: ${formatINR(sellingItem.totalCost)}` : undefined}
      >
        {sellingItem && sellPreview && (
          <form onSubmit={handleConfirmSold} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Sold Date
                </label>
                <input
                  type="date"
                  value={soldDate}
                  onChange={(e) => setSoldDate(e.target.value)}
                  className="input-field font-mono-num w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Selling Platform
                </label>
                <select
                  value={sellPlatform}
                  onChange={(e) => setSellPlatform(e.target.value as SellPlatform)}
                  className="input-field w-full px-3 py-2 text-xs"
                >
                  {SELL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--emerald-bright)] mb-1">
                  Actual Sale Price (₹) *
                </label>
                <input
                  required
                  min="0"
                  type="number"
                  inputMode="numeric"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className="input-field font-mono-num w-full px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Selling / Ship Fees (₹)
                </label>
                <input
                  min="0"
                  type="number"
                  inputMode="numeric"
                  value={sellingFees}
                  onChange={(e) => setSellingFees(e.target.value)}
                  className="input-field font-mono-num w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Sale Notes
              </label>
              <textarea
                rows={2}
                value={sellNotes}
                onChange={(e) => setSellNotes(e.target.value)}
                className="input-field w-full px-3 py-2 text-xs resize-y"
              />
            </div>

            <div
              className={`rounded-xl border p-3.5 grid grid-cols-3 gap-2 text-center ${
                sellPreview.profit >= 0
                  ? 'border-[var(--emerald-border)] bg-[var(--emerald-bg)]'
                  : 'border-[var(--rose-border)] bg-[var(--rose-bg)]'
              }`}
            >
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Net Profit
                </div>
                <div
                  className={`font-mono-num text-base font-bold ${
                    sellPreview.profit >= 0
                      ? 'text-[var(--emerald-bright)]'
                      : 'text-[var(--rose-bright)]'
                  }`}
                >
                  {formatINR(sellPreview.profit, true)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Days to Sell
                </div>
                <div className="font-mono-num text-base font-bold text-[var(--text)]">
                  {sellPreview.days}d
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Profit / Day
                </div>
                <div className="font-mono-num text-base font-bold text-[var(--text)]">
                  {formatINR(sellPreview.profit / Math.max(1, sellPreview.days))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSellingItem(null)}
                className="btn btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary px-4 py-2 text-xs">
                Confirm Sale &amp; Log P&amp;L
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Quick Listing Copy Modal */}
      <Modal
        open={!!listingItem}
        onClose={() => setListingItem(null)}
        title="Quick Resale Listing Copy"
        subtitle={listingItem?.title}
      >
        {quickListing && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SELL_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setListingPlatform(p)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                    listingPlatform === p
                      ? 'border-[var(--sky-border)] bg-[var(--sky-bg)] text-[var(--sky)]'
                      : 'border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-3.5 space-y-2.5">
              <div className="text-sm font-bold text-[var(--text)]">{quickListing.title}</div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[var(--text-secondary)] leading-relaxed">
                {quickListing.description}
              </pre>
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border)]">
                {quickListing.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <CopyButton
              text={quickListing.fullText}
              label={`Copy Full ${listingPlatform} Listing`}
              size="md"
              className="w-full"
              onCopy={() => onNotify(`Copied ${listingPlatform} listing`, 'success')}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
