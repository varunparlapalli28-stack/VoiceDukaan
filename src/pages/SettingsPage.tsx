import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AppLanguage } from '@shared/types';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { api } from '../lib/api';
import { MOTION_EASING } from '../lib/motionConfig';

export function SettingsPage() {
  const { settings, refreshSettings, triggerDataRefresh, geminiEnabled, t } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<AppLanguage>('te');
  const [voiceResponseEnabled, setVoiceResponseEnabled] = useState(true);
  const [theme, setTheme] = useState<'light' | 'high-contrast'>('light');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (settings) {
      setShopName(settings.shopName);
      setOwnerName(settings.ownerName);
      setPreferredLanguage(settings.preferredLanguage);
      setVoiceResponseEnabled(settings.voiceResponseEnabled);
      setTheme(settings.theme);
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateSettings({
      shopName,
      ownerName,
      preferredLanguage,
      voiceResponseEnabled,
      theme,
    });
    await refreshSettings();
    triggerDataRefresh();
    setSavedNotice('Settings saved to SQLite database.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleResetDemo = async () => {
    await api.resetDemoData();
    setConfirmResetOpen(false);
    await refreshSettings();
    triggerDataRefresh();
    setSavedNotice('Demonstration data reset cleanly.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <TextReveal
          as="h2"
          text={t.nav.settings}
          className="text-2xl font-bold text-[#12372A] font-display"
          mode="line"
        />
        <p className="text-sm text-[#4A5D54]">
          Configure shop identity, default spoken language, and demonstration data
        </p>
      </div>

      <AnimatePresence>
        {savedNotice && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: MOTION_EASING.expoOut }}
            className="rounded-xl bg-[#DCFCE7] border border-[#16A34A]/30 p-3.5 text-sm font-medium text-[#15803D] flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </motion.div>
        )}
      </AnimatePresence>

      <ScrollReveal>
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white border border-[#E2E8DF] p-6 shadow-xs space-y-4"
        >
        <label className="block text-xs">
          <span className="font-semibold text-[#4A5D54]">Shop Name</span>
          <input
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3.5 py-2.5 text-sm"
          />
        </label>

        <label className="block text-xs">
          <span className="font-semibold text-[#4A5D54]">Owner Display Name</span>
          <input
            type="text"
            required
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3.5 py-2.5 text-sm"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Preferred Language</span>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as AppLanguage)}
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm"
            >
              <option value="te">Telugu (తెలుగు)</option>
              <option value="en">English</option>
              <option value="hi">Hindi (हिंदी)</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Theme Contrast</span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'high-contrast')}
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm"
            >
              <option value="light">Warm Cream & Forest Green (Default)</option>
              <option value="high-contrast">High Contrast Daylight</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] p-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[#0F1F18]">Spoken Voice Responses</p>
            <p className="text-xs text-[#4A5D54]">
              Speak transaction confirmations and query answers aloud via Speech Synthesis
            </p>
          </div>
          <input
            type="checkbox"
            checked={voiceResponseEnabled}
            onChange={(e) => setVoiceResponseEnabled(e.target.checked)}
            className="h-4 w-4 accent-[#16A34A]"
          />
        </label>

        <button
          type="submit"
          className="vd-press rounded-xl bg-[#12372A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0d291f] cursor-pointer"
        >
          {t.common.save}
        </button>
      </form>
      </ScrollReveal>

      {/* AI Parser Status & Demo Reset */}
      <ScrollReveal delay={0.05} className="rounded-2xl bg-white border border-[#E2E8DF] p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
          <div className="text-xs text-[#4A5D54]">
            <p className="text-sm font-bold text-[#12372A]">Zero-Key Offline-Ready Voice Parsing</p>
            <p className="mt-1">
              Built-in deterministic multilingual rule parser is active. Optional Gemini API fallback:{' '}
              <span className="font-semibold text-[#0F1F18]">
                {geminiEnabled ? 'Configured (Server-side)' : 'Not configured (not required)'}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E2E8DF]">
          <p className="text-sm font-bold text-[#12372A]">Reset Demonstration Data</p>
          <p className="text-xs text-[#4A5D54] mt-1">
            Restores the initial kirana demo records (products, customers, sales, expenses, credit).
          </p>

          {!confirmResetOpen ? (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="mt-3 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          ) : (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-rose-900">
                Are you sure? This will replace all current records with the seeded demo dataset.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleResetDemo()}
                  className="vd-press rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                >
                  Yes, Reset Now
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="vd-press rounded-lg bg-white border border-[#E2E8DF] px-3.5 py-1.5 text-xs font-semibold text-[#12372A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </ScrollReveal>
    </div>
  );
}
