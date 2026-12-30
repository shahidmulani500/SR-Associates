import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
    >
      {toasts.map((t) => {
        const styleClass =
          t.tone === 'success'
            ? 'bg-[#1E5A3E] text-[#FCF8F0] border-[#2A7552] dark:bg-[#0D2E20] dark:text-emerald-100 dark:border-emerald-500/50'
            : t.tone === 'warning'
            ? 'bg-[#8C5828] text-[#FCF8F0] border-[#C48A3A] dark:bg-[#2A1A05] dark:text-amber-100 dark:border-amber-500/60'
            : t.tone === 'error'
            ? 'bg-[#991B1B] text-[#FCF8F0] border-[#DC2626] dark:bg-[#3A0A0A] dark:text-red-100 dark:border-red-500/60'
            : 'bg-[#352416] text-[#FCF8F0] border-[#6E431C] dark:bg-[#111115] dark:text-white dark:border-[#2E2E36]';

        return (
          <div
            key={t.id}
            role={t.tone === 'error' || t.tone === 'warning' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-instrument transition-all backdrop-blur-md ${styleClass}`}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-200 dark:text-emerald-400" />
            ) : t.tone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-200 dark:text-amber-400" />
            ) : t.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-200 dark:text-red-400" />
            ) : (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#F3BE73] dark:text-[#00C8FF]" />
            )}
            <span className="flex-1 leading-relaxed">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="opacity-80 hover:opacity-100 transition-opacity"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
