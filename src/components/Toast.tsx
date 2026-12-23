import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 right-4 left-4 md:bottom-5 md:left-auto md:w-96 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? 'border-[var(--emerald-border)] bg-[var(--bg-elevated)] text-[var(--emerald-bright)]'
            : toast.tone === 'warning'
              ? 'border-[var(--amber-border)] bg-[var(--bg-elevated)] text-[var(--amber-bright)]'
              : toast.tone === 'error'
                ? 'border-[var(--rose-border)] bg-[var(--bg-elevated)] text-[var(--rose-bright)]'
                : 'border-[var(--sky-border)] bg-[var(--bg-elevated)] text-[var(--sky)]';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
              ? AlertTriangle
              : toast.tone === 'error'
                ? XCircle
                : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-toast pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-2xl ${toneStyles}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="text-xs font-medium text-[var(--text)] flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
