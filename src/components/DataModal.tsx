import {
  AlertTriangle,
  Download,
  FileJson,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { FlipFlowData } from '../types';
import {
  exportInventoryCSV,
  exportJSON,
  exportSoldCSV,
  exportWatchlistCSV,
  parseImportedCSV,
  parseImportedJSON,
} from '../lib/storage';
import type { CSVImportResult } from '../lib/storage';
import { Modal } from './Modal';

interface DataModalProps {
  open: boolean;
  onClose: () => void;
  data: FlipFlowData;
  sampleCount: number;
  onImportJSON: (data: FlipFlowData, mode: 'replace' | 'merge') => void;
  onImportCSV: (result: CSVImportResult) => void;
  onDeleteSamples: () => void;
  onLoadSamples: () => void;
  onResetAll: () => void;
}

export function DataModal({
  open,
  onClose,
  data,
  sampleCount,
  onImportJSON,
  onImportCSV,
  onDeleteSamples,
  onLoadSamples,
  onResetAll,
}: DataModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{')) {
        const parsed = parseImportedJSON(text);
        onImportJSON(parsed, importMode);
        onClose();
      } else {
        const csvResult = parseImportedCSV(text);
        onImportCSV(csvResult);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setError(null);
        setConfirmReset(false);
        onClose();
      }}
      title="Data Backup, Export & Import"
      subtitle="All data lives locally in your browser's localStorage — zero servers."
    >
      <div className="space-y-5">
        {/* Snapshot */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[var(--text)]">
              {data.watchlist.length}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">Watchlist</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[var(--text)]">
              {data.inventory.length}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">Active Stock</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-input)] border border-[var(--border)] p-2.5">
            <div className="font-mono-num text-lg font-bold text-[var(--text)]">
              {data.sold.length}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">Sold Flips</div>
          </div>
        </div>

        {/* Export section */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Export
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportJSON(data)}
              className="btn btn-primary py-2.5 px-3 text-xs sm:col-span-2"
            >
              <FileJson className="h-4 w-4" />
              <span>Export Full Backup (JSON)</span>
              <Download className="h-3.5 w-3.5 ml-auto opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => exportWatchlistCSV(data.watchlist)}
              className="btn btn-secondary py-2 px-3 text-xs justify-between"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--sky)]" />
                Watchlist CSV
              </span>
              <Download className="h-3.5 w-3.5 opacity-60" />
            </button>
            <button
              type="button"
              onClick={() => exportInventoryCSV(data.inventory)}
              className="btn btn-secondary py-2 px-3 text-xs justify-between"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--emerald-bright)]" />
                Inventory CSV
              </span>
              <Download className="h-3.5 w-3.5 opacity-60" />
            </button>
            <button
              type="button"
              onClick={() => exportSoldCSV(data.sold)}
              className="btn btn-secondary py-2 px-3 text-xs justify-between sm:col-span-2"
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--amber-bright)]" />
                Sold &amp; P&amp;L Ledger CSV
              </span>
              <Download className="h-3.5 w-3.5 opacity-60" />
            </button>
          </div>
        </div>

        {/* Import section */}
        <div className="pt-4 border-t border-[var(--border)]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Import JSON or CSV
          </h3>
          <div className="flex items-center gap-2 mb-2.5 text-xs">
            <span className="text-[var(--text-muted)]">JSON mode:</span>
            <button
              type="button"
              onClick={() => setImportMode('merge')}
              className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                importMode === 'merge'
                  ? 'border-[var(--emerald-border)] bg-[var(--emerald-bg)] text-[var(--emerald-bright)]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              Merge
            </button>
            <button
              type="button"
              onClick={() => setImportMode('replace')}
              className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                importMode === 'replace'
                  ? 'border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--amber-bright)]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              Replace All
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn btn-secondary w-full py-2.5 text-xs border-dashed"
          >
            <Upload className="h-4 w-4 text-[var(--sky)]" />
            <span>Choose .json or .csv file to import</span>
          </button>
          <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
            CSV imports auto-detect Watchlist, Active Inventory, or Sold ledger by header columns.
          </p>
          {error && (
            <div className="mt-2 rounded-lg border border-[var(--rose-border)] bg-[var(--rose-bg)] px-3 py-2 text-xs text-[var(--rose-bright)] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Sample data & reset */}
        <div className="pt-4 border-t border-[var(--border)] space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Workspace Controls
          </h3>
          <div className="flex flex-wrap gap-2">
            {sampleCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteSamples();
                  onClose();
                }}
                className="btn btn-danger flex-1 py-2 px-3 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Sample Data ({sampleCount})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onLoadSamples();
                  onClose();
                }}
                className="btn btn-secondary flex-1 py-2 px-3 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Load Sample Entries</span>
              </button>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="btn btn-ghost py-2 px-3 text-xs text-[var(--rose-bright)]"
              >
                Wipe All Data
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  onClose();
                }}
                className="btn btn-danger py-2 px-3 text-xs"
              >
                Confirm Wipe Everything
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
