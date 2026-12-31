import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocaleCode } from '../content';

export type SpeechStatus = 'idle' | 'speaking' | 'paused';

export interface SpeakOptions {
  rate?: number;
  onFallbackNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

export interface SpeechAssistantState {
  status: SpeechStatus;
  activeId: string | null;
  activeLang: LocaleCode | null;
  activeVoiceLabel: string;
  usingFallbackVoice: boolean;
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  speak: (id: string, text: string, lang: LocaleCode, opts?: SpeakOptions) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  replay: () => void;
}

const INDIAN_ENGLISH_HINTS = [
  'neerja',
  'prabhat',
  'heera',
  'ravi',
  'rishi',
  'veena',
  'lekha',
  'aditi',
  'kajal',
  'aria',
  'india',
];

const HINDI_VOICE_HINTS = ['hindi', 'हिन्दी', 'swara', 'madhur', 'hemant', 'kalpana', 'lekha', 'aditi'];
const MARATHI_VOICE_HINTS = ['marathi', 'मराठी', 'aarohi', 'manohar'];

export function prepareTextForSpeech(raw: string): string {
  if (!raw) return '';
  return (
    raw
      // Remove markdown links keeping display label
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
      // Remove bare URLs
      .replace(/https?:\/\/\S+/g, '')
      // Remove fenced code blocks
      .replace(/```[\s\S]*?```/g, ' ')
      // Remove inline code ticks, bold/italic/heading/blockquote chars
      .replace(/[`*_~#>|]/g, ' ')
      // Remove bullet prefixes at line starts
      .replace(/^\s*[-•·]\s+/gm, '')
      // Keep common surveying acronyms smoothly spoken without weird punctuation
      .replace(/\(\s*Generation stopped\s*\)/gi, 'Generation stopped.')
      .replace(/\[Attachment:\s*([^\]]+)\]/gi, 'Attachment $1.')
      // Replace line breaks with natural pauses
      .replace(/\r?\n{2,}/g, '. ')
      .replace(/\r?\n/g, '. ')
      // Collapse repeated punctuation/spaces
      .replace(/\.{2,}/g, '.')
      .replace(/\s+\./g, '.')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

function splitIntoChunks(text: string, maxLen = 175): string[] {
  const clean = prepareTextForSpeech(text);
  if (!clean) return [];

  // Split by sentence terminators including Devanagari danda (।)
  const rawParts = clean.split(/(?<=[.!?।])\s+/u);
  const chunks: string[] = [];
  let current = '';

  for (const raw of rawParts) {
    const part = raw.trim();
    if (!part) continue;
    if ((current + ' ' + part).trim().length <= maxLen) {
      current = current ? `${current} ${part}` : part;
    } else {
      if (current) chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        // Hard-split overly long sentence on commas/spaces
        const subParts = part.split(/(?<=[,;:])\s+/);
        let subCur = '';
        for (const sp of subParts) {
          if ((subCur + ' ' + sp).trim().length <= maxLen) {
            subCur = subCur ? `${subCur} ${sp}` : sp;
          } else {
            if (subCur) chunks.push(subCur);
            if (sp.length <= maxLen) {
              subCur = sp;
            } else {
              // Last-resort word chunking
              const words = sp.split(/\s+/);
              let wCur = '';
              for (const w of words) {
                if ((wCur + ' ' + w).trim().length <= maxLen) {
                  wCur = wCur ? `${wCur} ${w}` : w;
                } else {
                  if (wCur) chunks.push(wCur);
                  wCur = w;
                }
              }
              subCur = wCur;
            }
          }
        }
        current = subCur;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

interface PickedVoice {
  voice: SpeechSynthesisVoice | null;
  uttrLang: string;
  label: string;
  fallback: boolean;
  fallbackMessage?: string;
}

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: LocaleCode
): PickedVoice {
  const norm = (s: string) => (s || '').toLowerCase();

  if (targetLang === 'mr') {
    const exactMr = voices.find((v) => norm(v.lang) === 'mr-in' || norm(v.lang) === 'mr_in');
    if (exactMr) {
      return { voice: exactMr, uttrLang: 'mr-IN', label: 'Marathi (IN)', fallback: false };
    }
    const anyMr = voices.find(
      (v) =>
        norm(v.lang).startsWith('mr') ||
        MARATHI_VOICE_HINTS.some((h) => norm(v.name).includes(h))
    );
    if (anyMr) {
      return { voice: anyMr, uttrLang: anyMr.lang || 'mr-IN', label: 'Marathi', fallback: false };
    }
    // Honest fallback to Hindi voice — never silently pick an English voice for Devanagari Marathi
    const exactHi = voices.find((v) => norm(v.lang) === 'hi-in' || norm(v.lang) === 'hi_in');
    const anyHi =
      exactHi ||
      voices.find(
        (v) =>
          norm(v.lang).startsWith('hi') ||
          HINDI_VOICE_HINTS.some((h) => norm(v.name).includes(h))
      );
    if (anyHi) {
      return {
        voice: anyHi,
        uttrLang: anyHi.lang || 'hi-IN',
        label: 'Hindi voice (Marathi unavailable)',
        fallback: true,
        fallbackMessage:
          'A Marathi voice is not installed on this device. Reading aloud with the closest available Hindi (IN) voice.',
      };
    }
    return {
      voice: null,
      uttrLang: 'mr-IN',
      label: 'Marathi voice unavailable',
      fallback: true,
      fallbackMessage:
        'Marathi and Hindi speech voices are not installed on this device/browser. Please install a Marathi or Hindi voice pack in your device settings to hear Devanagari responses clearly.',
    };
  }

  if (targetLang === 'hi') {
    const exactHi = voices.find((v) => norm(v.lang) === 'hi-in' || norm(v.lang) === 'hi_in');
    if (exactHi) {
      return { voice: exactHi, uttrLang: 'hi-IN', label: 'Hindi (IN)', fallback: false };
    }
    const anyHi = voices.find(
      (v) =>
        norm(v.lang).startsWith('hi') ||
        HINDI_VOICE_HINTS.some((h) => norm(v.name).includes(h))
    );
    if (anyHi) {
      return { voice: anyHi, uttrLang: anyHi.lang || 'hi-IN', label: 'Hindi', fallback: false };
    }
    return {
      voice: null,
      uttrLang: 'hi-IN',
      label: 'Hindi voice unavailable',
      fallback: true,
      fallbackMessage:
        'A Hindi voice is not installed on this device/browser. Please install a Hindi voice pack in your device settings for clear Hindi playback.',
    };
  }

  // English — prefer Indian English (en-IN) first
  const exactEnIn = voices.find((v) => norm(v.lang) === 'en-in' || norm(v.lang) === 'en_in');
  if (exactEnIn) {
    return { voice: exactEnIn, uttrLang: 'en-IN', label: 'English (IN)', fallback: false };
  }
  const hintedEnIn = voices.find(
    (v) =>
      norm(v.lang).startsWith('en') &&
      INDIAN_ENGLISH_HINTS.some((h) => norm(v.name).includes(h))
  );
  if (hintedEnIn) {
    return { voice: hintedEnIn, uttrLang: hintedEnIn.lang || 'en-IN', label: 'English (IN)', fallback: false };
  }
  const anyEn = voices.find((v) => norm(v.lang).startsWith('en'));
  if (anyEn) {
    return {
      voice: anyEn,
      uttrLang: anyEn.lang || 'en-US',
      label: `English (${anyEn.lang})`,
      fallback: false,
    };
  }
  return {
    voice: null,
    uttrLang: 'en-IN',
    label: 'English',
    fallback: false,
  };
}

export function useSpeechAssistant(): SpeechAssistantState {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    supported ? window.speechSynthesis.getVoices() : []
  );
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeLang, setActiveLang] = useState<LocaleCode | null>(null);
  const [activeVoiceLabel, setActiveVoiceLabel] = useState('');
  const [usingFallbackVoice, setUsingFallbackVoice] = useState(false);

  const sessionIdRef = useRef(0);
  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef(0);
  const lastPayloadRef = useRef<{
    id: string;
    text: string;
    lang: LocaleCode;
    opts?: SpeakOptions;
  } | null>(null);
  const pickedRef = useRef<PickedVoice | null>(null);
  const rateRef = useRef(0.92);
  const onErrorRef = useRef<((msg: string) => void) | undefined>(undefined);

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        if (list.length > 0) setVoices(list);
      } catch {
        // ignore browser speech errors
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [supported]);

  const stop = useCallback(() => {
    sessionIdRef.current += 1;
    chunksRef.current = [];
    chunkIndexRef.current = 0;
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setStatus('idle');
    setActiveId(null);
    setActiveLang(null);
    setUsingFallbackVoice(false);
  }, [supported]);

  const speakChunk = useCallback(
    (sessionId: number, idx: number) => {
      if (!supported) return;
      if (sessionId !== sessionIdRef.current) return;
      const chunks = chunksRef.current;
      if (idx >= chunks.length) {
        setStatus('idle');
        setActiveId(null);
        setActiveLang(null);
        return;
      }

      chunkIndexRef.current = idx;
      const utt = new SpeechSynthesisUtterance(chunks[idx]);
      const picked = pickedRef.current;
      if (picked?.voice) utt.voice = picked.voice;
      utt.lang = picked?.uttrLang || 'en-IN';
      utt.rate = rateRef.current;
      utt.pitch = 1.0;

      utt.onend = () => {
        if (sessionId !== sessionIdRef.current) return;
        speakChunk(sessionId, idx + 1);
      };

      utt.onerror = (ev) => {
        if (sessionId !== sessionIdRef.current) return;
        const errCode = (ev as SpeechSynthesisErrorEvent)?.error;
        if (errCode === 'interrupted' || errCode === 'canceled') return;
        setStatus('idle');
        setActiveId(null);
        setActiveLang(null);
        onErrorRef.current?.('Voice playback could not start on this device. Please try again.');
      };

      try {
        window.speechSynthesis.speak(utt);
      } catch {
        if (sessionId === sessionIdRef.current) {
          setStatus('idle');
          setActiveId(null);
          setActiveLang(null);
          onErrorRef.current?.('Voice playback failed in this browser.');
        }
      }
    },
    [supported]
  );

  const speak = useCallback(
    (id: string, text: string, lang: LocaleCode, opts?: SpeakOptions) => {
      if (!supported) {
        opts?.onError?.('Read-aloud voice output is not supported in this browser.');
        return;
      }

      const chunks = splitIntoChunks(text);
      if (chunks.length === 0) {
        opts?.onError?.('No readable text found in this response.');
        return;
      }

      // Stop any ongoing speech cleanly before starting the new queue
      sessionIdRef.current += 1;
      const mySession = sessionIdRef.current;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }

      const liveVoices =
        window.speechSynthesis.getVoices().length > 0
          ? window.speechSynthesis.getVoices()
          : voices;
      const picked = pickBestVoice(liveVoices, lang);

      // Never silently read Hindi/Marathi with a non-Devanagari fallback voice
      if ((lang === 'hi' || lang === 'mr') && !picked.voice) {
        setStatus('idle');
        setActiveId(null);
        setActiveLang(null);
        setUsingFallbackVoice(true);
        setActiveVoiceLabel(picked.label);
        opts?.onFallbackNotice?.(
          picked.fallbackMessage || 'Required Indian language voice is unavailable on this device.'
        );
        return;
      }

      if (picked.fallback && picked.fallbackMessage) {
        opts?.onFallbackNotice?.(picked.fallbackMessage);
      }

      lastPayloadRef.current = { id, text, lang, opts };
      pickedRef.current = picked;
      rateRef.current = Math.min(1.4, Math.max(0.65, opts?.rate ?? 0.92));
      onErrorRef.current = opts?.onError;
      chunksRef.current = chunks;
      chunkIndexRef.current = 0;

      setActiveId(id);
      setActiveLang(lang);
      setActiveVoiceLabel(picked.label);
      setUsingFallbackVoice(picked.fallback);
      setStatus('speaking');

      // Tiny delay after cancel avoids Chrome/Android swallowing the first utterance
      window.setTimeout(() => {
        if (sessionIdRef.current === mySession) {
          speakChunk(mySession, 0);
        }
      }, 40);
    },
    [supported, voices, speakChunk]
  );

  const pause = useCallback(() => {
    if (!supported || status !== 'speaking') return;
    try {
      window.speechSynthesis.pause();
      setStatus('paused');
    } catch {
      stop();
    }
  }, [supported, status, stop]);

  const resume = useCallback(() => {
    if (!supported || status !== 'paused') return;
    try {
      window.speechSynthesis.resume();
      setStatus('speaking');
    } catch {
      // Fallback: re-speak from current chunk if WebView doesn't support resume
      const mySession = sessionIdRef.current;
      setStatus('speaking');
      speakChunk(mySession, chunkIndexRef.current);
    }
  }, [supported, status, speakChunk]);

  const replay = useCallback(() => {
    const last = lastPayloadRef.current;
    if (!last) return;
    speak(last.id, last.text, last.lang, last.opts);
  }, [speak]);

  // Always stop speech when navigating away / unmounting / hiding page
  useEffect(() => {
    const handleUnload = () => {
      if (supported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      sessionIdRef.current += 1;
      handleUnload();
    };
  }, [supported]);

  return {
    status,
    activeId,
    activeLang,
    activeVoiceLabel,
    usingFallbackVoice,
    supported,
    voices,
    speak,
    pause,
    resume,
    stop,
    replay,
  };
}
