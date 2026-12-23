import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DealDraft,
  FlipFlowData,
  InventoryItem,
  SavedEvaluation,
  SoldItem,
  TabId,
  ToastMessage,
  WatchlistItem,
} from './types';
import { getStaleInfo } from './lib/calculations';
import { makeId, num, todayISO } from './lib/format';
import {
  DEFAULT_DEAL_DRAFT,
  createSampleInventory,
  createSampleSold,
  createSampleWatchlist,
} from './lib/sampleData';
import type { CSVImportResult } from './lib/storage';
import { loadData, saveData } from './lib/storage';
import { BottomNav } from './components/BottomNav';
import { DataModal } from './components/DataModal';
import { DealEvaluatorTab } from './components/DealEvaluatorTab';
import { Header } from './components/Header';
import { InventoryTab } from './components/InventoryTab';
import { SoldPnLTab } from './components/SoldPnLTab';
import { ToastStack } from './components/Toast';
import { WatchlistTab } from './components/WatchlistTab';

export function App() {
  const [data, setData] = useState<FlipFlowData>(() => loadData());
  const [activeTab, setActiveTab] = useState<TabId>('evaluator');
  const [dealDraft, setDealDraft] = useState<DealDraft>(() => ({ ...DEFAULT_DEAL_DRAFT }));
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist to localStorage on every change
  useEffect(() => {
    saveData(data);
  }, [data]);

  // Apply theme class to document root
  useEffect(() => {
    const root = document.documentElement;
    if (data.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [data.theme]);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      const id = makeId('t');
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const staleCount = useMemo(
    () =>
      data.inventory.reduce((acc, item) => {
        const level = getStaleInfo(item).level;
        return level === 'warning' || level === 'critical' ? acc + 1 : acc;
      }, 0),
    [data.inventory],
  );

  const activeCapital = useMemo(
    () => data.inventory.reduce((acc, item) => acc + item.totalCost, 0),
    [data.inventory],
  );

  const realizedProfit = useMemo(
    () => data.sold.reduce((acc, item) => acc + item.netProfit, 0),
    [data.sold],
  );

  const sampleCount = useMemo(
    () =>
      data.watchlist.filter((w) => w.isSample).length +
      data.inventory.filter((i) => i.isSample).length +
      data.sold.filter((s) => s.isSample).length,
    [data.watchlist, data.inventory, data.sold],
  );

  // Saved Evaluator Drafts
  const handleSaveEvaluation = (draft: DealDraft) => {
    const entry: SavedEvaluation = {
      ...draft,
      id: makeId('eval'),
      savedAt: todayISO(),
    };
    setData((prev) => ({
      ...prev,
      savedEvaluations: [entry, ...prev.savedEvaluations].slice(0, 15),
    }));
    notify(`Saved "${draft.title || 'Untitled Listing'}" for comparison`, 'info');
  };

  const handleDeleteEvaluation = (id: string) => {
    setData((prev) => ({
      ...prev,
      savedEvaluations: prev.savedEvaluations.filter((e) => e.id !== id),
    }));
  };

  // Evaluator -> Active Inventory workflow
  const handleMoveDealToInventory = (draft: DealDraft) => {
    const purchasePrice = Math.max(
      0,
      draft.targetBuyPrice.trim() && num(draft.targetBuyPrice) > 0
        ? num(draft.targetBuyPrice)
        : num(draft.askingPrice),
    );
    const repairCost = Math.max(0, num(draft.repairCost));
    const pickupCost = Math.max(0, num(draft.pickupCost));
    const packagingCost = Math.max(0, num(draft.packagingCost));
    const totalCost = purchasePrice + repairCost + pickupCost + packagingCost;
    const targetResalePrice = Math.max(0, num(draft.resalePrice));

    const item: InventoryItem = {
      id: makeId('inv'),
      title: draft.title.trim() || 'Untitled Flip',
      category: draft.category,
      sourcePlatform: draft.sourcePlatform,
      condition: draft.condition,
      purchaseDate: todayISO(),
      purchasePrice,
      repairCost,
      pickupCost,
      packagingCost,
      platformFeePct: Math.max(0, Math.min(45, num(draft.platformFeePct))),
      totalCost,
      targetResalePrice,
      listedPrice: targetResalePrice,
      status: 'Prep',
      notes: draft.notes.trim(),
      isSample: false,
    };

    setData((prev) => ({ ...prev, inventory: [item, ...prev.inventory] }));
    setActiveTab('inventory');
    notify(`Added "${item.title}" to Active Inventory`, 'success');
  };

  // Watchlist -> Evaluator workflow
  const handleWatchlistToEvaluator = (item: WatchlistItem) => {
    setDealDraft({
      title: item.model,
      category: item.category,
      sourcePlatform: 'OLX',
      askingPrice: '',
      targetBuyPrice: '',
      resalePrice: String(item.fastSellPrice),
      lowestComp: String(item.fastSellPrice),
      avgSoldComp: String(item.fastSellPrice),
      repairCost: '0',
      pickupCost: String(item.estimatedFees),
      packagingCost: '0',
      platformFeePct: '0',
      condition: 'Good',
      daysLive: '2',
      notes: item.notes,
    });
    setActiveTab('evaluator');
    notify(`Loaded "${item.model}" into Deal Evaluator — enter Asking Price!`, 'info');
  };

  // Watchlist CRUD
  const addWatchlist = (item: WatchlistItem) => {
    setData((prev) => ({ ...prev, watchlist: [item, ...prev.watchlist] }));
    notify(`Added "${item.model}" to Watchlist`, 'success');
  };
  const updateWatchlist = (item: WatchlistItem) => {
    setData((prev) => ({
      ...prev,
      watchlist: prev.watchlist.map((w) => (w.id === item.id ? item : w)),
    }));
    notify(`Updated "${item.model}"`, 'info');
  };
  const deleteWatchlist = (id: string) => {
    setData((prev) => ({
      ...prev,
      watchlist: prev.watchlist.filter((w) => w.id !== id),
    }));
    notify('Removed watchlist item', 'info');
  };

  // Inventory CRUD
  const addInventory = (item: InventoryItem) => {
    setData((prev) => ({ ...prev, inventory: [item, ...prev.inventory] }));
    notify(`Added "${item.title}" to Active Inventory`, 'success');
  };
  const updateInventory = (item: InventoryItem) => {
    setData((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) => (i.id === item.id ? item : i)),
    }));
  };
  const deleteInventory = (id: string) => {
    setData((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== id),
    }));
    notify('Removed item from Active Inventory', 'info');
  };

  // Active Inventory -> Sold & P&L
  const markSold = (inventoryId: string, soldItem: SoldItem) => {
    setData((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== inventoryId),
      sold: [soldItem, ...prev.sold],
    }));
    setActiveTab('pnl');
    notify(`Logged sale for "${soldItem.title}"`, 'success');
  };

  // Sold -> Relist undo
  const relistSold = (sold: SoldItem) => {
    const restored: InventoryItem = {
      id: makeId('inv'),
      title: sold.title,
      category: sold.category,
      sourcePlatform: sold.sourcePlatform,
      condition: sold.condition,
      purchaseDate: sold.purchaseDate,
      purchasePrice: sold.totalCost,
      repairCost: 0,
      pickupCost: 0,
      packagingCost: 0,
      platformFeePct: 0,
      totalCost: sold.totalCost,
      targetResalePrice: sold.salePrice,
      listedPrice: sold.salePrice,
      status: 'Listed',
      notes: sold.notes,
      isSample: false,
    };
    setData((prev) => ({
      ...prev,
      sold: prev.sold.filter((s) => s.id !== sold.id),
      inventory: [restored, ...prev.inventory],
    }));
    notify(`Moved "${sold.title}" back to Active Inventory`, 'info');
  };

  const deleteSold = (id: string) => {
    setData((prev) => ({ ...prev, sold: prev.sold.filter((s) => s.id !== id) }));
    notify('Deleted sold entry', 'info');
  };

  // Sample data helpers
  const deleteSamples = () => {
    setData((prev) => ({
      ...prev,
      watchlist: prev.watchlist.filter((w) => !w.isSample),
      inventory: prev.inventory.filter((i) => !i.isSample),
      sold: prev.sold.filter((s) => !s.isSample),
    }));
    notify('Deleted all sample entries', 'info');
  };

  const loadSamples = () => {
    setData((prev) => ({
      ...prev,
      watchlist: [...createSampleWatchlist(), ...prev.watchlist.filter((w) => !w.isSample)],
      inventory: [...createSampleInventory(), ...prev.inventory.filter((i) => !i.isSample)],
      sold: [...createSampleSold(), ...prev.sold.filter((s) => !s.isSample)],
    }));
    notify('Loaded sample entries for testing', 'success');
  };

  const resetAll = () => {
    setData({
      version: 1,
      savedEvaluations: [],
      watchlist: [],
      inventory: [],
      sold: [],
      cityHint: '',
      theme: data.theme,
    });
    notify('Cleared all FlipFlow local data', 'warning');
  };

  const handleImportJSON = (incoming: FlipFlowData, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      setData({ ...incoming, theme: incoming.theme || data.theme });
      notify('Restored full JSON backup', 'success');
    } else {
      const mergeById = <T extends { id: string }>(existing: T[], added: T[]): T[] => {
        const seen = new Set(existing.map((x) => x.id));
        return [...added.filter((x) => !seen.has(x.id)), ...existing];
      };
      setData((prev) => ({
        ...prev,
        savedEvaluations: mergeById(prev.savedEvaluations, incoming.savedEvaluations),
        watchlist: mergeById(prev.watchlist, incoming.watchlist),
        inventory: mergeById(prev.inventory, incoming.inventory),
        sold: mergeById(prev.sold, incoming.sold),
        cityHint: incoming.cityHint || prev.cityHint,
      }));
      notify('Merged JSON backup into workspace', 'success');
    }
  };

  const handleImportCSV = (result: CSVImportResult) => {
    if (result.kind === 'watchlist') {
      setData((prev) => ({ ...prev, watchlist: [...result.items, ...prev.watchlist] }));
      setActiveTab('watchlist');
      notify(`Imported ${result.items.length} watchlist items`, 'success');
    } else if (result.kind === 'inventory') {
      setData((prev) => ({ ...prev, inventory: [...result.items, ...prev.inventory] }));
      setActiveTab('inventory');
      notify(`Imported ${result.items.length} inventory items`, 'success');
    } else {
      setData((prev) => ({ ...prev, sold: [...result.items, ...prev.sold] }));
      setActiveTab('pnl');
      notify(`Imported ${result.items.length} sold records`, 'success');
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        watchlistCount={data.watchlist.length}
        inventoryCount={data.inventory.length}
        staleCount={staleCount}
        soldCount={data.sold.length}
        activeCapital={activeCapital}
        realizedProfit={realizedProfit}
        theme={data.theme}
        onToggleTheme={() =>
          setData((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        onOpenDataModal={() => setDataModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 safe-pb">
        {activeTab === 'evaluator' && (
          <DealEvaluatorTab
            draft={dealDraft}
            onDraftChange={setDealDraft}
            savedEvaluations={data.savedEvaluations}
            onSaveEvaluation={handleSaveEvaluation}
            onDeleteEvaluation={handleDeleteEvaluation}
            onMoveToInventory={handleMoveDealToInventory}
            onNotify={notify}
          />
        )}

        {activeTab === 'watchlist' && (
          <WatchlistTab
            items={data.watchlist}
            cityHint={data.cityHint}
            onCityHintChange={(city) => setData((prev) => ({ ...prev, cityHint: city }))}
            onAdd={addWatchlist}
            onUpdate={updateWatchlist}
            onDelete={deleteWatchlist}
            onSendToEvaluator={handleWatchlistToEvaluator}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryTab
            items={data.inventory}
            onAdd={addInventory}
            onUpdate={updateInventory}
            onDelete={deleteInventory}
            onMarkSold={markSold}
            onNotify={notify}
          />
        )}

        {activeTab === 'pnl' && (
          <SoldPnLTab
            items={data.sold}
            activeCapital={activeCapital}
            sampleCount={sampleCount}
            onDelete={deleteSold}
            onRelist={relistSold}
            onDeleteSamples={deleteSamples}
            onLoadSamples={loadSamples}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} staleCount={staleCount} />

      <DataModal
        open={dataModalOpen}
        onClose={() => setDataModalOpen(false)}
        data={data}
        sampleCount={sampleCount}
        onImportJSON={handleImportJSON}
        onImportCSV={handleImportCSV}
        onDeleteSamples={deleteSamples}
        onLoadSamples={loadSamples}
        onResetAll={resetAll}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
