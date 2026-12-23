import {
  ArrowDownUp,
  BarChart3,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, SellPlatform, SoldItem } from '../types';
import { CATEGORIES, SELL_PLATFORMS } from '../types';
import { computePnLSummary } from '../lib/calculations';
import { formatINR, formatINRCompact, formatPct, formatShortDate } from '../lib/format';

interface SoldPnLTabProps {
  items: SoldItem[];
  activeCapital: number;
  sampleCount: number;
  onDelete: (id: string) => void;
  onRelist: (item: SoldItem) => void;
  onDeleteSamples: () => void;
  onLoadSamples: () => void;
}

type SortKey = 'soldDate' | 'netProfit' | 'daysToSell' | 'profitPerDay' | 'roi';

export function SoldPnLTab({
  items,
  activeCapital,
  sampleCount,
  onDelete,
  onRelist,
  onDeleteSamples,
  onLoadSamples,
}: SoldPnLTabProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<Category | 'All'>('All');
  const [platFilter, setPlatFilter] = useState<SellPlatform | 'All'>('All');
  const [sortBy, setSortBy] = useState<SortKey>('soldDate');
  const [sortAsc, setSortAsc] = useState(false);

  const summary = useMemo(() => computePnLSummary(items), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (platFilter !== 'All' && item.sellPlatform !== platFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      const getVal = (s: SoldItem): number | string => {
        if (sortBy === 'soldDate') return s.soldDate;
        if (sortBy === 'netProfit') return s.netProfit;
        if (sortBy === 'daysToSell') return s.daysToSell;
        if (sortBy === 'roi') return s.totalCost > 0 ? s.netProfit / s.totalCost : 0;
        return s.netProfit / Math.max(1, s.daysToSell);
      };
      const va = getVal(a);
      const vb = getVal(b);
      const cmp =
        typeof va === 'string' && typeof vb === 'string' ? va.localeCompare(vb) : Number(va) - Number(vb);
      return sortAsc ? cmp : -cmp;
    });
  }, [items, search, catFilter, platFilter, sortBy, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) setSortAsc(!sortAsc);
    else {
      setSortBy(key);
      setSortAsc(key === 'daysToSell');
    }
  };

  // SVG Cumulative Profit Sparkline calculations
  const chart = useMemo(() => {
    const pts = summary.timeline;
    if (pts.length === 0) return null;
    const width = 560;
    const height = 160;
    const padX = 24;
    const padY = 20;
    const maxVal = Math.max(1000, ...pts.map((p) => p.cumulativeProfit));
    const minVal = Math.min(0, ...pts.map((p) => p.cumulativeProfit));
    const range = Math.max(1, maxVal - minVal);
    const stepX = pts.length > 1 ? (width - padX * 2) / (pts.length - 1) : 0;

    const coords = pts.map((p, idx) => {
      const x = pts.length === 1 ? width / 2 : padX + idx * stepX;
      const y = height - padY - ((p.cumulativeProfit - minVal) / range) * (height - padY * 2);
      return { ...p, x, y };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`
        : '';

    const zeroY = height - padY - ((0 - minVal) / range) * (height - padY * 2);

    return { width, height, padX, padY, coords, linePath, areaPath, zeroY, maxVal };
  }, [summary.timeline]);

  const maxCatPpd = Math.max(1, ...summary.categoryStats.map((c) => Math.max(0, c.profitPerDay)));

  return (
    <div className="space-y-5">
      {/* Header + sample cleanup button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--emerald-bright)]" />
            Sold &amp; Cash-Flow P&amp;L
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Track realized cash flow, capital velocity, and which categories pay the highest ₹ per day.
          </p>
        </div>
        {sampleCount > 0 ? (
          <button
            type="button"
            onClick={onDeleteSamples}
            className="btn btn-danger px-3.5 py-2 text-xs self-start sm:self-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Sample Data ({sampleCount})</span>
          </button>
        ) : items.length === 0 ? (
          <button
            type="button"
            onClick={onLoadSamples}
            className="btn btn-secondary px-3.5 py-2 text-xs self-start sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Load Sample Entries</span>
          </button>
        ) : null}
      </div>

      {sampleCount > 0 && (
        <div className="rounded-xl border border-[var(--sky-border)] bg-[var(--sky-bg)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text)]">
            Showing <strong className="text-[var(--sky)]">{sampleCount} clearly labeled sample entries</strong> across tabs so you can test the workflow right away.
          </span>
          <button
            type="button"
            onClick={onDeleteSamples}
            className="font-bold text-[var(--sky)] hover:underline cursor-pointer"
          >
            Remove all samples →
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Total Cash Deployed
          </div>
          <div className="font-mono-num text-xl font-bold text-[var(--text)] mt-1">
            {formatINR(summary.cashDeployed)}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
            + {formatINRCompact(activeCapital)} active stock
          </div>
        </div>

        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Cash Recovered
          </div>
          <div className="font-mono-num text-xl font-bold text-[var(--sky)] mt-1">
            {formatINR(summary.cashRecovered)}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
            Gross: {formatINR(summary.grossRevenue)}
          </div>
        </div>

        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Realized Net Profit
          </div>
          <div
            className={`font-mono-num text-xl font-bold mt-1 ${
              summary.realizedProfit >= 0
                ? 'text-[var(--emerald-bright)]'
                : 'text-[var(--rose-bright)]'
            }`}
          >
            {formatINR(summary.realizedProfit, true)}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
            ROI: {formatPct(summary.overallRoiPct)} · {summary.totalCount} flips
          </div>
        </div>

        <div className="card p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Avg Days to Sell
          </div>
          <div className="font-mono-num text-xl font-bold text-[var(--text)] mt-1">
            {summary.totalCount ? `${summary.avgDaysToSell.toFixed(1)}d` : '—'}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
            Avg {formatINR(summary.profitPerDayOverall)}/day
          </div>
        </div>

        <div className="card p-3.5 col-span-2 lg:col-span-1 border-[var(--emerald-border)] bg-[var(--emerald-bg)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--emerald-bright)] flex items-center gap-1">
            <Trophy className="h-3.5 w-3.5" />
            Best Category (₹/Day)
          </div>
          {summary.bestCategory ? (
            <>
              <div className="text-lg font-extrabold text-[var(--text)] mt-1 truncate">
                {summary.bestCategory.category}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--emerald-bright)] font-semibold mt-0.5">
                {formatINR(summary.bestCategory.profitPerDay)}/day · {summary.bestCategory.avgDays.toFixed(1)}d avg
              </div>
            </>
          ) : (
            <div className="text-sm font-semibold text-[var(--text-muted)] mt-1">No sales yet</div>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card p-10 text-center space-y-2">
          <BarChart3 className="h-8 w-8 mx-auto text-[var(--text-muted)] opacity-60" />
          <div className="text-sm font-semibold text-[var(--text)]">No completed flips logged yet</div>
          <p className="text-xs text-[var(--text-muted)]">
            Mark an item as sold in Active Inventory to see your cash-flow curve and profit-per-day rankings.
          </p>
        </div>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Cumulative Net Profit Trend */}
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Cumulative Realized Profit
                </h2>
                <span className="font-mono-num text-xs font-bold text-[var(--emerald-bright)]">
                  {formatINR(summary.realizedProfit, true)}
                </span>
              </div>
              {chart && (
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chart.width} ${chart.height}`}
                    className="w-full h-40 overflow-visible"
                    role="img"
                    aria-label="Cumulative realized profit trend chart"
                  >
                    <defs>
                      <linearGradient id="ffProfitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--emerald)" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <line
                      x1={chart.padX}
                      x2={chart.width - chart.padX}
                      y1={chart.zeroY}
                      y2={chart.zeroY}
                      stroke="var(--border-strong)"
                      strokeDasharray="4 4"
                    />
                    {chart.areaPath && <path d={chart.areaPath} fill="url(#ffProfitGrad)" />}
                    <path
                      d={chart.linePath}
                      fill="none"
                      stroke="var(--emerald-bright)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {chart.coords.map((c, idx) => (
                      <g key={`${c.date}-${c.title}-${idx}`}>
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="4"
                          fill="var(--bg-card)"
                          stroke="var(--emerald-bright)"
                          strokeWidth="2"
                        >
                          <title>
                            {c.title} ({formatShortDate(c.date)}): {formatINR(c.profit, true)} | Total:{' '}
                            {formatINR(c.cumulativeProfit, true)}
                          </title>
                        </circle>
                        <text
                          x={c.x}
                          y={chart.height - 4}
                          textAnchor="middle"
                          fontSize="10"
                          fill="var(--text-muted)"
                          fontFamily="var(--font-mono)"
                        >
                          {c.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}
            </div>

            {/* Category Profit per Day Ranking */}
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Category Ranking by Profit / Day
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">Higher = faster cash</span>
              </div>
              <div className="space-y-3">
                {summary.categoryStats.map((cat, idx) => {
                  const pct = Math.max(4, Math.round((Math.max(0, cat.profitPerDay) / maxCatPpd) * 100));
                  const isTop = idx === 0;
                  return (
                    <div key={cat.category}>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-[var(--text)] truncate">{cat.category}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            ({cat.count} · {cat.avgDays.toFixed(1)}d avg)
                          </span>
                        </div>
                        <div className="font-mono-num shrink-0 text-right">
                          <span
                            className={`font-bold ${
                              isTop ? 'text-[var(--emerald-bright)]' : 'text-[var(--text)]'
                            }`}
                          >
                            {formatINR(cat.profitPerDay)}/day
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] ml-1.5">
                            ({formatPct(cat.roiPct)})
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isTop ? 'var(--emerald-bright)' : 'var(--sky)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Platform mini-pills */}
              <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2">
                {summary.platformStats.map((ps) => (
                  <div
                    key={ps.platform}
                    className="rounded-lg bg-[var(--bg-input)] border border-[var(--border)] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-semibold text-[var(--text)]">{ps.platform}</span>
                    <span className="font-mono-num text-[var(--emerald-bright)] ml-1.5 font-bold">
                      {formatINR(ps.totalProfit, true)}
                    </span>
                    <span className="text-[var(--text-muted)] ml-1">
                      ({ps.count} · {ps.avgDays.toFixed(0)}d)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="card p-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sold ledger..."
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
            <select
              value={platFilter}
              onChange={(e) => setPlatFilter(e.target.value as SellPlatform | 'All')}
              className="input-field px-3 py-2 text-xs"
            >
              <option value="All">All Platforms</option>
              {SELL_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Sold Ledger Table (Desktop) + Cards (Mobile) */}
          <div className="card overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--bg-input)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-4 font-semibold">Item</th>
                    <th className="py-3 px-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('soldDate')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                      >
                        Sold <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">Cost</th>
                    <th className="py-3 px-3 font-semibold text-right">Net Sale</th>
                    <th className="py-3 px-3 font-semibold text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('netProfit')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                      >
                        Profit <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('roi')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                      >
                        ROI <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('daysToSell')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                      >
                        Days <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('profitPerDay')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                      >
                        ₹/Day <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filtered.map((item) => {
                    const roi = item.totalCost > 0 ? (item.netProfit / item.totalCost) * 100 : 0;
                    const ppd = item.netProfit / Math.max(1, item.daysToSell);
                    return (
                      <tr key={item.id} className="hover:bg-[var(--bg-hover)]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[var(--text)]">{item.title}</span>
                            {item.isSample && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sky-bg)] text-[var(--sky)] border border-[var(--sky-border)]">
                                Sample
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {item.category} · {item.sourcePlatform} → {item.sellPlatform}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[var(--text-secondary)]">
                          {formatShortDate(item.soldDate)}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-right text-[var(--text-secondary)]">
                          {formatINR(item.totalCost)}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-right text-[var(--text)]">
                          {formatINR(item.netProceeds)}
                          {item.sellingFees > 0 && (
                            <span className="block text-[10px] text-[var(--text-muted)]">
                              −{formatINR(item.sellingFees)} fee
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-3 font-mono-num text-right font-bold ${
                            item.netProfit >= 0
                              ? 'text-[var(--emerald-bright)]'
                              : 'text-[var(--rose-bright)]'
                          }`}
                        >
                          {formatINR(item.netProfit, true)}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-right text-[var(--text-secondary)]">
                          {formatPct(roi)}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-right text-[var(--text-secondary)]">
                          {item.daysToSell}d
                        </td>
                        <td className="py-3 px-3 font-mono-num text-right font-semibold text-[var(--sky)]">
                          {formatINR(ppd)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onRelist(item)}
                              title="Move back to Active Inventory"
                              className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--text)]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(item.id)}
                              title="Delete entry"
                              className="btn btn-ghost p-1.5 text-[var(--text-muted)] hover:text-[var(--rose-bright)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {filtered.map((item) => {
                const roi = item.totalCost > 0 ? (item.netProfit / item.totalCost) * 100 : 0;
                const ppd = item.netProfit / Math.max(1, item.daysToSell);
                return (
                  <div key={item.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[var(--text)]">{item.title}</span>
                          {item.isSample && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[var(--sky-bg)] text-[var(--sky)]">
                              Sample
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {item.category} · {item.sellPlatform} · {formatShortDate(item.soldDate)}
                        </div>
                      </div>
                      <div
                        className={`font-mono-num text-sm font-bold shrink-0 ${
                          item.netProfit >= 0
                            ? 'text-[var(--emerald-bright)]'
                            : 'text-[var(--rose-bright)]'
                        }`}
                      >
                        {formatINR(item.netProfit, true)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                      <span>
                        {formatINR(item.totalCost)} → {formatINR(item.netProceeds)} ({formatPct(roi)})
                      </span>
                      <span>
                        {item.daysToSell}d · <strong className="text-[var(--sky)]">{formatINR(ppd)}/d</strong>
                      </span>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onRelist(item)}
                        className="btn btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Relist
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        className="btn btn-ghost px-2 py-1 text-[11px] text-[var(--rose-bright)]"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
