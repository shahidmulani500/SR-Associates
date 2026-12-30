import React, { useState } from 'react';
import { ShieldAlert, Lock, Download, Trash2, CheckCircle2, Loader2, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { auth } from '../../lib/firebase';

type ResetScope = 'demo_data' | 'pending_requests' | 'temp_schedules';

interface PreviewItem {
  table: string;
  id: number;
  label: string;
}

interface ResetPreviewPayload {
  scope: ResetScope;
  items: PreviewItem[];
}

const SCOPES: Array<{ id: ResetScope; title: string; desc: string }> = [
  {
    id: 'demo_data',
    title: 'Clear Demo / Test Records Only',
    desc: 'Deletes only records explicitly tagged isDemo=true (never approved quotations, real clients, or active non-demo projects).',
  },
  {
    id: 'pending_requests',
    title: 'Clear Unprocessed Pending Requests',
    desc: 'Deletes survey requests still in "pending" status before project conversion.',
  },
  {
    id: 'temp_schedules',
    title: 'Clear Temporary / Cancelled Schedules',
    desc: 'Deletes site visit schedule entries in "scheduled" or "cancelled" status.',
  },
];

export const ResetManagementPanel: React.FC<{ onResetDone: () => void }> = ({ onResetDone }) => {
  const { isSuperAdmin, profile, reauthSuperAdmin, pushToast } = useApp();

  const [scope, setScope] = useState<ResetScope>('demo_data');
  const [preview, setPreview] = useState<ResetPreviewPayload | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [passwordInput, setPasswordInput] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const [typedPhrase, setTypedPhrase] = useState('');
  const [finalChecked, setFinalChecked] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [resultCount, setResultCount] = useState<number | null>(null);

  if (!isSuperAdmin) {
    return (
      <div className="rounded-xl border border-peg bg-peg-pale p-6 text-sm text-navy flex items-start gap-3">
        <Lock className="w-5 h-5 text-peg shrink-0 mt-0.5" />
        <div>
          <h3 className="font-display font-bold">Super Admin Authorization Required</h3>
          <p className="text-xs text-ink-muted mt-1">
            Protected Reset Management is restricted exclusively to the verified Super Admin account.
          </p>
        </div>
      </div>
    );
  }

  const handleInspect = async () => {
    setLoadingPreview(true);
    setResultCount(null);
    setTypedPhrase('');
    setFinalChecked(false);
    setResetToken('');
    try {
      const p = await apiFetch<ResetPreviewPayload>(
        `/api/admin/reset/preview?scope=${encodeURIComponent(scope)}`
      );
      setPreview(p);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not inspect records.', 'error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleBackupDownload = () => {
    if (!preview || preview.items.length === 0) return;
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), ...preview }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SR_Associates_PreReset_Backup_${preview.scope}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Pre-reset JSON backup downloaded.', 'success');
  };

  const handleVerifyWithPassword = async () => {
    if (!passwordInput.trim()) {
      pushToast('Enter your Super Admin password first.', 'error');
      return;
    }
    setVerifying(true);
    try {
      const res = await apiFetch<{ ok: boolean; resetToken: string }>(
        '/api/admin/reset/verify-password',
        {
          method: 'POST',
          body: JSON.stringify({ password: passwordInput }),
        }
      );
      setResetToken(res.resetToken);
      setPasswordInput('');
      pushToast('Password verified — short-lived reset authorization issued.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Password verification failed.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyWithGoogle = async () => {
    setVerifying(true);
    try {
      const ok = await reauthSuperAdmin();
      if (!ok || !auth.currentUser) return;
      const idToken = await auth.currentUser.getIdToken(true);
      const res = await apiFetch<{ ok: boolean; resetToken: string }>(
        '/api/admin/reset/verify-password',
        {
          method: 'POST',
          body: JSON.stringify({ idToken }),
        }
      );
      setResetToken(res.resetToken);
      pushToast('Google identity verified — reset authorization issued.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Google verification failed.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  const canExecute =
    Boolean(resetToken) &&
    preview !== null &&
    preview.items.length > 0 &&
    typedPhrase.trim() === 'RESET PROJECT DATA' &&
    finalChecked &&
    !executing;

  const handleExecute = async () => {
    if (!canExecute || !preview) return;
    setExecuting(true);
    try {
      const res = await apiFetch<{ ok: boolean; deletedCount: number }>(
        '/api/admin/reset/execute',
        {
          method: 'POST',
          body: JSON.stringify({
            resetToken,
            confirmationPhrase: typedPhrase.trim(),
            scope: preview.scope,
          }),
        }
      );
      setResultCount(res.deletedCount);
      setPreview(null);
      setTypedPhrase('');
      setFinalChecked(false);
      setResetToken('');
      pushToast(`Removed ${res.deletedCount} records and logged immutable audit trail.`, 'success');
      onResetDone();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Controlled reset failed.', 'error');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="rounded-xl border border-peg bg-peg-pale/50 p-5 flex gap-3 items-start">
        <ShieldAlert className="w-6 h-6 text-peg shrink-0 mt-0.5" />
        <div className="text-xs text-navy space-y-1">
          <h2 className="font-display text-base font-bold">Protected Two-Step Super Admin Reset</h2>
          <p className="text-ink-muted leading-relaxed">
            Real client accounts, active non-demo projects, approved quotations, verified survey documents, company settings, and audit logs are <strong>permanently protected</strong> and cannot be wiped by this tool.
          </p>
        </div>
      </div>

      {/* Step 1: Select Controlled Scope */}
      <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
        <p className="font-display text-xs font-bold uppercase tracking-wider text-navy">
          Step 1 — Select Controlled Scope
        </p>
        <div className="space-y-2">
          {SCOPES.map((s) => (
            <label
              key={s.id}
              className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer text-xs ${
                scope === s.id ? 'border-peg bg-peg-pale/40' : 'border-gridline bg-paper'
              }`}
            >
              <input
                type="radio"
                name="resetScope"
                checked={scope === s.id}
                onChange={() => {
                  setScope(s.id);
                  setPreview(null);
                  setResetToken('');
                }}
                className="mt-0.5 accent-peg"
              />
              <div>
                <p className="font-bold text-navy">{s.title}</p>
                <p className="text-ink-muted mt-0.5">{s.desc}</p>
              </div>
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void handleInspect()}
          disabled={loadingPreview}
          className="inline-flex items-center gap-2 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
        >
          {loadingPreview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Preview Affected PostgreSQL Records
        </button>
      </div>

      {/* Step 2: Preview Exact Records + JSON Backup */}
      {preview && (
        <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-navy">
              Step 2 — Affected Records ({preview.items.length})
            </p>
            {preview.items.length > 0 && (
              <button
                type="button"
                onClick={handleBackupDownload}
                className="inline-flex items-center gap-1.5 rounded border border-contour px-3 py-1.5 text-xs font-semibold text-contour hover:bg-contour hover:text-white"
              >
                <Download className="w-3.5 h-3.5" /> Download JSON Backup
              </button>
            )}
          </div>
          {preview.items.length === 0 ? (
            <p className="text-xs text-contour font-medium">
              No records match this reset scope. Nothing will be deleted.
            </p>
          ) : (
            <ul className="max-h-48 overflow-y-auto divide-y divide-gridline border border-gridline rounded-lg text-xs">
              {preview.items.map((item) => (
                <li key={`${item.table}_${item.id}`} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy">{item.label}</span>
                  <span className="text-[10px] font-mono text-ink-subtle">
                    {item.table} #{item.id}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Step 3: Password / Google Re-Authentication + Exact Confirmation Phrase */}
      {preview && preview.items.length > 0 && (
        <div className="rounded-xl border border-peg bg-paper-pure p-5 shadow-sheet space-y-4">
          <p className="font-display text-xs font-bold uppercase tracking-wider text-peg">
            Step 3 — Re-Authenticate &amp; Confirm
          </p>

          <div className="space-y-3">
            {profile?.hasPassword && !resetToken && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[220px]">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter Super Admin password"
                    className="w-full rounded-md border border-gridline bg-paper pl-3 pr-9 py-2 text-xs text-navy"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    title={showResetPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1.5 rounded p-1 text-ink-muted hover:text-navy"
                  >
                    {showResetPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleVerifyWithPassword()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
                >
                  {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                  Verify Password
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleVerifyWithGoogle()}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold ${
                  resetToken
                    ? 'bg-contour text-white'
                    : 'border border-navy bg-paper text-navy hover:bg-paper-warm'
                }`}
              >
                {resetToken ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                {resetToken ? 'Super Admin Identity Verified (Token Active 5 min)' : 'Verify with Google Re-Auth'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Type <code className="rounded bg-paper-warm px-1.5 py-0.5 font-mono text-peg">RESET PROJECT DATA</code> to unlock deletion:
            </label>
            <input
              value={typedPhrase}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder="RESET PROJECT DATA"
              className="w-full max-w-sm rounded-md border border-gridline bg-paper px-3 py-2 text-sm font-mono text-navy"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-navy cursor-pointer">
            <input
              type="checkbox"
              checked={finalChecked}
              onChange={(e) => setFinalChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-peg"
            />
            <span>
              I confirm that I have reviewed the {preview.items.length} record(s) listed above and understand this action will be permanently logged in the database audit trail.
            </span>
          </label>

          <button
            type="button"
            disabled={!canExecute}
            onClick={() => void handleExecute()}
            className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-2.5 text-xs font-bold text-white hover:bg-peg-hover disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {executing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Execute Controlled Reset ({preview.items.length} Records)
          </button>
        </div>
      )}

      {resultCount !== null && (
        <div className="rounded-lg border border-contour bg-contour-pale p-4 text-xs text-navy flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-contour" />
          <span>Controlled reset completed: {resultCount} records deleted and logged permanently.</span>
        </div>
      )}
    </div>
  );
};
