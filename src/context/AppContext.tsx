import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AppLanguage, ShopSettings } from '@shared/types';
import { UI_TRANSLATIONS, type UiStrings } from '../i18n/translations';
import { api } from '../lib/api';

export type PageRoute =
  | 'dashboard'
  | 'showcase'
  | 'voice'
  | 'sales'
  | 'expenses'
  | 'credit'
  | 'inventory'
  | 'reports'
  | 'settings';

interface AppContextValue {
  settings: ShopSettings | null;
  language: AppLanguage;
  t: UiStrings;
  activePage: PageRoute;
  setActivePage: (page: PageRoute) => void;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  refreshSettings: () => Promise<void>;
  dataVersion: number;
  triggerDataRefresh: () => void;
  geminiEnabled: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [language, setLanguageState] = useState<AppLanguage>('te');
  const [activePage, setActivePage] = useState<PageRoute>('dashboard');
  const [dataVersion, setDataVersion] = useState(0);
  const [geminiEnabled, setGeminiEnabled] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const [{ settings: s }, health] = await Promise.all([api.getSettings(), api.health()]);
      setSettings(s);
      setLanguageState(s.preferredLanguage);
      setGeminiEnabled(health.geminiConfigured);
      document.documentElement.setAttribute('data-theme', s.theme);
    } catch (err) {
      console.error('Failed to load settings', err);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const setLanguage = useCallback(
    async (lang: AppLanguage) => {
      setLanguageState(lang);
      try {
        const { settings: updated } = await api.updateSettings({ preferredLanguage: lang });
        setSettings(updated);
      } catch (err) {
        console.error('Failed to persist language', err);
      }
    },
    [],
  );

  const triggerDataRefresh = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        settings,
        language,
        t: UI_TRANSLATIONS[language],
        activePage,
        setActivePage,
        setLanguage,
        refreshSettings,
        dataVersion,
        triggerDataRefresh,
        geminiEnabled,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
