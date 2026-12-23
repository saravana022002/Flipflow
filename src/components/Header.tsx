import {
  BarChart3,
  Calculator,
  Database,
  Moon,
  Package,
  Radar,
  Sun,
  Zap,
} from 'lucide-react';
import type { TabId } from '../types';
import { formatINRCompact } from '../lib/format';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  watchlistCount: number;
  inventoryCount: number;
  staleCount: number;
  soldCount: number;
  activeCapital: number;
  realizedProfit: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenDataModal: () => void;
}

const TABS: { id: TabId; label: string; shortLabel: string; icon: typeof Calculator }[] = [
  { id: 'evaluator', label: '1. Deal Evaluator', shortLabel: 'Evaluator', icon: Calculator },
  { id: 'watchlist', label: '2. Velocity Watchlist', shortLabel: 'Watchlist', icon: Radar },
  { id: 'inventory', label: '3. Active Inventory', shortLabel: 'Inventory', icon: Package },
  { id: 'pnl', label: '4. Sold & P&L', shortLabel: 'Sold & P&L', icon: BarChart3 },
];

export function Header({
  activeTab,
  onTabChange,
  watchlistCount,
  inventoryCount,
  staleCount,
  soldCount,
  activeCapital,
  realizedProfit,
  theme,
  onToggleTheme,
  onOpenDataModal,
}: HeaderProps) {
  const getCount = (id: TabId) => {
    if (id === 'watchlist') return watchlistCount;
    if (id === 'inventory') return inventoryCount;
    if (id === 'pnl') return soldCount;
    return null;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Top row */}
        <div className="h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-[var(--emerald-bg)] border border-[var(--emerald-border)] flex items-center justify-center shrink-0">
              <Zap className="h-4.5 w-4.5 text-[var(--emerald-bright)] fill-[var(--emerald-bright)]/20" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold tracking-tight text-base text-[var(--text)] leading-none">
                  FlipFlow
                </span>
                <span className="hidden sm:inline-flex text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--emerald-bg)] text-[var(--emerald-bright)] border border-[var(--emerald-border)]">
                  Desk
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
                Local Arbitrage &amp; Velocity Tracker
              </p>
            </div>
          </div>

          {/* Live pulse strip (desktop) */}
          <div className="hidden lg:flex items-center gap-2 text-xs">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border)]">
              <span className="text-[var(--text-muted)]">In Stock</span>
              <span className="font-mono-num font-bold text-[var(--text)]">
                {formatINRCompact(activeCapital)}
              </span>
            </div>
            {staleCount > 0 && (
              <button
                type="button"
                onClick={() => onTabChange('inventory')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--rose-bg)] border border-[var(--rose-border)] text-[var(--rose-bright)] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--rose-bright)] animate-pulse" />
                <span>{staleCount} stale alert{staleCount > 1 ? 's' : ''}</span>
              </button>
            )}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border)]">
              <span className="text-[var(--text-muted)]">Net P&amp;L</span>
              <span
                className={`font-mono-num font-bold ${
                  realizedProfit >= 0 ? 'text-[var(--emerald-bright)]' : 'text-[var(--rose-bright)]'
                }`}
              >
                {realizedProfit >= 0 ? '+' : ''}
                {formatINRCompact(realizedProfit)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDataModal}
              className="btn btn-secondary px-2.5 sm:px-3 py-1.5 text-xs"
              title="Export / Import CSV or JSON"
            >
              <Database className="h-3.5 w-3.5 text-[var(--sky)]" />
              <span className="hidden sm:inline">Export / Import</span>
              <span className="sm:hidden">Data</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="btn btn-secondary p-1.5"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--amber-bright)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--text-secondary)]" />
              )}
            </button>
          </div>
        </div>

        {/* Desktop tab bar */}
        <nav className="hidden md:flex items-center gap-1 -mb-px pb-0" aria-label="Primary tabs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const count = getCount(tab.id);
            const showAlertDot = tab.id === 'inventory' && staleCount > 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--emerald)] text-[var(--text)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[var(--emerald-bright)]' : ''}`} />
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded-md ${
                      active
                        ? 'bg-[var(--emerald-bg)] text-[var(--emerald-bright)]'
                        : 'bg-[var(--bg-hover)] text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                )}
                {showAlertDot && (
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--rose-bright)]"
                    title={`${staleCount} item(s) aged 8+ days`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
