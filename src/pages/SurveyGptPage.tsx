import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Paperclip,
  Mic,
  MicOff,
  Volume2,
  ShieldAlert,
  Languages,
  Plus,
  MessageSquare,
  X,
  Loader2,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Square,
  Pause,
  Play,
  ArrowDown,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiFetch } from '../lib/api';
import { parseGisFile } from '../lib/gisParser';
import { translateContentCached } from '../lib/translationCache';
import { useSpeechAssistant } from '../hooks/useSpeechAssistant';
import { useUserDisplayPreferences } from '../hooks/useUserPreferences';
import { CleanAiMessage } from '../components/ui/CleanAiMessage';
import { SiteDocumentAnalysisPanel } from '../components/ai/SiteDocumentAnalysisPanel';
import {
  AGENT_METADATA,
  type AgentId,
  type AiMessage,
} from '../types/platform';
import type { LocaleCode } from '../content';

const AGENT_ORDER: AgentId[] = [
  'orchestrator',
  'client_support',
  'quotation',
  'gis_analysis',
  'document',
  'project_manager',
];

const QUICK_PROMPTS: Array<{ label: string; agent: AgentId; text: string }> = [
  {
    label: 'Documents needed for boundary survey',
    agent: 'client_support',
    text: 'What documents and site preparation do I need before a boundary measurement survey?',
  },
  {
    label: 'Draft quotation checklist',
    agent: 'quotation',
    text: 'Prepare a draft quotation checklist for a 20 guntha boundary and contour survey near Daund, Pune.',
  },
  {
    label: 'Trimble R12i vs Leica TS10',
    agent: 'gis_analysis',
    text: 'When should we use Trimble GPS R12i versus Leica Total Station 10 for a layout marking job?',
  },
  {
    label: 'Check project / request status',
    agent: 'project_manager',
    text: 'Give me a concise status summary of my current surveying projects and next steps.',
  },
];

interface SqlConversation {
  id: number;
  title: string;
  activeAgent: string;
}

interface AttachmentPayload {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textExcerpt?: string;
}

interface LocalMessage extends AiMessage {
  dbId?: number;
  latencyMs?: number;
  firstTokenMs?: number;
  cached?: boolean;
  streaming?: boolean;
  coordinatedAgents?: string[];
  routingReason?: string;
  originalLang?: LocaleCode;
  activeViewLang?: LocaleCode;
  translating?: boolean;
  translationError?: string;
}

const AI_LANG_OPTIONS: Array<{ code: LocaleCode; label: string; shortLabel: string }> = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
  { code: 'hi', label: 'हिन्दी', shortLabel: 'हिन्दी' },
  { code: 'mr', label: 'मराठी', shortLabel: 'मराठी' },
];

const GUEST_CHAT_KEY = 'sr_guest_surveygpt_msgs';
const SESSION_AI_LANG_KEY = 'sr_surveyx_ai_lang';
export const GUEST_VERIFIED_CTX_KEY = 'sr_guest_verified_ctx';

