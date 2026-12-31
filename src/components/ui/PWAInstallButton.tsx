import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Download,
  Smartphone,
  Share,
  X,
  CheckCircle2,
  HardDrive,
  ExternalLink,
  Info,
  AlertCircle,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useApp } from '../../contexts/AppContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'button' | 'card' | 'icon' | 'mini';
  className?: string;
}

interface CacheReadout {
  cachedBytesLabel: string;
  cachedAssetsCount: number;
  estimatedSpeedLabel: string;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Primary "Install App" / "Open App" control with genuine browser install flow:
 * - Already installed (standalone mode): renders "Open App" linking to /app.
 * - Android / Chromium with beforeinstallprompt: triggers the real native prompt directly.
 * - iOS / iPadOS: opens Safari "Add to Home Screen" step-by-step instructions.
 * - Unsupported / embedded preview browsers: gives honest manual steps & native build info.
 * Never fakes installation success.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant = 'button',
  className = '',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isIOSSafari,
    isAndroid,
    isInIframe,
    browserName,
    platform,
    install,
  } = usePWAInstall();
  const { pushToast } = useApp();
  const [openModal, setOpenModal] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'warn';
    text: string;
  } | null>(null);
  const [cacheInfo, setCacheInfo] = useState<CacheReadout>({
    cachedBytesLabel: 'Checking…',
    cachedAssetsCount: 0,
    estimatedSpeedLabel: 'Unavailable',
  });

  useEffect(() => {
    if (!openModal) return;
    let active = true;

    const inspectAppFootprint = async () => {
      let totalBytes = 0;
      let count = 0;

      try {
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        for (const r of resources) {
          if (typeof r.transferSize === 'number' && r.transferSize > 0) {
            totalBytes += r.transferSize;
            count++;
          } else if (typeof r.encodedBodySize === 'number' && r.encodedBodySize > 0) {
            totalBytes += r.encodedBodySize;
            count++;
          }
        }
      } catch {
        // ignore performance API limitations
      }

      const navConn = (navigator as unknown as { connection?: { downlink?: number } }).connection;
      const downlinkMbps =
        typeof navConn?.downlink === 'number' && navConn.downlink > 0
          ? `${navConn.downlink} Mbps`
          : 'Unavailable';

      if (active) {
        setCacheInfo({
          cachedBytesLabel: formatSize(totalBytes),
          cachedAssetsCount: count,
          estimatedSpeedLabel: downlinkMbps,
        });
      }
    };

    void inspectAppFootprint();
    return () => {
      active = false;
    };
  }, [openModal]);

  const triggerNativeInstall = async () => {
    setInstalling(true);
    setStatusMessage(null);
    try {
      const outcome = await install();
      if (outcome === 'installed') {
        setOpenModal(false);
        pushToast('SR Survey installed on your device.', 'success');
      } else if (outcome === 'dismissed') {
        setStatusMessage({
          tone: 'info',
          text: 'Installation cancelled. You can install anytime from this button or your browser menu.',
        });
        pushToast('Installation cancelled.', 'info');
      } else if (outcome === 'error') {
        setStatusMessage({
          tone: 'warn',
          text: 'The browser could not open the install prompt right now. Try installing from the browser menu (⋮).',
        });
        setOpenModal(true);
      } else {
        setStatusMessage({
          tone: 'info',
          text: 'Automatic install prompt is not available in this browser view. Follow the steps below to install.',
        });
        setOpenModal(true);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handlePrimaryClick = () => {
    setStatusMessage(null);
    // On Android / Chromium when the native prompt is ready, trigger it directly for real one-tap install.
    if (isInstallable && !openModal) {
      void triggerNativeInstall();
      return;
    }
    setOpenModal(true);
  };

  // Already running as an installed standalone app → show "Open App" instead of "Install App"
  if (isInstalled) {
    if (variant === 'icon') {
      return (
        <Link
          to="/app"
          title="Open App"
          aria-label="Open SR Survey App"
          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#181411] dark:bg-[#168BFF] text-[#D49B2A] dark:text-white hover:opacity-90 transition-opacity ${className}`}
        >
          <ExternalLink className="w-4 h-4" />
        </Link>
      );
    }
    if (variant === 'mini') {
      return (
        <Link
          to="/app"
          title="Open Installed SR Survey App"
          className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-2.5 py-2 text-[11px] font-bold text-white hover:opacity-90 transition-opacity whitespace-nowrap ${className}`}
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white shrink-0" />
          <span className="truncate">Open App</span>
        </Link>
      );
    }
    if (variant === 'card') {
      return (
        <Link
          to="/app"
          className={`flex items-center justify-between gap-2 rounded-xl bg-[#181411] dark:bg-[#0A0A0A] border border-[#181411] dark:border-[#168BFF]/50 px-2.5 py-2 text-white hover:bg-[#2C241E] dark:hover:border-[#168BFF] transition-colors shadow-sm ${className}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="SR Survey"
              className="h-7 w-7 rounded-lg border border-white/15 object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-[11px] truncate">Open App</p>
              <p className="text-[9px] text-white/70 truncate">Installed</p>
            </div>
          </div>
          <span className="h-6 w-6 shrink-0 rounded-full bg-[#D49B2A] dark:bg-[#168BFF] text-[#181411] dark:text-white flex items-center justify-center">
            <ExternalLink className="w-3 h-3" />
          </span>
        </Link>
      );
    }
    return (
      <Link
        to="/app"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF]/15 text-white dark:text-[#00C8FF] hover:opacity-90 transition-opacity font-semibold whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        title="Open Installed SR Survey App"
      >
        <ExternalLink className="w-3.5 h-3.5 text-[#D49B2A] dark:text-[#00C8FF] shrink-0" aria-hidden="true" />
        <span>Open App</span>
      </Link>
    );
  }

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={installing}
          title="Install SR Survey App"
          aria-label="Install SR Survey App"
          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#181411] dark:bg-[#168BFF] text-[#D49B2A] dark:text-white hover:opacity-90 transition-opacity disabled:opacity-60 ${className}`}
        >
          <Download className="w-4 h-4" />
        </button>
      ) : variant === 'mini' ? (
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={installing}
          title={isInstallable ? 'Install SR Survey App' : 'How to install SR Survey App'}
          className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FDF1E6] dark:bg-[#111111] px-2.5 py-2 text-[11px] font-bold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors whitespace-nowrap disabled:opacity-60 ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF] shrink-0" />
          <span className="truncate">{installing ? 'Wait…' : 'Install'}</span>
        </button>
      ) : variant === 'card' ? (
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={installing}
          className={`w-full text-left flex items-center justify-between gap-2 rounded-xl bg-[#181411] dark:bg-[#0A0A0A] border border-[#181411] dark:border-[#242424] px-2.5 py-2 text-white hover:bg-[#2C241E] dark:hover:border-[#168BFF] transition-colors shadow-sm disabled:opacity-60 ${className}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="SR Survey"
              className="h-7 w-7 rounded-lg border border-white/15 object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-[11px] truncate">
                {installing ? 'Opening…' : 'Install App'}
              </p>
              <p className="text-[9px] text-white/70 truncate">
                {isInstallable
                  ? 'One-tap install'
                  : isIOS
                  ? 'iPhone / iPad'
                  : 'SR Survey'}
              </p>
            </div>
          </div>
          <span className="h-6 w-6 shrink-0 rounded-full bg-[#D49B2A] dark:bg-[#168BFF] text-[#181411] dark:text-white flex items-center justify-center">
            <Download className="w-3.5 h-3.5" />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePrimaryClick}
          disabled={installing}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#0A0A0A] text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] hover:text-[#8C5828] dark:hover:text-[#00C8FF] transition-colors font-semibold whitespace-nowrap disabled:opacity-60 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
          } ${className}`}
          title={isInstallable ? 'Install SR Survey App' : 'How to install SR Survey App'}
        >
          {platform === 'ios' || platform === 'android' ? (
            <Smartphone
              className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Download
              className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF] shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{installing ? 'Opening…' : 'Install App'}</span>
        </button>
      )}

      {openModal && typeof document !== 'undefined' && createPortal(
        <div
          data-no-swipe="true"
          onClick={() => setOpenModal(false)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Install S.R. Associates App"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-5 sm:p-6 shadow-2xl text-[#1C1612] dark:text-white space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="SR Survey"
                  className="h-11 w-11 rounded-xl border border-[#EAD8C5] dark:border-[#242424] object-cover"
                />
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#B47B1B] dark:text-[#00C8FF]">
                    {isIOS ? 'iOS Home Screen App' : isAndroid ? 'Android App Install' : 'Web App Install'}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                    SR Survey
                  </h3>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                    S.R. Associates · Portal, GIS &amp; SurveyX AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#141414] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F] transition-colors"
                aria-label="Close install dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusMessage && (
              <div
                className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                  statusMessage.tone === 'warn'
                    ? 'border-amber-500/40 bg-amber-500/10 text-[#181411] dark:text-amber-200'
                    : 'border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#111111] text-[#6E5A49] dark:text-[#A1A1AA]'
                }`}
              >
                {statusMessage.tone === 'warn' ? (
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                )}
                <span>{statusMessage.text}</span>
              </div>
            )}

            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[#8E7763] dark:text-[#71717A] text-[10px] uppercase font-semibold flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-[#B47B1B] dark:text-[#168BFF]" /> App Shell Size
                </p>
                <p className="font-display font-bold text-[#181411] dark:text-white mt-0.5 tabular-nums">
                  {cacheInfo.cachedBytesLabel}
                </p>
              </div>
              <div>
                <p className="text-[#8E7763] dark:text-[#71717A] text-[10px] uppercase font-semibold">
                  Browser
                </p>
                <p className="font-display font-bold text-[#181411] dark:text-white mt-0.5 truncate">
                  {browserName}
                </p>
              </div>
            </div>

            {isInstallable ? (
              <div className="space-y-3 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                <p className="leading-relaxed">
                  Install SR Survey directly onto your device for full-screen launch, offline static caching, and live backend sync.
                </p>
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void triggerNativeInstall()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] dark:hover:opacity-95 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-[#D49B2A] dark:text-white" />
                  {installing ? 'Waiting for browser confirmation…' : 'Install App Now'}
                </button>
              </div>
            ) : isIOS ? (
              <div className="space-y-3">
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                  iPhone and iPad do not allow automatic one-tap web installation.{' '}
                  {!isIOSSafari && (
                    <strong className="text-[#181411] dark:text-white">
                      Open this link in Safari first, then follow these steps:
                    </strong>
                  )}
                </p>
                <ol className="space-y-2.5 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#181411] dark:bg-[#168BFF] text-xs font-bold text-[#D49B2A] dark:text-white">
                      1
                    </span>
                    <span>
                      Tap the{' '}
                      <strong className="text-[#181411] dark:text-white inline-flex items-center gap-1">
                        Share <Share className="w-3.5 h-3.5" />
                      </strong>{' '}
                      button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#181411] dark:bg-[#168BFF] text-xs font-bold text-[#D49B2A] dark:text-white">
                      2
                    </span>
                    <span>
                      Scroll down and select{' '}
                      <strong className="text-[#181411] dark:text-white">Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#181411] dark:bg-[#168BFF] text-xs font-bold text-[#D49B2A] dark:text-white">
                      3
                    </span>
                    <span>
                      Tap <strong className="text-[#181411] dark:text-white">Add</strong> to place SR Survey on your home screen.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                {isInIframe && (
                  <p className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] p-2.5 text-[#181411] dark:text-white leading-relaxed">
                    Browser install prompts are blocked inside preview frames. Open the live website directly in Chrome, Edge, or Safari to install.
                  </p>
                )}
                <ol className="space-y-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                    <span>
                      Open the <strong className="text-[#181411] dark:text-white">{browserName}</strong> menu (<strong className="text-[#181411] dark:text-white">⋮</strong>) or click the install icon in the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                    <span>
                      Choose <strong className="text-[#181411] dark:text-white">Install app</strong> or{' '}
                      <strong className="text-[#181411] dark:text-white">Add to Home screen</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            )}

            <div className="pt-2 border-t border-[#EAD8C5] dark:border-[#242424] flex items-center justify-between gap-2 text-[11px] text-[#8E7763] dark:text-[#71717A]">
              <span>Full-feature web app synced live</span>
              <Link
                to="/app"
                onClick={() => setOpenModal(false)}
                className="font-bold text-[#B47B1B] dark:text-[#00C8FF] hover:underline whitespace-nowrap"
              >
                Open App View →
              </Link>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
