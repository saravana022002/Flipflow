import { BarChart3, Calculator, Package, Radar } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  staleCount: number;
}

const ITEMS: { id: TabId; label: string; icon: typeof Calculator }[] = [
  { id: 'evaluator', label: 'Evaluate', icon: Calculator },
  { id: 'watchlist', label: 'Watchlist', icon: Radar },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'pnl', label: 'P&L', icon: BarChart3 },
];

export function BottomNav({ activeTab, onTabChange, staleCount }: BottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--bg-elevated)]/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-4 h-16">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[var(--emerald-bright)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-b-full bg-[var(--emerald-bright)]" />
              )}
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.id === 'inventory' && staleCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[var(--rose)] text-white text-[10px] font-bold flex items-center justify-center">
                    {staleCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-semibold leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