export const SurveyGptPage: React.FC = () => {
  const { user, profile, businessSettings, locale, pushToast, openAuthModal } = useApp();
  const { prefs, updatePrefs } = useUserDisplayPreferences(user?.uid);
  const speech = useSpeechAssistant();

  const [aiLang, setAiLang] = useState<LocaleCode>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_AI_LANG_KEY);
      if (saved === 'en' || saved === 'hi' || saved === 'mr') return saved;
    } catch {
      // ignore storage errors
    }
    if (prefs.aiLanguage === 'en' || prefs.aiLanguage === 'hi' || prefs.aiLanguage === 'mr') {
      return prefs.aiLanguage;
    }
    return locale;
  });

  // Keep AI language aligned with user Settings preference when set explicitly
  useEffect(() => {
    if (prefs.aiLanguage === 'en' || prefs.aiLanguage === 'hi' || prefs.aiLanguage === 'mr') {
      setAiLang(prefs.aiLanguage);
      try {
        sessionStorage.setItem(SESSION_AI_LANG_KEY, prefs.aiLanguage);
      } catch {
        // ignore
      }
    }
  }, [prefs.aiLanguage]);

  const handleSelectAiLanguage = (nextLang: LocaleCode) => {
    setAiLang(nextLang);
    try {
      sessionStorage.setItem(SESSION_AI_LANG_KEY, nextLang);
    } catch {
      // ignore
    }
    updatePrefs({ aiLanguage: nextLang });
  };

  const [sessions, setSessions] = useState<SqlConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>(() => {
    try {
      const raw = sessionStorage.getItem(GUEST_CHAT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalMessage[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [requestedAgent, setRequestedAgent] = useState<AgentId>('orchestrator');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamStage, setStreamStage] = useState<'thinking' | 'preparing' | 'streaming' | ''>('');
  const [errorState, setErrorState] = useState<{
    message: string;
    failedPrompt: string;
    failedAgent?: AgentId;
    failedAttachment?: AttachmentPayload | null;
  } | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [projectContext, setProjectContext] = useState('');
  const [kbCount, setKbCount] = useState<number>(4);

  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);

  const [listening, setListening] = useState(false);
  const [showScrollLatest, setShowScrollLatest] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightLockRef = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const stageTimerRef = useRef<number | null>(null);

  const clearStageTimer = useCallback(() => {
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearStageTimer();
      abortRef.current?.abort();
    };
  }, [clearStageTimer]);

  const handleChatScroll = useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 80;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowScrollLatest(false);
    }
  }, []);

  const scrollToLatestMessage = useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    isNearBottomRef.current = true;
    setShowScrollLatest(false);
  }, []);

  const getVoiceLangForMessage = useCallback(
    (msgLang: LocaleCode): LocaleCode => {
      if (prefs.voiceLanguage === 'en' || prefs.voiceLanguage === 'hi' || prefs.voiceLanguage === 'mr') {
        return prefs.voiceLanguage;
      }
      return msgLang;
    },
    [prefs.voiceLanguage]
  );

  const speakMessage = useCallback(
    (id: string, text: string, msgLang: LocaleCode) => {
      const targetVoiceLang = getVoiceLangForMessage(msgLang);
      speech.speak(id, text, targetVoiceLang, {
        rate: prefs.speechRate,
        onFallbackNotice: (notice) => pushToast(notice, 'info'),
        onError: (errMsg) => pushToast(errMsg, 'error'),
      });
    },
    [getVoiceLangForMessage, prefs.speechRate, pushToast, speech]
  );

  // Persist guest conversation history across page navigation
  useEffect(() => {
    if (!user) {
      try {
        const clean = messages.filter((m) => !m.streaming && m.text.trim()).slice(-20);
        sessionStorage.setItem(GUEST_CHAT_KEY, JSON.stringify(clean));
      } catch {
        // ignore quota errors
      }
    }
  }, [messages, user]);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d: { configured?: boolean; kbCount?: number }) => {
        setAiConfigured(Boolean(d.configured));
        if (typeof d.kbCount === 'number') setKbCount(Math.max(4, d.kbCount));
      })
      .catch(() => {
        fetch('/api/health')
          .then((r) => r.json())
          .then((d: { aiConfigured?: boolean }) => setAiConfigured(Boolean(d.aiConfigured)))
          .catch(() => setAiConfigured(null));
      });
  }, []);

  useEffect(() => {
    if (!user) {
      setSessions([]);
      setActiveConversationId(null);
      try {
        const guestCtx = sessionStorage.getItem(GUEST_VERIFIED_CTX_KEY) || '';
        setProjectContext(guestCtx);
      } catch {
        setProjectContext('');
      }
      return;
    }

    const loadSqlContext = async () => {
      try {
        const [convRes, projRes] = await Promise.all([
          apiFetch<{ conversations: SqlConversation[] }>('/api/ai/conversations'),
          apiFetch<{ projects: Array<Record<string, unknown>> }>('/api/projects').catch(() => ({
            projects: [],
          })),
        ]);
        setSessions(convRes.conversations || []);
        if (convRes.conversations?.length > 0 && !activeConversationId) {
          setActiveConversationId(convRes.conversations[0].id);
        }
        const ctxStr = (projRes.projects || [])
          .slice(0, 8)
          .map(
            (p) =>
              `${p.code}: ${p.title} | ${p.surveyType} | ${p.location} | status=${p.status} (${p.progressPct}%) | surveyor=${p.assignedSurveyorName || 'unassigned'}`
          )
          .join('\n');
        setProjectContext(ctxStr);
      } catch {
        // Silent fallback
      }
    };
    void loadSqlContext();
  }, [user, activeConversationId]);

  useEffect(() => {
    if (!user || !activeConversationId) return;
    apiFetch<{
      messages: Array<{
        id: number;
        role: 'user' | 'assistant';
        agentId?: string;
        text: string;
        requiresHumanVerification?: boolean;
        translationHi?: string;
        translationMr?: string;
        translationEn?: string;
      }>;
    }>(`/api/ai/conversations/${activeConversationId}/messages`)
      .then((res) => {
        setMessages(
          (res.messages || []).map((m) => ({
            id: String(m.id),
            dbId: m.id,
            role: m.role,
            agentId: m.agentId,
            text: m.text,
            requiresHumanVerification: m.requiresHumanVerification,
            translationHi: m.translationHi || undefined,
            translationMr: m.translationMr || undefined,
            translationEn: m.translationEn || undefined,
          }))
        );
      })
      .catch(() => setMessages([]));
  }, [user, activeConversationId]);

  // Never auto-scroll the webpage or jump the user away from older messages.
  // Only reveal the subtle "Scroll to Latest" button if new content sits below the fold.
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el || messages.length === 0) {
      setShowScrollLatest(false);
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 90 && !isNearBottomRef.current) {
      setShowScrollLatest(true);
    } else if (distanceFromBottom > 120) {
      setShowScrollLatest(true);
    }
  }, [messages, sending]);

  const handleNewChat = async () => {
    speech.stop();
    if (sending) {
      abortRef.current?.abort();
    }
    clearStageTimer();
    setErrorState(null);
    setShowScrollLatest(false);
    isNearBottomRef.current = true;
    if (!user) {
      setMessages([]);
      setActiveConversationId(null);
      try {
        sessionStorage.removeItem(GUEST_CHAT_KEY);
      } catch {
        // ignore
      }
      return;
    }
    try {
      const res = await apiFetch<{ conversation: SqlConversation }>('/api/ai/conversations', {
        method: 'POST',
        body: JSON.stringify({
          title: 'New SurveyX AI Consultation',
          activeAgent: requestedAgent,
        }),
      });
      setSessions((prev) => [res.conversation, ...prev]);
      setActiveConversationId(res.conversation.id);
      setMessages([]);
    } catch {
      setActiveConversationId(null);
      setMessages([]);
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      pushToast('Please attach files smaller than 3 MB for instant AI review.', 'error');
      e.target.value = '';
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      if (['geojson', 'kml', 'kmz', 'csv', 'xlsx', 'xls'].includes(ext)) {
        const parsed = await parseGisFile(file);
        setAttachment({
          fileName: file.name,
          mimeType: file.type || 'text/plain',
          textExcerpt: parsed.summaryText,
        });
        setRequestedAgent('gis_analysis');
        pushToast(`Attached GIS dataset "${file.name}" (${parsed.featureCount} features).`, 'success');
      } else if (file.type.startsWith('image/') || file.type === 'application/pdf') {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });
        const base64Data = dataUrl.split(',')[1] || '';
        setAttachment({
          fileName: file.name,
          mimeType: file.type,
          base64Data,
        });
        setRequestedAgent('document');
        pushToast(`Attached "${file.name}" for Document Agent review.`, 'success');
      } else {
        const txt = await file.text();
        setAttachment({
          fileName: file.name,
          mimeType: 'text/plain',
          textExcerpt: txt.slice(0, 7500),
        });
        setRequestedAgent('document');
        pushToast(`Attached text file "${file.name}".`, 'success');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not read attachment.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      pushToast('Voice input is not supported in this browser.', 'info');
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = aiLang === 'mr' ? 'mr-IN' : aiLang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => `${prev} ${transcript}`.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopGeneration = () => {
    clearStageTimer();
    abortRef.current?.abort();
  };

  const handleSend = async (
    customText?: string,
    forcedAgent?: AgentId,
    retryOpts?: { skipUserBubble?: boolean; retryAttachment?: AttachmentPayload | null }
  ) => {
    const prompt = (customText ?? input).trim();
    if (!prompt || inFlightLockRef.current) return;

    const usedAttachment = retryOpts?.retryAttachment !== undefined ? retryOpts.retryAttachment : attachment;
    const requestLang: LocaleCode = aiLang;
    inFlightLockRef.current = true;
    speech.stop();
    clearStageTimer();
    setErrorState(null);
    if (!retryOpts?.skipUserBubble && !customText) {
      setInput('');
    }

    const userMsgId = `local_u_${Date.now()}`;
    const assistantMsgId = `local_a_${Date.now() + 1}`;
    const historyPayload = messages
      .filter((m) => !m.streaming && m.text.trim())
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => {
      const next = [...prev];
      if (!retryOpts?.skipUserBubble) {
        next.push({
          id: userMsgId,
          role: 'user',
          text: usedAttachment ? `${prompt}\n[Attachment: ${usedAttachment.fileName}]` : prompt,
          originalLang: requestLang,
          activeViewLang: requestLang,
        });
      }
      next.push({
        id: assistantMsgId,
        role: 'assistant',
        agentId: forcedAgent || requestedAgent,
        text: '',
        streaming: true,
        originalLang: requestLang,
        activeViewLang: requestLang,
      });
      return next;
    });

    setSending(true);
    setStreamStage('thinking');
    stageTimerRef.current = window.setTimeout(() => {
      setStreamStage((curr) => (curr === 'thinking' ? 'preparing' : curr));
    }, 3500);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let receivedAnyDelta = false;
    let finalReplyForSpeech = '';
    let finalMsgIdForSpeech = assistantMsgId;

    try {
      const res = await fetch('/api/ai/surveygpt?stream=1', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        credentials: 'include',
        signal: ctrl.signal,
        body: JSON.stringify({
          message: prompt,
          stream: true,
          conversationId: activeConversationId ?? undefined,
          requestedAgent: forcedAgent || requestedAgent,
          history: historyPayload,
          businessRates: businessSettings.serviceRates,
          projectContext,
          language: requestLang,
          userRole: profile?.role || (user ? 'client' : 'guest'),
          attachment: usedAttachment || undefined,
        }),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({ error: `HTTP ${res.status}` }))) as {
          error?: string;
        };
        throw new Error(errJson.error || `SurveyX AI returned HTTP ${res.status}`);
      }

      // JSON fallback if proxy buffered non-SSE response
      if (!contentType.includes('text/event-stream') || !res.body) {
        const data = (await res.json()) as {
          agentId?: string;
          coordinatedAgents?: string[];
          reply?: string;
          routingReason?: string;
          requiresHumanVerification?: boolean;
          conversationId?: number | null;
          messageId?: number | null;
          latencyMs?: number;
          cached?: boolean;
        };
        if (!data.reply) throw new Error('SurveyX AI returned an empty response.');
        clearStageTimer();
        const langSlot =
          requestLang === 'hi'
            ? { translationHi: data.reply }
            : requestLang === 'mr'
            ? { translationMr: data.reply }
            : { translationEn: data.reply };
        const resolvedId = data.messageId ? String(data.messageId) : assistantMsgId;
        finalReplyForSpeech = data.reply;
        finalMsgIdForSpeech = resolvedId;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  id: resolvedId,
                  dbId: data.messageId ?? undefined,
                  agentId: data.agentId || 'client_support',
                  coordinatedAgents: data.coordinatedAgents,
                  text: data.reply!,
                  originalLang: requestLang,
                  activeViewLang: requestLang,
                  ...langSlot,
                  requiresHumanVerification: data.requiresHumanVerification,
                  routingReason: data.routingReason,
                  latencyMs: data.latencyMs,
                  cached: data.cached,
                  streaming: false,
                }
              : m
          )
        );
        if (data.conversationId && data.conversationId !== activeConversationId) {
          setActiveConversationId(data.conversationId);
          setSessions((prev) => [
            { id: data.conversationId!, title: prompt.slice(0, 70), activeAgent: data.agentId || requestedAgent },
            ...prev,
          ]);
        }
        setAttachment(null);
        if (prefs.autoSpeakAi && finalReplyForSpeech) {
          speakMessage(finalMsgIdForSpeech, finalReplyForSpeech, requestLang);
        }
        return;
      }

      // Parse SSE stream progressively
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';
      let currentDataLines: string[] = [];
      let accumulatedText = '';

      const dispatchEvent = (evtName: string, rawData: string) => {
        if (!rawData) return;
        let payload: Record<string, unknown> = {};
        try {
          payload = JSON.parse(rawData) as Record<string, unknown>;
        } catch {
          return;
        }

        if (evtName === 'meta') {
          if (typeof payload.kbCount === 'number') setKbCount(Math.max(4, payload.kbCount));
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    agentId: String(payload.agentId || m.agentId || 'client_support'),
                    coordinatedAgents: Array.isArray(payload.coordinatedAgents)
                      ? (payload.coordinatedAgents as string[])
                      : undefined,
                    routingReason: payload.routingReason ? String(payload.routingReason) : undefined,
                    requiresHumanVerification: Boolean(payload.requiresHumanVerification),
                    cached: Boolean(payload.cached),
                  }
                : m
            )
          );
        } else if (evtName === 'delta') {
          const delta = typeof payload.text === 'string' ? payload.text : '';
          if (delta) {
            if (!receivedAnyDelta) {
              clearStageTimer();
              setStreamStage('streaming');
            }
            receivedAnyDelta = true;
            accumulatedText += delta;
            const snapshot = accumulatedText;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, text: snapshot } : m))
            );
          }
        } else if (evtName === 'done') {
          clearStageTimer();
          const finalText = typeof payload.reply === 'string' ? payload.reply : accumulatedText;
          const convId = typeof payload.conversationId === 'number' ? payload.conversationId : null;
          const msgId = typeof payload.messageId === 'number' ? payload.messageId : null;
          const resolvedId = msgId ? String(msgId) : assistantMsgId;
          finalReplyForSpeech = finalText;
          finalMsgIdForSpeech = resolvedId;

          const langSlot =
            requestLang === 'hi'
              ? { translationHi: finalText }
              : requestLang === 'mr'
              ? { translationMr: finalText }
              : { translationEn: finalText };

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    id: resolvedId,
                    dbId: msgId ?? undefined,
                    text: finalText,
                    originalLang: requestLang,
                    activeViewLang: requestLang,
                    ...langSlot,
                    latencyMs: typeof payload.totalMs === 'number' ? payload.totalMs : undefined,
                    firstTokenMs: typeof payload.firstTokenMs === 'number' ? payload.firstTokenMs : undefined,
                    cached: Boolean(payload.cached),
                    streaming: false,
                  }
                : m
            )
          );
          if (convId && convId !== activeConversationId) {
            setActiveConversationId(convId);
            setSessions((prev) => [
              { id: convId, title: prompt.slice(0, 70), activeAgent: requestedAgent },
              ...prev,
            ]);
          }
        } else if (evtName === 'error') {
          throw new Error(String(payload.error || 'SurveyX AI streaming failed.'));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            currentDataLines.push(line.slice(5).trim());
          } else if (line === '') {
            if (currentDataLines.length > 0) {
              dispatchEvent(currentEvent, currentDataLines.join('\n'));
            }
            currentEvent = 'message';
            currentDataLines = [];
          }
        }
      }

      // Flush final frame if any
      if (currentDataLines.length > 0) {
        dispatchEvent(currentEvent, currentDataLines.join('\n'));
      }

      // Ensure streaming flag cleared even if 'done' arrived right as socket closed
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m))
      );
      setAttachment(null);
      if (prefs.autoSpeakAi && finalReplyForSpeech) {
        speakMessage(finalMsgIdForSpeech, finalReplyForSpeech, requestLang);
      }
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (isAbort && receivedAnyDelta) {
        // Keep partial response cleanly when user stopped mid-stream
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, text: `${m.text}\n\n_(Generation stopped)_`, streaming: false }
              : m
          )
        );
      } else {
        // Remove empty placeholder bubble & show non-destructive retry banner
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
        const msg = isAbort
          ? 'Generation stopped before any response arrived.'
          : err instanceof Error
          ? err.message
          : 'Network error calling SurveyX AI.';
        setErrorState({
          message: msg,
          failedPrompt: prompt,
          failedAgent: forcedAgent || requestedAgent,
          failedAttachment: usedAttachment,
        });
        if (!isAbort) pushToast(msg, 'error');
      }
    } finally {
      clearStageTimer();
      inFlightLockRef.current = false;
      abortRef.current = null;
      setSending(false);
      setStreamStage('');
    }
  };

  // Translates existing generated content ONLY (zero AI regeneration, SQL + memory cached!)
  const handleTranslateMessage = async (msgIndex: number, targetLang: LocaleCode) => {
    const target = messages[msgIndex];
    if (!target || target.role !== 'assistant' || target.streaming) return;

    // Stop active speech if switching language mid-playback
    if (speech.activeId === target.id) {
      speech.stop();
    }

    if (target.originalLang === targetLang) {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex
            ? { ...m, activeViewLang: targetLang, translationError: undefined }
            : m
        )
      );
      return;
    }

    const existingField =
      targetLang === 'hi'
        ? target.translationHi
        : targetLang === 'mr'
        ? target.translationMr
        : target.translationEn;

    if (existingField) {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex
            ? { ...m, activeViewLang: targetLang, translationError: undefined }
            : m
        )
      );
      return;
    }

    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIndex ? { ...m, translating: true, translationError: undefined } : m
      )
    );

    try {
      const { translatedText, cached } = await translateContentCached(target.text, targetLang);
      if (!translatedText || !translatedText.trim()) {
        throw new Error(`Could not translate to ${targetLang.toUpperCase()}. Please try again.`);
      }
      const fieldKey =
        targetLang === 'hi'
          ? 'translationHi'
          : targetLang === 'mr'
          ? 'translationMr'
          : 'translationEn';

      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex
            ? {
                ...m,
                [fieldKey]: translatedText,
                activeViewLang: targetLang,
                translating: false,
                translationError: undefined,
              }
            : m
        )
      );

      if (target.dbId) {
        void fetch('/api/ai/chat/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ text: target.text, targetLang, messageId: target.dbId }),
        }).catch(() => undefined);
      }

      pushToast(
        cached
          ? `Loaded cached ${targetLang.toUpperCase()} translation.`
          : `Translated reply to ${targetLang.toUpperCase()}.`,
        'success'
      );
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : `Translation to ${targetLang.toUpperCase()} failed. Please try again.`;
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIndex ? { ...m, translating: false, translationError: errMsg } : m
        )
      );
      pushToast(errMsg, 'error');
    }
  };

  const getDisplayedText = (m: LocalMessage): string => {
    if (m.activeViewLang === 'hi' && m.translationHi) return m.translationHi;
    if (m.activeViewLang === 'mr' && m.translationMr) return m.translationMr;
    if (m.activeViewLang === 'en' && m.translationEn) return m.translationEn;
    return m.text;
  };

  return (
    <section className="bg-[#F6EFE2] dark:bg-[#000000] min-h-[calc(100vh-4.5rem)] py-6 lg:py-8 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <p className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-[#8C5828] dark:text-[#00C8FF] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> SurveyX AI Multi-Agent Ecosystem
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241A12] dark:text-white mt-1">
              SurveyX AI — Intelligent Land Surveying Assistant
            </h1>
            <p className="text-xs sm:text-sm text-[#614F3D] dark:text-[#A1A1AA] mt-1 max-w-2xl">
              Real-time streaming answers powered by S.R. Associates service knowledge, configured rates, GIS layer checks, and dedicated document analysis.
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] shrink-0"
            >
              Optional: Sign in to sync history
            </button>
          )}
        </div>

        {aiConfigured === false && (
          <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>GEMINI_API_KEY is not configured</strong> in server secrets yet. Live SurveyX AI
              responses and AI translation require it to be configured on the server.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sidebar: Sessions & Agent Selector */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="rounded-xl border border-gridline bg-paper-pure p-4 shadow-sheet">
              <button
                type="button"
                onClick={() => void handleNewChat()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-peg px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-peg-hover transition-colors"
              >
                <Plus className="w-4 h-4" /> New Consultation
              </button>

              <div className="mt-4">
                <p className="text-[11px] font-display font-bold uppercase tracking-wider text-ink-subtle mb-2">
                  Specialist Agent
                </p>
                <div className="space-y-1.5">
                  {AGENT_ORDER.map((id) => {
                    const meta = AGENT_METADATA[id];
                    const active = requestedAgent === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setRequestedAgent(id)}
                        className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                          active
                            ? 'border-peg bg-peg-pale/60 text-navy font-semibold'
                            : 'border-gridline bg-paper text-ink-muted hover:border-navy/30 hover:text-navy'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{meta.shortLabel}</span>
                          {id === 'orchestrator' && (
                            <span className="text-[10px] font-bold text-peg">AUTO</span>
                          )}
                        </div>
                        <p className="text-[10px] text-ink-subtle line-clamp-1 mt-0.5">
                          {meta.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {user && sessions.length > 0 && (
                <div className="mt-5 pt-4 border-t border-gridline">
                  <p className="text-[11px] font-display font-bold uppercase tracking-wider text-ink-subtle mb-2">
                    Saved History
                  </p>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {sessions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          speech.stop();
                          setActiveConversationId(s.id);
                          setShowScrollLatest(false);
                          isNearBottomRef.current = true;
                        }}
                        className={`w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs truncate transition-colors ${
                          activeConversationId === s.id
                            ? 'bg-navy text-paper font-semibold'
                            : 'text-ink-muted hover:bg-paper-warm hover:text-navy'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-85" />
                        <span className="truncate">{s.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Main Chat Workspace */}
          <div className="lg:col-span-9 rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] shadow-sm dark:shadow-sheet flex flex-col h-[calc(100dvh-11rem)] sm:h-[72vh] min-h-[500px] max-h-[820px] overflow-hidden">
            {/* Active Agent Banner + Direct Language Selector */}
            <div className="px-3.5 sm:px-4 py-3 border-b border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#050505] text-[#241A12] dark:text-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-[#8C5828] dark:bg-gradient-to-br dark:from-[#168BFF] dark:to-[#00C8FF] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold leading-tight truncate">
                    {AGENT_METADATA[requestedAgent].label}
                  </p>
                  <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA] truncate">
                    KB ({kbCount}+ docs) ·{' '}
                    {projectContext ? 'Verified project context active' : 'Public knowledge mode'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Clean EN / HI / MR pill switcher inside SurveyX AI */}
                <div
                  role="group"
                  aria-label="SurveyX AI response language"
                  className="inline-flex items-center gap-1 rounded-full border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-2 py-1 shadow-sm"
                >
                  <Languages className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] ml-0.5 mr-0.5 shrink-0" />
                  {AI_LANG_OPTIONS.map((opt) => {
                    const active = aiLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleSelectAiLanguage(opt.code)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          active
                            ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                            : 'text-[#5A4839] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <span className="hidden xl:inline-flex items-center gap-1 rounded-md border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] px-2.5 py-1 text-[10px] font-semibold text-[#614F3D] dark:text-[#A1A1AA]">
                  <CheckCircle2 className="w-3 h-3 text-[#8C5828] dark:text-[#00C8FF]" />
                  Human verification enforced
                </span>
              </div>
            </div>

            {/* Messages Container (scroll strictly isolated inside this element) */}
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                ref={chatScrollRef}
                onScroll={handleChatScroll}
                className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 bg-[#F6EFE2]/80 dark:bg-[#000000] bg-coord-grid"
              >
              {messages.length === 0 ? (
                <div className="max-w-xl mx-auto text-center py-8 space-y-5">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#8C5828]/40 dark:border-[#168BFF]/40 bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#8C5828] dark:text-[#00C8FF] shadow-sm">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#241A12] dark:text-white">
                      Ask SurveyX AI anything about your survey
                    </h2>
                    <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA] mt-1.5">
                      Choose a quick prompt below, attach a GIS file (.geojson/.kml/.kmz/.csv/.xlsx) or 7/12 PDF/photo, or use the dedicated Site Document Analyzer below.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        onClick={() => void handleSend(qp.text, qp.agent)}
                        className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-3.5 hover:border-[#8C5828] dark:hover:border-[#168BFF] transition-colors shadow-sm dark:shadow-none"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
                          {AGENT_METADATA[qp.agent].shortLabel}
                        </p>
                        <p className="text-xs font-semibold text-[#241A12] dark:text-white mt-1">{qp.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isUser = m.role === 'user';
                  const agentMeta = m.agentId
                    ? AGENT_METADATA[m.agentId as AgentId] || AGENT_METADATA.client_support
                    : AGENT_METADATA.client_support;

                  return (
                    <div
                      key={m.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-gradient-to-r from-[#8C5828] to-[#6E431C] dark:from-[#168BFF] dark:to-[#0E74E0] text-white shadow-sm'
                            : 'bg-[#FCF8F0] dark:bg-[#0A0A0A] border border-[#DCCCB4] dark:border-[#242424] text-[#2E2218] dark:text-white shadow-sm dark:shadow-none'
                        }`}
                      >
                        {!isUser && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#DCCCB4] dark:border-[#242424] text-[11px]">
                            <span className="font-display font-bold text-[#241A12] dark:text-white flex flex-wrap items-center gap-1.5">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: agentMeta.color }}
                              />
                              {agentMeta.label}
                              {m.coordinatedAgents && m.coordinatedAgents.length > 1 && (
                                <span className="rounded bg-[#EDE3D0] dark:bg-[#111111] border border-[#DCCCB4] dark:border-[#242424] px-1.5 py-0.5 text-[10px] font-semibold text-[#614F3D] dark:text-[#A1A1AA]">
                                  + {AGENT_METADATA[m.coordinatedAgents[1] as AgentId]?.shortLabel || m.coordinatedAgents[1]}
                                </span>
                              )}
                              {m.cached && (
                                <span className="rounded bg-[#8C5828]/15 dark:bg-[#00C8FF]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#8C5828] dark:text-[#00C8FF]">
                                  Instant KB
                                </span>
                              )}
                              {m.latencyMs ? (
                                <span className="text-[#85705B] dark:text-[#71717A] font-normal tabular-nums">
                                  ({(m.latencyMs / 1000).toFixed(1)}s)
                                </span>
                              ) : null}
                            </span>
                          </div>
                        )}

                        {!isUser && m.streaming && !m.text ? (
                          <div className="flex items-center gap-2.5 py-1 text-xs font-medium text-[#5A4839] dark:text-[#D4D4D8]">
                            <span className="inline-flex gap-1 items-center shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#8C5828] dark:bg-[#168BFF] animate-bounce" />
                              <span className="w-1.5 h-1.5 rounded-full bg-[#8C5828] dark:bg-[#168BFF] animate-bounce [animation-delay:120ms]" />
                              <span className="w-1.5 h-1.5 rounded-full bg-[#8C5828] dark:bg-[#168BFF] animate-bounce [animation-delay:240ms]" />
                            </span>
                            <span>
                              {streamStage === 'preparing'
                                ? 'Preparing your surveying recommendation...'
                                : 'SurveyX AI is thinking...'}
                            </span>
                          </div>
                        ) : isUser ? (
                          <div lang={m.activeViewLang || m.originalLang || aiLang} className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                            {m.text}
                          </div>
                        ) : (
                          <div>
                            <CleanAiMessage text={getDisplayedText(m)} lang={m.activeViewLang || m.originalLang || aiLang} />
                            {m.streaming && (
                              <span className="inline-flex items-center gap-1.5 mt-1.5 text-[10px] font-semibold text-[#8C5828] dark:text-[#00C8FF]">
                                <span className="inline-block w-1.5 h-3.5 bg-[#8C5828] dark:bg-[#00C8FF] animate-pulse" />
                                Generating response...
                              </span>
                            )}
                          </div>
                        )}

                        {!isUser && !m.streaming && m.text && (() => {
                          const msgLang: LocaleCode = m.activeViewLang || m.originalLang || aiLang;
                          const isSpeakingThis = speech.activeId === m.id && speech.status === 'speaking';
                          const isPausedThis = speech.activeId === m.id && speech.status === 'paused';
                          const isActiveThis = isSpeakingThis || isPausedThis;

                          return (
                            <div className="mt-3 pt-2.5 border-t border-[#DCCCB4] dark:border-[#242424] space-y-2 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="inline-flex flex-wrap items-center gap-1">
                                  <Languages className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF] mr-0.5 shrink-0" />
                                  {AI_LANG_OPTIONS.map((lang) => {
                                    const activeLang = (m.activeViewLang || m.originalLang || aiLang) === lang.code;
                                    return (
                                      <button
                                        key={lang.code}
                                        type="button"
                                        disabled={m.translating}
                                        onClick={() => void handleTranslateMessage(idx, lang.code)}
                                        className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                                          activeLang
                                            ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                                            : 'bg-[#EDE3D0] dark:bg-[#18181B] text-[#4A3B2D] dark:text-[#D4D4D8] hover:text-[#181411] dark:hover:text-white'
                                        }`}
                                      >
                                        {lang.shortLabel}
                                      </button>
                                    );
                                  })}
                                  {m.translating && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C5828] dark:text-[#00C8FF] ml-1" />
                                  )}
                                </div>

                                {!isActiveThis ? (
                                  <button
                                    type="button"
                                    onClick={() => speakMessage(m.id, getDisplayedText(m), msgLang)}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/80 dark:bg-[#141418] px-2.5 py-1 font-semibold text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] transition-colors"
                                    title="Read aloud"
                                  >
                                    <Volume2 className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#00C8FF]" />
                                    <span>Speak</span>
                                  </button>
                                ) : (
                                  <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#8C5828]/45 dark:border-[#168BFF]/45 bg-[#EDE3D0] dark:bg-[#141418] px-2 py-1">
                                    <span
                                      className="inline-flex items-center gap-1 font-bold text-[#8C5828] dark:text-[#00C8FF]"
                                      title={speech.activeVoiceLabel}
                                    >
                                      <Volume2
                                        className={`w-3.5 h-3.5 ${isSpeakingThis ? 'animate-pulse' : ''}`}
                                      />
                                      <span className="text-[10px]">
                                        {isSpeakingThis ? 'Speaking' : 'Paused'}
                                      </span>
                                    </span>

                                    {isSpeakingThis ? (
                                      <button
                                        type="button"
                                        onClick={() => speech.pause()}
                                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-[#181411] dark:text-white hover:bg-[#DCCCB4]/60 dark:hover:bg-white/10"
                                        title="Pause reading"
                                      >
                                        <Pause className="w-3 h-3" /> Pause
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => speech.resume()}
                                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-[#181411] dark:text-white hover:bg-[#DCCCB4]/60 dark:hover:bg-white/10"
                                        title="Resume reading"
                                      >
                                        <Play className="w-3 h-3" /> Resume
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => speech.stop()}
                                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-[#8C5828] dark:text-[#00C8FF] hover:bg-[#DCCCB4]/60 dark:hover:bg-white/10"
                                      title="Stop reading"
                                    >
                                      <Square className="w-2.5 h-2.5 fill-current" /> Stop
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => speech.replay()}
                                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-[#181411] dark:text-white hover:bg-[#DCCCB4]/60 dark:hover:bg-white/10"
                                      title="Replay from start"
                                    >
                                      <RotateCcw className="w-3 h-3" /> Replay
                                    </button>
                                  </div>
                                )}
                              </div>

                              {isActiveThis && speech.usingFallbackVoice && (
                                <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">
                                  Voice note: {speech.activeVoiceLabel}
                                </p>
                              )}

                              {m.translationError && (
                                <p className="flex items-center gap-1.5 text-[11px] font-medium text-red-700 dark:text-red-400">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{m.translationError}</span>
                                </p>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })
              )}

              {errorState && (
                <div className="rounded-lg border border-peg bg-peg-pale px-4 py-3 text-xs text-navy flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-peg shrink-0 mt-0.5" />
                    <span>{errorState.message}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInput(errorState.failedPrompt);
                        setErrorState(null);
                      }}
                      className="rounded border border-navy/25 bg-paper-pure px-2.5 py-1 text-[11px] font-semibold text-navy hover:border-peg"
                    >
                      Edit prompt
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSend(errorState.failedPrompt, errorState.failedAgent, {
                          skipUserBubble: true,
                          retryAttachment: errorState.failedAttachment,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-peg px-3 py-1 text-[11px] font-semibold text-white hover:bg-peg-hover"
                    >
                      <RotateCcw className="w-3 h-3" /> Retry
                    </button>
                  </div>
                </div>
              )}
              </div>

              {showScrollLatest && (
                <button
                  type="button"
                  onClick={scrollToLatestMessage}
                  className="absolute bottom-3 right-3 sm:right-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#DCCCB4] dark:border-[#168BFF]/50 bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 text-[11px] font-bold text-white shadow-md hover:opacity-95 transition-opacity"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  Scroll to Latest
                </button>
              )}
            </div>

            {/* Composer */}
            <div className="p-3 sm:p-4 bg-[#FCF8F0] dark:bg-[#0A0A0A] border-t border-[#DCCCB4] dark:border-[#242424] space-y-2 shrink-0">
              {attachment && (
                <div className="inline-flex items-center gap-2 rounded-md border border-contour bg-contour-pale px-3 py-1.5 text-xs font-medium text-navy">
                  <Paperclip className="w-3.5 h-3.5 text-contour" />
                  <span className="truncate max-w-xs">{attachment.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="text-ink-muted hover:text-peg"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-end gap-2"
              >
                <label
                  title="Attach PDF, image, or GIS file"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-gridline bg-paper-pure text-navy hover:border-peg cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.json,.geojson,.kml,.kmz,.xlsx,.xls"
                    onChange={handleFileAttach}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title="Voice input"
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    listening
                      ? 'border-peg bg-peg text-white animate-pulse'
                      : 'border-gridline bg-paper-pure text-navy hover:border-peg'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder="Ask about boundary surveys, draft quotes, Trimble R12i / Leica TS10, GIS files…"
                  className="flex-1 resize-none rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy max-h-28"
                />

                {sending ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-navy px-4 text-xs font-semibold text-paper hover:bg-navy-soft"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span className="hidden sm:inline">Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-peg px-4 text-xs font-semibold text-white hover:bg-peg-hover disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Dedicated Site Document & PDF Multimodal Analysis Section */}
        <SiteDocumentAnalysisPanel />
      </div>
    </section>
  );
};
