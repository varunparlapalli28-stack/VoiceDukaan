import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Mic,
  Package,
  ReceiptIndianRupee,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import type { AppLanguage } from '@shared/types';
import { type PageRoute, useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { useScrollProgress } from '../hooks/useScrollProgress';
import { formatDateShort } from '../lib/format';
import { MOTION_EASING } from '../lib/motionConfig';
import { PageTransition } from './motion/PageTransition';
import { VoiceDock } from './VoiceDock';

const LANGUAGES: Array<{ code: AppLanguage; label: string }> = [
  { code: 'te', label: 'తెలుగు' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { settings, language, setLanguage, t, activePage, setActivePage } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [collapsed, setCollapsed] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activePage]);

  useScrollProgress((telemetry) => {
    const bar = progressBarRef.current;
    if (!bar || reducedMotion) return;
    bar.style.transform = `scaleX(${telemetry.progress.toFixed(4)})`;
    bar.style.opacity = telemetry.progress > 0.01 ? '1' : '0';
  });

  const navItems: Array<{ id: PageRoute; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'showcase', label: t.nav.showcase, icon: <Sparkles className="h-5 w-5" /> },
    { id: 'voice', label: t.nav.voice, icon: <Mic className="h-5 w-5" /> },
    { id: 'sales', label: t.nav.sales, icon: <ShoppingBag className="h-5 w-5" /> },
    { id: 'expenses', label: t.nav.expenses, icon: <ReceiptIndianRupee className="h-5 w-5" /> },
    { id: 'credit', label: t.nav.credit, icon: <BookOpenCheck className="h-5 w-5" /> },
    { id: 'inventory', label: t.nav.inventory, icon: <Package className="h-5 w-5" /> },
    { id: 'reports', label: t.nav.reports, icon: <BarChart3 className="h-5 w-5" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="h-5 w-5" /> },
  ];

  const mobileNavItems = [navItems[0], navItems[1], navItems[2], navItems[3], navItems[5]];

  return (
    <div className="min-h-screen flex bg-[#F7F8F2] text-[#0F1F18]">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={reducedMotion ? undefined : { width: collapsed ? 80 : 256 }}
        transition={{ duration: 0.24, ease: MOTION_EASING.expoOut }}
        className={`hidden lg:flex flex-col shrink-0 bg-[#12372A] text-white ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/10">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white font-bold shadow-xs">
              <Store className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-display text-base font-bold leading-tight truncate">
                  VoiceDukaan
                </p>
                <p className="text-[11px] text-emerald-200/80 truncate">Voice-First Kirana OS</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="vd-press rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="vd-desktop-nav-pill"
                    transition={{ duration: 0.24, ease: MOTION_EASING.expoOut }}
                    className="absolute inset-0 rounded-xl bg-[#16A34A] shadow-xs"
                  />
                )}
                <span className="relative z-10 shrink-0">{item.icon}</span>
                {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="m-3 rounded-xl bg-white/10 p-3 text-xs text-emerald-100/90">
            <p className="font-semibold text-white truncate">
              {settings?.ownerName ?? 'Ramesh Rao'}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-200/80">
              India Runs on Voice • Scaler × Wispr Flow
            </p>
          </div>
        )}
      </motion.aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E2E8DF] px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Scroll Progress Hairline */}
          <div
            ref={progressBarRef}
            aria-hidden="true"
            style={{ transform: 'scaleX(0)', opacity: 0, transformOrigin: 'left center' }}
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-[#16A34A] transition-opacity duration-150"
          />

          <div className="flex items-center gap-3 min-w-0">
            <div className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#12372A] text-white">
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-[#12372A] truncate font-display">
                  {settings?.shopName ?? 'Sri Lakshmi Kirana & General Store'}
                </h1>
              </div>
              <p className="text-xs text-[#4A5D54] truncate">
                {t.tagline} • {formatDateShort(settings?.businessDate ?? '')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex lg:hidden items-center gap-1">
              <button
                type="button"
                onClick={() => setActivePage('expenses')}
                aria-label="Expenses"
                className={`vd-press rounded-lg p-2 ${
                  activePage === 'expenses' ? 'bg-[#12372A] text-white' : 'text-[#4A5D54]'
                }`}
              >
                <ReceiptIndianRupee className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('inventory')}
                aria-label="Inventory"
                className={`vd-press rounded-lg p-2 ${
                  activePage === 'inventory' ? 'bg-[#12372A] text-white' : 'text-[#4A5D54]'
                }`}
              >
                <Package className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('reports')}
                aria-label="Reports"
                className={`vd-press rounded-lg p-2 ${
                  activePage === 'reports' ? 'bg-[#12372A] text-white' : 'text-[#4A5D54]'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('settings')}
                aria-label="Settings"
                className={`vd-press rounded-lg p-2 ${
                  activePage === 'settings' ? 'bg-[#12372A] text-white' : 'text-[#4A5D54]'
                }`}
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>

            {/* Language Switcher */}
            <div
              className="inline-flex rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] p-0.5"
              role="group"
              aria-label="Language switcher"
            >
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => void setLanguage(l.code)}
                  className={`relative rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    language === l.code
                      ? 'text-white'
                      : 'text-[#4A5D54] hover:text-[#12372A]'
                  }`}
                >
                  {language === l.code && (
                    <motion.span
                      layoutId="vd-lang-pill"
                      transition={{ duration: 0.2, ease: MOTION_EASING.expoOut }}
                      className="absolute inset-0 rounded-lg bg-[#12372A] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{l.label}</span>
                </button>
              ))}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <PageTransition routeKey={activePage}>{children}</PageTransition>
        </main>
      </div>

      {/* Mobile Accessible Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8DF] px-2 py-1.5 flex items-center justify-around"
      >
        {mobileNavItems.map((item) => {
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium ${
                active ? 'text-[#16A34A] font-semibold' : 'text-[#4A5D54]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="vd-mobile-nav-dot"
                  transition={{ duration: 0.2, ease: MOTION_EASING.expoOut }}
                  className="absolute -top-1 h-0.5 w-6 rounded-full bg-[#16A34A]"
                />
              )}
              {item.icon}
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <VoiceDock />
    </div>
  );
}
