import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Phone,
  Shield,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { useApp, type AuthModalMode } from '../../contexts/AppContext';

interface AdminStatusPayload {
  envConfigured: boolean;
  claimed: boolean;
  defaultEmail: string;
}

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInAdmin,
    claimFirstAdmin,
    forgotPassword,
    resetPassword,
  } = useApp();

  const [mode, setMode] = useState<AuthModalMode>(authModalMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetRequestedMsg, setResetRequestedMsg] = useState('');
  const [adminStatus, setAdminStatus] = useState<AdminStatusPayload | null>(null);
  const [claimMode, setClaimMode] = useState(false);
  const [inlineNotice, setInlineNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
    setResetRequestedMsg('');
    setInlineNotice('');
    setShowPassword(false);
    setClaimMode(false);
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (!authModalOpen || mode !== 'admin') return;
    let cancelled = false;
    fetch('/api/auth/admin-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AdminStatusPayload | null) => {
        if (cancelled || !data) return;
        setAdminStatus(data);
        if (!data.claimed && !data.envConfigured) {
          setClaimMode(true);
          if (!email && data.defaultEmail) setEmail(data.defaultEmail);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authModalOpen, mode]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setInlineNotice('');
    try {
      if (mode === 'login') {
        const ok = await signInWithEmail(email, password);
        if (!ok) setInlineNotice('Invalid email or password. Check your typing with the eye icon.');
      } else if (mode === 'signup') {
        await signUpWithEmail({ email, password, displayName, phone });
      } else if (mode === 'admin') {
        if (claimMode) {
          const ok = await claimFirstAdmin({ email, password, displayName: displayName || undefined });
          if (!ok) setInlineNotice('Could not complete initial admin setup. Verify email and 8+ character password.');
        } else {
          const ok = await signInAdmin(email, password);
          if (!ok) {
            setInlineNotice(
              adminStatus?.envConfigured
                ? 'Credentials did not match configured Admin Secrets (ADMIN_EMAIL / ADMIN_PASSWORD) or database admin account.'
                : 'Invalid administrator credentials. If setting up Secrets, use ADMIN_EMAIL and ADMIN_PASSWORD in Settings → Secrets and restart.'
            );
          }
        }
      } else if (mode === 'forgot') {
        if (resetToken.trim()) {
          const ok = await resetPassword({ email, token: resetToken, newPassword: password });
          if (ok) {
            setMode('login');
            setPassword('');
            setResetToken('');
          }
        } else {
          const msg = await forgotPassword(email);
          setResetRequestedMsg(msg);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Account Authentication"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] shadow-2xl dark:shadow-instrument overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 bg-[#EDE3D0] dark:bg-[#050505] border-b border-[#DCCCB4] dark:border-[#242424] text-[#241A12] dark:text-white">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-peg">
              S.R. Associates
            </p>
            <h2 className="font-display text-lg font-bold">
              {mode === 'login' && 'Sign In (Optional for Clients)'}
              {mode === 'signup' && 'Create Optional Account'}
              {mode === 'forgot' && 'Reset Account Password'}
              {mode === 'admin' && (claimMode ? 'First-Run Admin Setup' : 'Administrator Console Login')}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="rounded-lg p-1.5 text-[#614F3D] dark:text-paper/75 hover:bg-[#DCCCB4]/60 dark:hover:bg-paper/10 hover:text-[#241A12] dark:hover:text-white"
            aria-label="Close sign in dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 border-b border-gridline bg-paper text-xs font-semibold">
          {(
            [
              { id: 'login', label: 'Client Sign In' },
              { id: 'signup', label: 'Create Account' },
              { id: 'admin', label: 'Admin Login' },
            ] as Array<{ id: AuthModalMode; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                setResetRequestedMsg('');
                setInlineNotice('');
                setShowPassword(false);
                if (t.id !== 'admin') setClaimMode(false);
              }}
              className={`py-2.5 border-b-2 transition-colors ${
                mode === t.id
                  ? 'border-peg text-peg bg-paper-pure'
                  : 'border-transparent text-ink-muted hover:text-navy'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {mode === 'admin' && adminStatus && (
            <div className="rounded-lg border border-gridline bg-paper px-3 py-2.5 text-[11px] text-navy space-y-1.5">
              {adminStatus.envConfigured ? (
                <p className="flex items-center gap-1.5 font-medium text-contour">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Server Secrets (ADMIN_EMAIL / ADMIN_PASSWORD) connected.
                </p>
              ) : !adminStatus.claimed ? (
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-peg">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    {claimMode
                      ? 'Set your initial Super Admin email & password below (or configure ADMIN_EMAIL & ADMIN_PASSWORD in Secrets).'
                      : 'No admin password saved yet. Claim the first admin account or use Google Sign-In.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setClaimMode((c) => !c);
                      setInlineNotice('');
                    }}
                    className="text-[11px] font-semibold underline text-navy hover:text-peg"
                  >
                    {claimMode ? 'Already claimed? Switch to Admin Sign In' : 'Open First-Run Admin Setup →'}
                  </button>
                </div>
              ) : (
                <p className="text-ink-muted">
                  Sign in with your administrator email &amp; password, or continue with Google ({adminStatus.defaultEmail}).
                </p>
              )}
            </div>
          )}

          {mode !== 'forgot' && !claimMode && (
            <>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg border border-gridline bg-paper hover:border-peg px-4 py-2.5 text-sm font-semibold text-navy transition-colors"
              >
                <span className="font-bold text-peg">G</span>
                Continue with Google
              </button>

              <div className="relative flex items-center justify-center text-[11px] text-ink-subtle">
                <span className="h-px bg-gridline flex-1" />
                <span className="px-3">or use email &amp; password</span>
                <span className="h-px bg-gridline flex-1" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {(mode === 'signup' || (mode === 'admin' && claimMode)) && (
              <div className={`grid grid-cols-1 ${mode === 'signup' ? 'sm:grid-cols-2' : ''} gap-3`}>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-navy mb-1">
                    {mode === 'admin' ? 'Administrator Name' : 'Full Name *'}
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-3" />
                    <input
                      type="text"
                      required={mode === 'signup'}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={mode === 'admin' ? 'S.R. Associates Admin' : 'Your name'}
                      className="w-full rounded-lg border border-gridline bg-paper pl-8 pr-3 py-2 text-sm text-navy"
                    />
                  </div>
                </div>
                {mode === 'signup' && (
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-navy mb-1">
                      Mobile
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-3" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98..."
                        className="w-full rounded-lg border border-gridline bg-paper pl-8 pr-3 py-2 text-sm text-navy"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-navy mb-1">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'admin' ? 'shahidmulani500@gmail.com' : 'name@example.com'}
                  className="w-full rounded-lg border border-gridline bg-paper pl-8 pr-3 py-2 text-sm text-navy"
                />
              </div>
            </div>

            {mode === 'forgot' && resetRequestedMsg && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-navy mb-1">
                  One-Time Reset Code (optional)
                </label>
                <input
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Enter reset code if provided by Super Admin"
                  className="w-full rounded-lg border border-gridline bg-paper px-3 py-2 text-sm text-navy font-mono"
                />
              </div>
            )}

            {(mode !== 'forgot' || resetToken.trim().length > 0) && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-navy mb-1">
                  {mode === 'forgot'
                    ? 'New Password (min 8 chars)'
                    : claimMode
                    ? 'Choose Admin Password (min 8 chars) *'
                    : 'Password *'}
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' || mode === 'forgot' || claimMode ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border border-gridline bg-paper pl-8 pr-10 py-2 text-sm text-navy"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 rounded p-1 text-ink-muted hover:text-navy hover:bg-paper-warm transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {inlineNotice && (
              <p className="rounded-lg border border-peg/40 bg-peg-pale p-2.5 text-xs text-navy leading-relaxed">
                {inlineNotice}
              </p>
            )}

            {resetRequestedMsg && (
              <p className="rounded-lg border border-contour bg-contour-pale p-3 text-xs text-navy leading-relaxed">
                {resetRequestedMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-peg px-4 py-2.5 text-sm font-semibold text-white hover:bg-peg-hover disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'admin' ? (
                <Shield className="w-4 h-4" />
              ) : null}
              {mode === 'login' && 'Sign In'}
              {mode === 'signup' && 'Create Account'}
              {mode === 'admin' && (claimMode ? 'Save Admin & Sign In' : 'Sign In to Admin Console')}
              {mode === 'forgot' && (resetToken.trim() ? 'Save New Password' : 'Request Password Reset')}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-1">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="inline-flex items-center gap-1 text-navy font-semibold hover:text-peg"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="text-ink-muted hover:text-peg font-medium"
              >
                Forgot password?
              </button>
            )}
            <span className="text-[11px] text-ink-subtle">
              Session stays synced across reloads
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
