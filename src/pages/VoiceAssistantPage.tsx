import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, RotateCcw, Send, Sparkles, Volume2 } from 'lucide-react';
import { AudioWaveform } from '../components/motion/AudioWaveform';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { type OrbVisualState, VoiceOrb } from '../components/motion/VoiceOrb';
import { TransactionPreviewCard } from '../components/TransactionPreviewCard';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { usePointerMotion } from '../hooks/usePointerMotion';
import { VOICE_SUGGESTIONS } from '../i18n/translations';
import { MOTION_EASING } from '../lib/motionConfig';

export function VoiceAssistantPage() {
  const { t, language, setLanguage, geminiEnabled } = useApp();
  const { reducedMotion } = useMotionPreference();
  const consoleSpotlightRef = usePointerMotion<HTMLDivElement>();
  const {
    voiceState,
    speechSupported,
    permissionError,
    liveTranscript,
    editableTranscript,
    setEditableTranscript,
    pendingDraft,
    lastResponse,
    history,
    startListening,
    stopListening,
    submitCommand,
    triggerUndoLast,
  } = useVoice();

  const [transientStatus, setTransientStatus] = useState<'success' | 'error' | null>(null);

  useEffect(() => {
    if (!lastResponse) return;
    if (lastResponse.status === 'executed') {
      setTransientStatus('success');
      const timer = setTimeout(() => setTransientStatus(null), 1800);
      return () => clearTimeout(timer);
    }
    if (lastResponse.status === 'error') {
      setTransientStatus('error');
      const timer = setTimeout(() => setTransientStatus(null), 1800);
      return () => clearTimeout(timer);
    }
    setTransientStatus(null);
  }, [lastResponse]);

  const isListening = voiceState === 'listening';

  const orbState: OrbVisualState =
    voiceState !== 'idle'
      ? voiceState
      : transientStatus ?? 'idle';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.voice.title}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">{t.voice.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white border border-[#E2E8DF] px-3 py-1 text-xs font-medium text-[#4A5D54]">
            {geminiEnabled ? 'Rule-Based + Gemini Fallback' : 'Offline Rule-Based Parser Active'}
          </span>
          <button
            type="button"
            onClick={() => void triggerUndoLast()}
            className="vd-press inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#12372A] hover:bg-[#F7F8F2] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.voice.undoLast}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Voice Console with Dimensional VoiceOrb */}
        <div className="lg:col-span-7 space-y-5">
          <div
            ref={consoleSpotlightRef}
            className="vd-spotlight-card rounded-2xl bg-white border border-[#E2E8DF] p-6 shadow-xs text-center"
          >
            <div className="flex justify-center gap-2 mb-3">
              {(['te', 'en', 'hi'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void setLanguage(code)}
                  className={`vd-press rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    language === code
                      ? 'bg-[#12372A] text-white'
                      : 'bg-[#F7F8F2] text-[#4A5D54] hover:text-[#12372A]'
                  }`}
                >
                  {code === 'te' ? 'తెలుగు (te-IN)' : code === 'hi' ? 'हिंदी (hi-IN)' : 'English (en-IN)'}
                </button>
              ))}
            </div>

            <div className="flex flex-col items-center">
              <VoiceOrb
                state={orbState}
                size={188}
                disabled={!speechSupported || voiceState === 'processing'}
                onClick={() => (isListening ? stopListening() : startListening())}
                ariaLabel={isListening ? 'Stop listening' : 'Start listening'}
              />

              <p className="mt-1 text-sm font-semibold text-[#12372A]">
                {voiceState === 'listening'
                  ? t.voice.listening
                  : voiceState === 'processing'
                    ? t.voice.processing
                    : voiceState === 'responding'
                      ? t.voice.responding
                      : speechSupported
                        ? t.voice.tapToSpeak
                        : t.voice.unsupportedNotice}
              </p>

              <div className="mt-2.5 w-full max-w-xs">
                <AudioWaveform state={voiceState} />
              </div>

              {liveTranscript && (
                <motion.p
                  initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 rounded-xl bg-[#F7F8F2] px-4 py-2 text-sm text-[#0F1F18] italic"
                >
                  &ldquo;{liveTranscript}&rdquo;
                </motion.p>
              )}
            </div>

            {(!speechSupported || permissionError) && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-left text-xs text-amber-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    {permissionError ?? t.voice.unsupportedNotice}
                  </p>
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitCommand();
              }}
              className="mt-6 text-left"
            >
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#4A5D54] mb-1.5">
                Editable Transcript / Wispr Flow Dictation Box
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={editableTranscript}
                  onChange={(e) => setEditableTranscript(e.target.value)}
                  placeholder={t.voice.placeholder}
                  className="vd-input flex-1 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-4 py-3 text-sm text-[#0F1F18] focus:bg-white focus:border-[#16A34A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!editableTranscript.trim() || voiceState === 'processing'}
                  className="vd-press inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-45 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {t.voice.sendCommand}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#4A5D54] flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#16A34A]" />
                {t.voice.wisprHint}
              </p>
            </form>
          </div>

          {pendingDraft && <TransactionPreviewCard draft={pendingDraft} />}

          {lastResponse && !pendingDraft && (
            <motion.div
              key={lastResponse.logId ?? lastResponse.displayMessage}
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: MOTION_EASING.expoOut }}
              className={`rounded-2xl border p-4 flex items-start gap-3 ${
                lastResponse.status === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-[#DCFCE7]/40 border-[#16A34A]/30 text-[#0F1F18]'
              }`}
            >
              <Volume2 className="h-5 w-5 shrink-0 mt-0.5 text-[#12372A]" />
              <div className="text-sm">
                <p className="font-semibold">{lastResponse.displayMessage}</p>
                <p className="mt-1 text-xs text-[#4A5D54]">
                  Intent: <code>{lastResponse.parsed.intent}</code> • Language:{' '}
                  {lastResponse.parsed.languageDetected}
                </p>
              </div>
            </motion.div>
          )}
        </div>

        {/* Suggestions & Conversation History */}
        <div className="lg:col-span-5 space-y-5">
          <ScrollReveal className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#12372A] mb-3">{t.voice.suggestionsTitle}</h3>
            <div className="flex flex-wrap gap-2">
              {VOICE_SUGGESTIONS.map((s) => (
                <button
                  key={s.command}
                  type="button"
                  onClick={() => void submitCommand(s.command)}
                  className="vd-press text-left rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-xs hover:border-[#16A34A] hover:bg-white cursor-pointer"
                >
                  <span className="block font-semibold text-[#12372A]">{s.command}</span>
                  <span className="text-[10px] text-[#4A5D54]">{s.label}</span>
                </button>
              ))}
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.06} className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#12372A] mb-3">{t.voice.historyTitle}</h3>
            {history.length === 0 ? (
              <p className="text-xs text-[#4A5D54] py-8 text-center">
                No commands run in this session yet. Tap a suggestion or speak to begin!
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {history.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASING.tactile }}
                    className={`rounded-xl px-3.5 py-2.5 text-xs ${
                      item.role === 'user'
                        ? 'bg-[#12372A] text-white ml-6'
                        : 'bg-[#F7F8F2] text-[#0F1F18] border border-[#E2E8DF] mr-6'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5 opacity-75 text-[10px]">
                      <span>{item.role === 'user' ? 'You' : 'VoiceDukaan'}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="font-medium leading-relaxed">{item.text}</p>
                  </motion.div>
                ))}
              </div>
            )}
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
}
