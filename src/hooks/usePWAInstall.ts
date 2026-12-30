import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallOutcome = 'installed' | 'dismissed' | 'unavailable' | 'error';

export type InstallPlatform = 'android' | 'ios' | 'desktop';

// Capture `beforeinstallprompt` globally as early as possible so fast Android loads never miss it.
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalInstalled = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function checkStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const nav = window.navigator as unknown as { standalone?: boolean };
    if (nav.standalone === true) return true;
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
  } catch {
    // ignore matchMedia errors
  }
  return false;
}

if (typeof window !== 'undefined') {
  globalInstalled = checkStandaloneMode();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalInstalled = true;
    globalDeferredPrompt = null;
    notifyListeners();
  });

  try {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onMqChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        globalInstalled = true;
        globalDeferredPrompt = null;
        notifyListeners();
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMqChange);
    }
  } catch {
    // ignore
  }
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isIOSSafari: false,
      isAndroid: false,
      isInIframe: false,
      platform: 'desktop' as InstallPlatform,
      browserName: 'Browser',
    };
  }
  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(uaLower) || isIPadOS;
  const isAndroid = /android/.test(uaLower);
  const isEdge = /edg\//.test(uaLower) || /edga\//.test(uaLower) || /edgios\//.test(uaLower);
  const isSamsung = /samsungbrowser\//.test(uaLower);
  const isFirefox = /firefox\//.test(uaLower) || /fxios\//.test(uaLower);
  const isChrome = /chrome\//.test(uaLower) || /crios\//.test(uaLower);
  const isIOSSafari = isIOS && /safari\//.test(uaLower) && !/crios|fxios|edgios|opios/.test(uaLower);

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  let browserName = 'Browser';
  if (isSamsung) browserName = 'Samsung Internet';
  else if (isEdge) browserName = 'Microsoft Edge';
  else if (isChrome) browserName = 'Chrome';
  else if (isFirefox) browserName = 'Firefox';
  else if (isIOSSafari || /safari\//.test(uaLower)) browserName = 'Safari';

  const platform: InstallPlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  return { isIOS, isIOSSafari, isAndroid, isInIframe, platform, browserName };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    globalInstalled || checkStandaloneMode()
  );
  const [env] = useState(() => detectEnvironment());

  useEffect(() => {
    const sync = () => {
      setDeferredPrompt(globalDeferredPrompt);
      setIsInstalled(globalInstalled || checkStandaloneMode());
    };
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const install = useCallback(async (): Promise<InstallOutcome> => {
    const promptEvent = globalDeferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // A BeforeInstallPromptEvent can only be used once.
      globalDeferredPrompt = null;
      if (outcome === 'accepted') {
        globalInstalled = true;
        notifyListeners();
        return 'installed';
      }
      notifyListeners();
      return 'dismissed';
    } catch {
      globalDeferredPrompt = null;
      notifyListeners();
      return 'error';
    }
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIOS: env.isIOS,
    isIOSSafari: env.isIOSSafari,
    isAndroid: env.isAndroid,
    isInIframe: env.isInIframe,
    browserName: env.browserName,
    platform: env.platform,
    install,
  };
}
