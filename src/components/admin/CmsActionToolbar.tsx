import React, { useState } from 'react';
import { Check, Eye, EyeOff, History, Loader2, RotateCcw, Save } from 'lucide-react';
import type { ControlModuleKey } from '../../types/cmsControl';
import { RevisionHistoryModal } from './RevisionHistoryModal';

interface CmsActionToolbarProps {
  title: string;
  subtitle: string;
  moduleKey: ControlModuleKey;
  visibleToggle?: { value: boolean; onToggle: () => void };
  savingDraft: boolean;
  publishing: boolean;
  onSaveDraft: () => void;
  onPublish: () => void;
  onCancel: () => void;
  onResetDefault: () => void;
  onRestored: () => void;
}

export const CmsActionToolbar: React.FC<CmsActionToolbarProps> = ({
  title,
  subtitle,
  moduleKey,
  visibleToggle,
  savingDraft,
  publishing,
  onSaveDraft,
  onPublish,
  onCancel,
  onResetDefault,
  onRestored,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">{title}</h2>
            {visibleToggle && (
              <button
                type="button"
                onClick={visibleToggle.onToggle}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  visibleToggle.value
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {visibleToggle.value ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                {visibleToggle.value ? 'Visible' : 'Hidden'}
              </button>
            )}
          </div>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
          >
            <History className="w-3.5 h-3.5" /> History
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#6E5A49] dark:text-[#CBD5E1]"
          >
            Cancel
          </button>
          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Reset defaults?</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetDefault();
                }}
                className="rounded-lg bg-amber-600 px-2 py-1 text-[11px] font-bold text-white"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2 py-1 text-[11px]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
          <button
            type="button"
            disabled={savingDraft || publishing}
            onClick={onSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#181411]/20 dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#111A2B] px-3.5 py-2 text-xs font-bold text-[#181411] dark:text-[#38BDF8]"
          >
            {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={savingDraft || publishing}
            onClick={onPublish}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white shadow-sm"
          >
            {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
            Publish Live
          </button>
        </div>
      </div>

      <RevisionHistoryModal
        open={historyOpen}
        moduleKey={moduleKey}
        title={`${title} — Revision History`}
        onClose={() => setHistoryOpen(false)}
        onRestored={onRestored}
      />
    </>
  );
};
