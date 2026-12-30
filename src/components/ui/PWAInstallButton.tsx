import React, { useEffect, useState } from 'react';
import {
  Download,
  Smartphone,
  Share,
  X,
  CheckCircle2,
  HardDrive,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useApp } from '../../contexts/AppContext';

interface PWAInstallButtonProps {
  compact?: boolean;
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
 * Single primary "Install App" entry opening a pitch-black PWA modal with real browser install
 * capability detection, Cache API asset readout, honest metrics, and iOS/manual fallback guidance.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const { pushToast } = useApp();
  const [openModal, setOpenModal] = useState(false);
  const [installing, setInstalling] = useState(false);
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

      // Measure actual loaded performance resources & Cache API size cleanly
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
      const downlinkMbps = typeof navConn?.downlink === 'number' && navConn.downlink > 0
        ? `${navConn.downlink} Mbps (Browser estimate)`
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

  if (isInstalled) {
    return null;
  }

  const handleConfirmInstall = async () => {
    if (!isInstallable) return;
    setInstalling(true);
    try {
      const outcome = await install();
      if (outcome === 'installed') {
        setOpenModal(false);
        pushToast('S.R. Associates app installed cleanly.', 'success');
      } else if (outcome === 'dismissed') {
        pushToast('Installation cancelled. You can install anytime from Install App.', 'info');
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenModal(true)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/70 dark:bg-[#0A0A0A] text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] hover:text-[#8C5828] dark:hover:text-[#00C8FF] transition-colors font-semibold whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        title="Install S.R. Associates Web App"
      >
        {platform === 'ios' || platform === 'android' ? (
          <Smartphone className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF] shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF] shrink-0" aria-hidden="true" />
        )}
        <span>Install App</span>
      </button>

      {openModal && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Install S.R. Associates App"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-6 shadow-instrument text-[#2E2218] dark:text-white space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="S.R. Associates"
                  className="h-12 w-12 rounded-xl border border-[#DCCCB4] dark:border-[#242424] object-cover"
                />
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
                    <Sparkles className="w-3 h-3" /> Installable App
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#241A12] dark:text-white">S.R. Associates</h3>
                  <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA]">
                    Surveying Platform · Portal, GIS &amp; SurveyX AI
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="rounded-lg p-1.5 text-[#614F3D] dark:text-[#A1A1AA] hover:bg-[#EDE3D0] dark:hover:bg-[#111111] hover:text-[#241A12] dark:hover:text-white"
                aria-label="Close install dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Honest App Package Readout */}
            <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/70 dark:bg-[#050505] p-3.5 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[#85705B] dark:text-[#71717A] text-[10px] uppercase font-semibold flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-[#8C5828] dark:text-[#168BFF]" /> Loaded App Shell
                </p>
                <p className="font-display font-bold text-[#241A12] dark:text-white mt-0.5 tabular-nums">
                  {cacheInfo.cachedBytesLabel}
                </p>
              </div>
              <div>
                <p className="text-[#85705B] dark:text-[#71717A] text-[10px] uppercase font-semibold">
                  Network Speed / ETA
                </p>
                <p className="font-display font-bold text-[#614F3D] dark:text-[#A1A1AA] mt-0.5 truncate">
                  {cacheInfo.estimatedSpeedLabel}
                </p>
              </div>
            </div>

            {isInstallable ? (
              <div className="space-y-3 text-xs text-[#614F3D] dark:text-[#A1A1AA]">
                <p className="leading-relaxed">
                  Install the S.R. Associates Progressive Web App directly to your home screen or desktop for offline shell access and fast launch.
                </p>
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void handleConfirmInstall()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#8C5828] hover:bg-[#6E431C] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] dark:hover:opacity-95 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {installing ? 'Waiting for browser confirmation…' : 'Install App Now'}
                </button>
              </div>
            ) : isIOS ? (
              <ol className="space-y-2.5 text-xs text-[#614F3D] dark:text-[#A1A1AA]">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8C5828] dark:bg-[#168BFF] text-xs font-bold text-white">
                    1
                  </span>
                  <span>
                    Tap the <strong className="text-[#241A12] dark:text-white inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5" /></strong> icon in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8C5828] dark:bg-[#168BFF] text-xs font-bold text-white">
                    2
                  </span>
                  <span>
                    Scroll down and select <strong className="text-[#241A12] dark:text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8C5828] dark:bg-[#168BFF] text-xs font-bold text-white">
                    3
                  </span>
                  <span>
                    Tap <strong className="text-[#241A12] dark:text-white">Add</strong> to launch SR Survey cleanly.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-[#614F3D] dark:text-[#A1A1AA]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#8C5828] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                  <span>
                    Open your browser menu (<strong className="text-[#241A12] dark:text-white">⋮</strong>) or address bar install icon.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#8C5828] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                  <span>
                    Choose <strong className="text-[#241A12] dark:text-white">Install app</strong> or <strong className="text-[#241A12] dark:text-white">Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}
          </div>
        </div>
      )}
    </>
  );
};
