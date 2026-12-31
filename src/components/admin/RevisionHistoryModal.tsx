import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { History, Loader2, RotateCcw, X } from 'lucide-react';
import {
  fetchModuleRevisions,
  restoreRevision,
} from '../../lib/websiteControlCentre';
import type { CmsRevisionEntry, ControlModuleKey } from '../../types/cmsControl';
import { useApp } from '../../contexts/AppContext';

interface RevisionHistoryModalProps {
  open: boolean;
  moduleKey?: ControlModuleKey;
  title?: string;
  onClose: () => void;
  onRestored?: () => void;
}

export const RevisionHistoryModal: React.FC<RevisionHistoryModalProps> = ({
  open,
  moduleKey,
  title = 'Version & Revision History',
  onClose,
  onRestored,
}) => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<CmsRevisionEntry[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchModuleRevisions(moduleKey);
      setRevisions(list);
    } finally {
      setLoading(false);
    }
  }, [moduleKey]);

  useEffect(() => {
    if (open) {
      void load();
    }
  }, [open, load]);

  const handleRestore = async (entry: CmsRevisionEntry, publishNow: boolean) => {
    setRestoringId(entry.id);
    try {
      await restoreRevision(entry, publishNow);
      pushToast(
        publishNow
          ? `Restored v${entry.version} and published live.`
          : `Restored v${entry.version} into draft.`,
        'success'
      );
      onRestored?.();
      onClose();
    } catch (err) {
      pushToast((err as Error).message || 'Could not restore revision.', 'error');
    } finally {
      setRestoringId(null);
    }
  };

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10060] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-[#B47B1B] dark:text-[#38BDF8]" />
            <div>
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                {title}
              </h3>
              <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                Restore any previously saved draft or published snapshot cleanly.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Revision History"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] text-[#181411] dark:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading snapshots…
            </div>
          ) : revisions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#EAD8C5] dark:border-[#242424] p-8 text-center text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
              No saved revisions found yet for this section. Save a draft or publish changes to record a restore point.
            </div>
          ) : (
            revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] px-4 py-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-[#181411] dark:text-white tabular-nums">
                    v{rev.version} · {rev.moduleKey} · {rev.action.replace('_', ' ')}
                  </p>
                  <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] truncate">
                    {rev.note || 'Snapshot'} · {rev.actorEmail || 'Admin'}{' '}
                    {rev.createdAtIso ? `· ${new Date(rev.createdAtIso).toLocaleString()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={restoringId === rev.id}
                    onClick={() => void handleRestore(rev, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-2.5 py-1.5 text-[11px] font-semibold text-[#181411] dark:text-white hover:bg-[#FFF9F2] dark:hover:bg-[#1A1A1A]"
                  >
                    <RotateCcw className="w-3 h-3" /> Load Draft
                  </button>
                  <button
                    type="button"
                    disabled={restoringId === rev.id}
                    onClick={() => void handleRestore(rev, true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-2.5 py-1.5 text-[11px] font-bold text-white"
                  >
                    {restoringId === rev.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                    Restore &amp; Publish
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
