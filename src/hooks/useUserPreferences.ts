import { useCallback, useEffect, useState } from 'react';

export type TextSizePref = 'compact' | 'standard' | 'large';
export type MotionPref = 'standard' | 'reduced';
export type SidebarStylePref = 'expanded' | 'compact';
export type ImageFitPref = 'contain' | 'cover';

export interface DisplayPreferences {
  textSize: TextSizePref;
  motionMode: MotionPref;
  sidebarStyle: SidebarStylePref;
  imageFit: ImageFitPref;
  autoSlide: boolean;
}

const DEFAULT_DISPLAY_PREFS: DisplayPreferences = {
  textSize: 'standard',
  motionMode: 'standard',
  sidebarStyle: 'expanded',
  imageFit: 'contain',
  autoSlide: true,
};

const STORAGE_EVENT = 'sr:display-prefs-changed';

function getStorageKey(uid?: string | null): string {
  return `sr_display_prefs_${uid || 'guest'}`;
}

export function readDisplayPreferences(uid?: string | null): DisplayPreferences {
  try {
    const raw = localStorage.getItem(getStorageKey(uid));
    if (!raw) {
      const legacyCollapsed = localStorage.getItem('sr_sidebar_collapsed') === 'true';
      return {
        ...DEFAULT_DISPLAY_PREFS,
        sidebarStyle: legacyCollapsed ? 'compact' : 'expanded',
      };
    }
    const parsed = JSON.parse(raw) as Partial<DisplayPreferences>;
    return {
      textSize:
        parsed.textSize === 'compact' || parsed.textSize === 'large'
          ? parsed.textSize
          : 'standard',
      motionMode: parsed.motionMode === 'reduced' ? 'reduced' : 'standard',
      sidebarStyle: parsed.sidebarStyle === 'compact' ? 'compact' : 'expanded',
      imageFit: parsed.imageFit === 'cover' ? 'cover' : 'contain',
      autoSlide: typeof parsed.autoSlide === 'boolean' ? parsed.autoSlide : true,
    };
  } catch {
    return DEFAULT_DISPLAY_PREFS;
  }
}

export function applyDisplayPreferences(prefs: DisplayPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-text-size', prefs.textSize);
  root.setAttribute('data-motion', prefs.motionMode);
  root.setAttribute('data-image-fit', prefs.imageFit);
}

export function useUserDisplayPreferences(uid?: string | null) {
  const [prefs, setPrefs] = useState<DisplayPreferences>(() => readDisplayPreferences(uid));

  useEffect(() => {
    const next = readDisplayPreferences(uid);
    setPrefs(next);
    applyDisplayPreferences(next);
  }, [uid]);

  useEffect(() => {
    const onSync = () => {
      const next = readDisplayPreferences(uid);
      setPrefs(next);
      applyDisplayPreferences(next);
    };
    window.addEventListener(STORAGE_EVENT, onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.removeEventListener(STORAGE_EVENT, onSync);
      window.removeEventListener('storage', onSync);
    };
  }, [uid]);

  const updatePrefs = useCallback(
    (patch: Partial<DisplayPreferences>) => {
      setPrefs((prev) => {
        const next: DisplayPreferences = { ...prev, ...patch };
        try {
          localStorage.setItem(getStorageKey(uid), JSON.stringify(next));
          if (patch.sidebarStyle) {
            localStorage.setItem(
              'sr_sidebar_collapsed',
              String(patch.sidebarStyle === 'compact')
            );
          }
        } catch {
          // ignore storage quota errors
        }
        applyDisplayPreferences(next);
        window.dispatchEvent(new CustomEvent(STORAGE_EVENT));
        return next;
      });
    },
    [uid]
  );

  const resetPrefs = useCallback(() => {
    updatePrefs(DEFAULT_DISPLAY_PREFS);
  }, [updatePrefs]);

  return { prefs, updatePrefs, resetPrefs };
}
