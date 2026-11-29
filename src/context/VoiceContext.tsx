import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ParsedVoiceCommand, VoiceActionResponse } from '@shared/types';
import { api, newIdempotencyKey } from '../lib/api';
import {
  type BrowserSpeechRecognition,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  languageToBcp47,
  speakText,
} from '../lib/speech';
import { useApp } from './AppContext';

export type VoiceState = 'idle' | 'listening' | 'processing' | 'responding';

export interface VoiceHistoryEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  status?: VoiceActionResponse['status'];
  intent?: string;
}

interface VoiceContextValue {
  voiceState: VoiceState;
  speechSupported: boolean;
  permissionError: string | null;
  liveTranscript: string;
  editableTranscript: string;
  setEditableTranscript: (val: string) => void;
  pendingDraft: ParsedVoiceCommand | null;
  lastResponse: VoiceActionResponse | null;
  history: VoiceHistoryEntry[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  startListening: () => void;
  stopListening: () => void;
  submitCommand: (text?: string) => Promise<void>;
  confirmPending: () => Promise<void>;
  cancelPending: () => Promise<void>;
  updateDraftFields: (patch: Partial<ParsedVoiceCommand>) => void;
  triggerUndoLast: () => Promise<void>;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const { language, settings, triggerDataRefresh } = useApp();
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [editableTranscript, setEditableTranscript] = useState('');
  const [pendingDraft, setPendingDraft] = useState<ParsedVoiceCommand | null>(null);
  const [lastResponse, setLastResponse] = useState<VoiceActionResponse | null>(null);
  const [history, setHistory] = useState<VoiceHistoryEntry[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const latestTranscriptRef = useRef<string>('');
  const speechSupported = isSpeechRecognitionSupported();

  const appendHistory = useCallback(
    (entry: Omit<VoiceHistoryEntry, 'id' | 'timestamp'>) => {
      setHistory((prev) => [
        ...prev.slice(-24),
        {
          ...entry,
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    },
    [],
  );

  const speakIfEnabled = useCallback(
    (text: string) => {
      const enabled = settings?.voiceResponseEnabled ?? true;
      if (!enabled) {
        setVoiceState('idle');
        return;
      }
      setVoiceState('responding');
      speakText(
        text,
        language,
        enabled,
        () => setVoiceState('responding'),
        () => setVoiceState('idle'),
      );
    },
    [language, settings?.voiceResponseEnabled],
  );

  const submitCommand = useCallback(
    async (explicitText?: string) => {
      const text = (explicitText ?? editableTranscript).trim();
      if (!text) return;

      setPermissionError(null);
      setVoiceState('processing');
      appendHistory({ role: 'user', text });

      try {
        const res = await api.parseVoice({
          transcript: text,
          editedTranscript: explicitText ? undefined : text,
          language,
          pendingDraft,
        });

        setLastResponse(res);
        setPendingDraft(res.draft);
        setEditableTranscript('');
        setLiveTranscript('');

        appendHistory({
          role: 'assistant',
          text: res.displayMessage,
          status: res.status,
          intent: res.parsed.intent,
        });

        if (res.status === 'executed') {
          triggerDataRefresh();
        }
        speakIfEnabled(res.spokenResponse);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice command failed.';
        appendHistory({ role: 'assistant', text: msg, status: 'error' });
        setVoiceState('idle');
      }
    },
    [appendHistory, editableTranscript, language, pendingDraft, speakIfEnabled, triggerDataRefresh],
  );

  const startListening = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setPermissionError(
        'Browser speech recognition (Web Speech API) is not available in this browser. Type your command or use Wispr Flow dictation in the text box.',
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    setPermissionError(null);
    setLiveTranscript('');
    latestTranscriptRef.current = '';

    const recognition = new RecognitionCtor();
    recognition.lang = languageToBcp47(language);
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      const trimmed = combined.trim();
      latestTranscriptRef.current = trimmed;
      setLiveTranscript(trimmed);
      setEditableTranscript(trimmed);
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setPermissionError(
          'Microphone access was denied. Please allow microphone permissions or type/dictate via Wispr Flow.',
        );
      } else if (event.error === 'no-speech') {
        setPermissionError('No speech detected. Please speak clearly or type your command.');
      } else if (event.error !== 'aborted') {
        setPermissionError(`Speech recognition error: ${event.error}`);
      }
      setVoiceState('idle');
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      const finalText = latestTranscriptRef.current.trim();
      if (finalText) {
        void submitCommand(finalText);
      } else {
        setVoiceState('idle');
      }
    };

    try {
      recognitionRef.current = recognition;
      setVoiceState('listening');
      recognition.start();
    } catch {
      setPermissionError('Could not start microphone listening.');
      setVoiceState('idle');
    }
  }, [language, submitCommand]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setVoiceState('idle');
      }
    } else {
      setVoiceState('idle');
    }
  }, []);

  const confirmPending = useCallback(async () => {
    if (!pendingDraft) return;
    setVoiceState('processing');
    try {
      const res = await api.confirmVoice({
        draft: pendingDraft,
        language,
        idempotencyKey: newIdempotencyKey(),
      });
      setLastResponse(res);
      setPendingDraft(null);
      appendHistory({
        role: 'assistant',
        text: res.displayMessage,
        status: res.status,
        intent: res.parsed.intent,
      });
      if (res.status === 'executed') {
        triggerDataRefresh();
      }
      speakIfEnabled(res.spokenResponse);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Confirmation failed.';
      appendHistory({ role: 'assistant', text: msg, status: 'error' });
      setVoiceState('idle');
    }
  }, [appendHistory, language, pendingDraft, speakIfEnabled, triggerDataRefresh]);

  const cancelPending = useCallback(async () => {
    setPendingDraft(null);
    const msg =
      language === 'te'
        ? 'లావాదేవీ రద్దు చేయబడింది.'
        : language === 'hi'
          ? 'लेनदेन रद्द कर दिया गया।'
          : 'Transaction cancelled.';
    setLastResponse(null);
    appendHistory({ role: 'assistant', text: msg, status: 'cancelled' });
    speakIfEnabled(msg);
  }, [appendHistory, language, speakIfEnabled]);

  const updateDraftFields = useCallback((patch: Partial<ParsedVoiceCommand>) => {
    setPendingDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (patch.amountRupees !== undefined && patch.amountRupees !== null) {
        next.amountPaise = Math.round(patch.amountRupees * 100);
      }
      return next;
    });
  }, []);

  const triggerUndoLast = useCallback(async () => {
    await submitCommand('Undo last transaction');
  }, [submitCommand]);

  return (
    <VoiceContext.Provider
      value={{
        voiceState,
        speechSupported,
        permissionError,
        liveTranscript,
        editableTranscript,
        setEditableTranscript,
        pendingDraft,
        lastResponse,
        history,
        drawerOpen,
        setDrawerOpen,
        startListening,
        stopListening,
        submitCommand,
        confirmPending,
        cancelPending,
        updateDraftFields,
        triggerUndoLast,
      }}
    >
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoice(): VoiceContextValue {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used inside VoiceProvider');
  return ctx;
}
