import { useCallback, useEffect, useState } from 'react';

export type TextSizePref = 'compact' | 'standard' | 'large';
export type MotionPref = 'standard' | 'reduced';
export type SidebarStylePref = 'expanded' | 'compact';
export type ImageFitPref = 'contain' | 'cover';
export type AiLanguagePref = 'match' | 'en' | 'hi' | 'mr';

export interface DisplayPreferences {
  textSize: TextSizePref;
  motionMode: MotionPref;
  sidebarStyle: SidebarStylePref;
  imageFit: ImageFitPref;
  autoSlide: boolean;
  aiLanguage: AiLanguagePref;
  voiceLanguage: AiLanguagePref;
  speechRate: number;
  autoSpeakAi: boolean;
  accentColor: string;
  iconColor: string;
}

export const THEME_COLOR_PRESETS = [
  { id: 'default', label: 'Theme Default', value: '' },
  { id: 'blue', label: 'Blue', value: '#168BFF' },
  { id: 'teal', label: 'Teal', value: '#0D9488' },
  { id: 'green', label: 'Green', value: '#16A34A' },
  { id: 'purple', label: 'Purple', value: '#7C3AED' },
  { id: 'orange', label: 'Orange', value: '#EA580C' },
  { id: 'red', label: 'Red', value: '#DC2626' },
] as const;

const DEFAULT_DISPLAY_PREFS: DisplayPreferences = {
  textSize: 'standard',
  motionMode: 'standard',
  sidebarStyle: 'expanded',
  imageFit: 'cover',
  autoSlide: true,
  aiLanguage: 'match',
  voiceLanguage: 'match',
  speechRate: 0.92,
  autoSpeakAi: false,
  accentColor: '',
  iconColor: '',
};

const STORAGE_EVENT = 'sr:display-prefs-changed';

function getStorageKey(uid?: string | null): string {
  return `sr_display_prefs_${uid || 'guest'}`;
}

function normalizeAiLang(val: unknown): AiLanguagePref {
  return val === 'en' || val === 'hi' || val === 'mr' ? val : 'match';
}

function normalizeHex(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : '';
}

function getRelativeLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getAccessibleOnColor(hex: string): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return '#FFFFFF';
  return getRelativeLuminance(hex) > 0.48 ? '#14100D' : '#FFFFFF';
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
    const rawRate = typeof parsed.speechRate === 'number' ? parsed.speechRate : 0.92;
    return {
      textSize:
        parsed.textSize === 'compact' || parsed.textSize === 'large'
          ? parsed.textSize
          : 'standard',
      motionMode: parsed.motionMode === 'reduced' ? 'reduced' : 'standard',
      sidebarStyle: parsed.sidebarStyle === 'compact' ? 'compact' : 'expanded',
      imageFit: parsed.imageFit === 'contain' ? 'contain' : 'cover',
      autoSlide: typeof parsed.autoSlide === 'boolean' ? parsed.autoSlide : true,
      aiLanguage: normalizeAiLang(parsed.aiLanguage),
      voiceLanguage: normalizeAiLang(parsed.voiceLanguage),
      speechRate: Math.min(1.25, Math.max(0.75, rawRate)),
      autoSpeakAi: typeof parsed.autoSpeakAi === 'boolean' ? parsed.autoSpeakAi : false,
      accentColor: normalizeHex(parsed.accentColor),
      iconColor: normalizeHex(parsed.iconColor),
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

  if (prefs.accentColor) {
    root.setAttribute('data-custom-accent', 'true');
    root.style.setProperty('--sr-user-accent', prefs.accentColor);
    root.style.setProperty('--sr-user-accent-contrast', getAccessibleOnColor(prefs.accentColor));
    root.style.setProperty('--accent-peg', prefs.accentColor);
    root.style.setProperty('--accent-contour', prefs.accentColor);
  } else {
    root.removeAttribute('data-custom-accent');
    root.style.removeProperty('--sr-user-accent');
    root.style.removeProperty('--sr-user-accent-contrast');
    root.style.removeProperty('--accent-peg');
    root.style.removeProperty('--accent-contour');
  }

  if (prefs.iconColor) {
    root.setAttribute('data-custom-icon-color', 'true');
    root.style.setProperty('--sr-user-icon-color', prefs.iconColor);
  } else {
    root.removeAttribute('data-custom-icon-color');
    root.style.removeProperty('--sr-user-icon-color');
  }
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
