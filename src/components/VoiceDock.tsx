import { AnimatePresence, motion } from 'framer-motion';
import { Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { MOTION_EASING } from '../lib/motionConfig';
import { AudioWaveform } from './motion/AudioWaveform';
import { TransactionPreviewCard } from './TransactionPreviewCard';

export function VoiceDock() {
  const { t, setActivePage } = useApp();
  const { reducedMotion } = useMotionPreference();
  const {
    voiceState,
    speechSupported,
    permissionError,
    editableTranscript,
    setEditableTranscript,
    pendingDraft,
    lastResponse,
    drawerOpen,
    setDrawerOpen,
    startListening,
    stopListening,
    submitCommand,
  } = useVoice();

  const isListening = voiceState === 'listening';

  return (
    <>
      {/* Persistent Floating / Bottom-right Voice Bar */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 lg:right-6 z-40 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setDrawerOpen(!drawerOpen)}
          className="vd-press hidden sm:inline-flex items-center gap-2 rounded-full border border-[#E2E8DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#12372A] shadow-md hover:border-[#16A34A] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
          {pendingDraft ? 'Pending Confirmation' : t.nav.voice}
        </button>

        <motion.button
          type="button"
          whileTap={reducedMotion ? undefined : { scale: 0.93 }}
          whileHover={reducedMotion ? undefined : { scale: 1.04 }}
          transition={{ duration: 0.16, ease: MOTION_EASING.tactile }}
          onClick={() => {
            setDrawerOpen(true);
            if (isListening) {
              stopListening();
            } else if (speechSupported) {
              startListening();
            }
          }}
          aria-label="Persistent voice assistant microphone"
          className={`relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-colors cursor-pointer ${
            isListening
              ? 'bg-[#16A34A] text-white ring-4 ring-[#16A34A]/30'
              : 'bg-[#12372A] text-white hover:bg-[#0d291f]'
          }`}
        >
          {isListening && !reducedMotion && (
            <span className="animate-ping absolute inset-0 rounded-full bg-[#16A34A] opacity-30" />
          )}
          {isListening ? (
            <MicOff className="h-6 w-6 relative z-10" />
          ) : (
            <Mic className="h-6 w-6 relative z-10" />
          )}
          {pendingDraft && (
            <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-amber-400 border-2 border-white" />
          )}
        </motion.button>
      </div>

      {/* Quick Voice Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.22, ease: MOTION_EASING.expoOut }}
            className="fixed bottom-36 lg:bottom-22 right-4 lg:right-6 z-40 w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#E2E8DF] bg-white p-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8DF]">
              <div>
                <p className="text-sm font-bold text-[#12372A]">VoiceDukaan Assistant</p>
                <p className="text-xs text-[#4A5D54]">
                  {voiceState === 'listening'
                    ? t.voice.listening
                    : voiceState === 'processing'
                      ? t.voice.processing
                      : voiceState === 'responding'
                        ? t.voice.responding
                        : 'Telugu • English • Hindi'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActivePage('voice');
                  }}
                  className="vd-press rounded-lg bg-[#F7F8F2] px-2.5 py-1 text-xs font-semibold text-[#12372A] hover:bg-[#E2E8DF]/60 cursor-pointer"
                >
                  Full View
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close quick voice drawer"
                  className="vd-press rounded-lg p-1 text-[#4A5D54] hover:bg-[#F7F8F2] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="my-2">
              <AudioWaveform state={voiceState} />
            </div>

            {permissionError && (
              <p className="mb-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900">
                {permissionError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitCommand();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={editableTranscript}
                onChange={(e) => setEditableTranscript(e.target.value)}
                placeholder={t.voice.placeholder}
                className="vd-input flex-1 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-sm focus:bg-white focus:border-[#16A34A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!editableTranscript.trim() || voiceState === 'processing'}
                className="vd-press inline-flex items-center justify-center rounded-xl bg-[#12372A] px-3.5 py-2 text-white hover:bg-[#0d291f] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            {lastResponse && !pendingDraft && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 rounded-xl bg-[#F7F8F2] border border-[#E2E8DF] p-3 text-xs text-[#0F1F18]"
              >
                {lastResponse.displayMessage}
              </motion.div>
            )}

            {pendingDraft && (
              <div className="mt-3">
                <TransactionPreviewCard draft={pendingDraft} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
