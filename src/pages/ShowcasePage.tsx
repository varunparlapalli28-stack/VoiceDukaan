import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  Mic,
  PackageCheck,
  ReceiptIndianRupee,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { DashboardSummary } from '@shared/types';
import { MagneticButton } from '../components/motion/MagneticButton';
import { TextReveal } from '../components/motion/TextReveal';
import type { WebGLOrbState } from '../components/webgl/VoiceSphereWebGL';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { useLenisScroll } from '../hooks/useLenisScroll';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { usePointerMotion } from '../hooks/usePointerMotion';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import { ensureGsapRegistered, ScrollTrigger } from '../lib/gsapSetup';

const LazyVoiceSphereWebGL = lazy(() => import('../components/webgl/VoiceSphereWebGL'));

const MULTILINGUAL_COMMANDS = [
  { lang: 'తెలుగు (Script)', text: 'రవికి 500 రూపాయలు అప్పు రాయి', intent: 'Credit +₹500' },
  { lang: 'Telugu (Romanized)', text: '2 kg rice 120 rupees ki ammanu.', intent: 'Sale • Stock -2 kg' },
  { lang: 'हिंदी (Hindi)', text: 'सुरेश ने 300 रुपये दिए', intent: 'Repayment ₹300' },
  { lang: 'English', text: 'Add 20 packets of biscuits to stock.', intent: 'Restock +20' },
  { lang: 'Mixed Telugu/EN', text: 'Current bill 1500 kattanu.', intent: 'Expense ₹1,500' },
  { lang: 'Voice Correction', text: '500 kaadu, 350 rupayalu.', intent: 'Update Draft → ₹350' },
  { lang: 'Telugu Query', text: 'Ee roju sales entha?', intent: 'Live SQLite Query' },
];

const ACTION_PREVIEWS = [
  {
    command: 'Ravi ki 500 rupayalu appu rayi.',
    badge: 'Khata Credit',
    title: 'Customer Credit +₹500',
    detail: 'Updates Ravi ledger balance after explicit confirmation.',
    icon: BookOpenCheck,
  },
  {
    command: '2 kg rice 120 rupees ki ammanu.',
    badge: 'Sale + Stock',
    title: 'Bill ₹120 • Rice −2 kg',
    detail: 'Records cash sale and deducts 2 kg from Rice inventory atomically.',
    icon: PackageCheck,
  },
  {
    command: 'Current bill 1500 kattanu.',
    badge: 'Expense',
    title: 'Utilities Expense ₹1,500',
    detail: 'Categorizes utility bill and updates Net Cash Flow immediately.',
    icon: ReceiptIndianRupee,
  },
  {
    command: '500 kaadu, 350 rupayalu.',
    badge: 'Voice Correction',
    title: 'Draft Corrected to ₹350',
    detail: 'Edits pending transaction in-flight before saving to SQLite.',
    icon: CheckCircle2,
  },
];

export function ShowcasePage() {
  const { setActivePage } = useApp();
  const { submitCommand } = useVoice();
  const { reducedMotion } = useMotionPreference();

  // Enable Lenis smooth inertial scrolling strictly for the Showcase story
  useLenisScroll(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroSpotlightRef = usePointerMotion<HTMLDivElement>();
  const heroScrollRef = useRef(0);
  const pinnedOrbScrollRef = useRef(0);

  const [pinnedOrbState, setPinnedOrbState] = useState<WebGLOrbState>('idle');
  const [webglFallback, setWebglFallback] = useState(false);
  const [activeScene, setActiveScene] = useState(1);
  const [scrollPct, setScrollPct] = useState(0);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    api
      .getDashboard()
      .then(setSummary)
      .catch(() => {
        // Leave null if offline; UI handles gracefully without fake data
      });
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion) return;

    const gsap = ensureGsapRegistered();
    const isDesktop = window.innerWidth >= 1024;

    const ctx = gsap.context(() => {
      // Overall showcase progress & scene indicator
      ScrollTrigger.create({
        trigger: root,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          heroScrollRef.current = Math.min(self.progress * 3, 1);
          setScrollPct(Math.round(self.progress * 100));
        },
      });

      // Hero headline parallax on scroll
      gsap.to('.sc-hero-copy', {
        y: -48,
        opacity: 0.72,
        ease: 'none',
        scrollTrigger: {
          trigger: '.sc-hero-stage',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      });

      // Scene 1: Problem cards scatter & tilt with parallax scrub
      gsap.fromTo(
        '.sc-problem-card-1',
        { y: 40, rotation: -4, opacity: 0.4 },
        {
          y: -24,
          rotation: -1.5,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.sc-scene-1',
            start: 'top 80%',
            end: 'bottom 25%',
            scrub: 1,
            onEnter: () => setActiveScene(1),
            onEnterBack: () => setActiveScene(1),
          },
        },
      );
      gsap.fromTo(
        '.sc-problem-card-2',
        { y: 75, rotation: 3, opacity: 0.4 },
        {
          y: -40,
          rotation: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.sc-scene-1',
            start: 'top 80%',
            end: 'bottom 25%',
            scrub: 1,
          },
        },
      );
      gsap.fromTo(
        '.sc-problem-card-3',
        { y: 110, rotation: -3, opacity: 0.35 },
        {
          y: -55,
          rotation: 2.5,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.sc-scene-1',
            start: 'top 80%',
            end: 'bottom 25%',
            scrub: 1,
          },
        },
      );

      // Scene 2: Pinned stage where ledger friction collapses into the 3D Voice Orb
      const scene2Tl = gsap.timeline({
        scrollTrigger: {
          trigger: '.sc-scene-2',
          start: 'top 10%',
          end: isDesktop ? '+=95%' : '+=55%',
          pin: isDesktop,
          scrub: 1,
          onEnter: () => {
            setActiveScene(2);
            setPinnedOrbState('listening');
          },
          onLeave: () => setPinnedOrbState('idle'),
          onEnterBack: () => {
            setActiveScene(2);
            setPinnedOrbState('listening');
          },
          onUpdate: (self) => {
            pinnedOrbScrollRef.current = self.progress;
          },
        },
      });

      scene2Tl
        .fromTo(
          '.sc-chaos-chip-left',
          { x: -70, y: -25, opacity: 0.9, scale: 1 },
          { x: 40, y: 10, opacity: 0, scale: 0.5, duration: 0.5 },
          0,
        )
        .fromTo(
          '.sc-chaos-chip-right',
          { x: 70, y: 25, opacity: 0.9, scale: 1 },
          { x: -40, y: -10, opacity: 0, scale: 0.5, duration: 0.5 },
          0,
        )
        .fromTo(
          '.sc-orb-stage-ring',
          { scale: 0.82, opacity: 0.4 },
          { scale: 1.12, opacity: 1, duration: 1 },
          0,
        );

      // Scene 3: Horizontal multilingual command river scrubbed by scroll
      gsap.fromTo(
        '.sc-command-river',
        { xPercent: 4 },
        {
          xPercent: -34,
          ease: 'none',
          scrollTrigger: {
            trigger: '.sc-scene-3',
            start: 'top 80%',
            end: 'bottom 20%',
            scrub: 1,
            onEnter: () => setActiveScene(3),
            onEnterBack: () => setActiveScene(3),
          },
        },
      );

      // Scene 4: Voice becomes action — 3D perspective card fan
      gsap.fromTo(
        '.sc-action-card',
        { y: 55, rotateX: 12, scale: 0.94, opacity: 0.35 },
        {
          y: 0,
          rotateX: 0,
          scale: 1,
          opacity: 1,
          stagger: 0.14,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.sc-scene-4',
            start: 'top 78%',
            end: 'center 45%',
            scrub: 0.8,
            onEnter: () => setActiveScene(4),
            onEnterBack: () => setActiveScene(4),
          },
        },
      );

      // Scene 5: Live BI Perspective Stage
      gsap.fromTo(
        '.sc-bi-stage',
        { rotateX: 10, y: 45, scale: 0.95 },
        {
          rotateX: 0,
          y: 0,
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.sc-scene-5',
            start: 'top 82%',
            end: 'center 45%',
            scrub: 0.9,
            onEnter: () => setActiveScene(5),
            onEnterBack: () => setActiveScene(5),
          },
        },
      );

      // Scene 6: Final CTA reveal
      ScrollTrigger.create({
        trigger: '.sc-scene-6',
        start: 'top 70%',
        onEnter: () => setActiveScene(6),
        onEnterBack: () => setActiveScene(6),
      });
    }, root);

    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, [reducedMotion]);

  const launchExampleInVoice = (command: string) => {
    setActivePage('voice');
    void submitCommand(command);
  };

  return (
    <div ref={rootRef} className="space-y-12 pb-12">
      {/* Floating Sticky Scene Progress Telemetry Pill */}
      <div className="sticky top-20 z-20 flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8DF] bg-white/90 backdrop-blur-md px-4 py-2.5 shadow-xs">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#12372A] px-2.5 py-1 font-semibold text-white">
            <Sparkles className="h-3 w-3 text-[#4ADE80]" /> Scene 0{activeScene} / 06
          </span>
          <span className="hidden sm:inline font-medium text-[#4A5D54]">
            Scroll Progress: <strong className="text-[#12372A]">{scrollPct}%</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="vd-press rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-1.5 text-xs font-semibold text-[#12372A] hover:border-[#16A34A] cursor-pointer"
          >
            Live Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActivePage('voice')}
            className="vd-press inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5" /> Try Voice
          </button>
        </div>
      </div>

      {/* HERO STAGE — Cinematic WebGL Emerald Sphere & Editorial Typography */}
      <section
        ref={heroSpotlightRef}
        className="sc-hero-stage vd-spotlight-forest relative rounded-3xl bg-gradient-to-br from-[#0B2219] via-[#12372A] to-[#0E2F23] text-white p-6 sm:p-10 lg:p-14 shadow-xl overflow-hidden min-h-[540px] flex items-center"
      >
        <div aria-hidden="true" className="vd-mesh-grid pointer-events-none absolute inset-0 opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#16A34A]/20 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center w-full">
          <div className="sc-hero-copy lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-emerald-200">
              <Layers className="h-3.5 w-3.5" /> India Runs on Voice • Scaler × Wispr Flow
            </span>

            <TextReveal
              as="h2"
              text="Run Your Entire Kirana Store With Just Your Voice."
              className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display leading-[1.08]"
              mode="word"
            />

            <p className="max-w-xl text-sm sm:text-base text-emerald-100/85 leading-relaxed">
              Speak naturally in Telugu, Hindi, or English to record sales, update customer khata,
              track expenses, and check inventory — backed by real SQLite transactions and safe confirmation.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <MagneticButton
                type="button"
                onClick={() => setActivePage('voice')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-sm font-bold text-white hover:bg-[#15803D] shadow-md cursor-pointer"
              >
                <Mic className="h-4 w-4" /> Launch Voice Assistant
              </MagneticButton>
              <MagneticButton
                type="button"
                strength={4}
                onClick={() => setActivePage('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                Open Live Dashboard <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>

            <div className="pt-4 flex items-center gap-2 text-xs text-emerald-200/75">
              <ChevronDown className="h-4 w-4 animate-bounce" />
              <span>Scroll down to experience the 6-scene interactive story</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            {!reducedMotion && !webglFallback ? (
              <Suspense
                fallback={
                  <div className="h-72 w-72 rounded-full bg-[#16A34A]/20 vd-orb-fallback" />
                }
              >
                <LazyVoiceSphereWebGL
                  state="idle"
                  size={300}
                  scrollProgressRef={heroScrollRef}
                  interactivePointer={true}
                  onWebGLError={() => setWebglFallback(true)}
                />
              </Suspense>
            ) : (
              <div className="h-64 w-64 rounded-full bg-[#16A34A]/25 border border-emerald-300/30 flex items-center justify-center">
                <Mic className="h-16 w-16 text-emerald-200" />
              </div>
            )}
            <p className="mt-1 text-xs uppercase tracking-widest text-emerald-200/70">
              Interactive 3D Voice Energy Sphere • Move Pointer & Scroll
            </p>
          </div>
        </div>
      </section>

      {/* SCENE 1 — THE BUSINESS PROBLEM */}
      <section className="sc-scene-1 rounded-3xl bg-white border border-[#E2E8DF] p-6 sm:p-10 shadow-xs overflow-hidden">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#16A34A]">
            01 / The Daily Kirana Bottleneck
          </p>
          <TextReveal
            as="h3"
            text="Paper khata notebooks and busy counters slow down every transaction."
            className="mt-2 text-2xl sm:text-4xl font-bold text-[#12372A] font-display leading-tight"
          />
          <p className="mt-3 text-sm sm:text-base text-[#4A5D54]">
            While serving three customers at once, shop owners rarely have free hands to type bills,
            update credit ledgers, or calculate stock balances.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="sc-problem-card-1 rounded-2xl border border-amber-200 bg-[#FFFDF7] p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <h4 className="mt-4 font-bold text-[#12372A]">Handwritten Khata Chaos</h4>
            <p className="mt-1.5 text-xs text-[#4A5D54] leading-relaxed">
              Credit entries scribbled on paper slips get misplaced or disputed at month-end settlement.
            </p>
            <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200/70 p-3 font-mono text-[11px] text-amber-900">
              &ldquo;Ravi — 500? 350? (page torn)&rdquo;
            </div>
          </div>

          <div className="sc-problem-card-2 rounded-2xl border border-rose-200 bg-[#FFF9FA] p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center">
              <FileText className="h-5 w-5" />
            </div>
            <h4 className="mt-4 font-bold text-[#12372A]">Untracked Daily Expenses</h4>
            <p className="mt-1.5 text-xs text-[#4A5D54] leading-relaxed">
              Electricity bills, auto freight, and helper wages leave the cash drawer without digital logs.
            </p>
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200/70 p-3 font-mono text-[11px] text-rose-900">
              &ldquo;Cash short by ₹1,500 tonight&rdquo;
            </div>
          </div>

          <div className="sc-problem-card-3 rounded-2xl border border-[#E2E8DF] bg-[#F7F8F2] p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-[#12372A]/10 text-[#12372A] flex items-center justify-center">
              <Calculator className="h-5 w-5" />
            </div>
            <h4 className="mt-4 font-bold text-[#12372A]">Manual Stock Guesswork</h4>
            <p className="mt-1.5 text-xs text-[#4A5D54] leading-relaxed">
              High-demand staples like Toor Dal and Tea Powder run out before anyone notices.
            </p>
            <div className="mt-4 rounded-xl bg-white border border-[#E2E8DF] p-3 font-mono text-[11px] text-[#4A5D54]">
              &ldquo;How many kg of sugar are left?&rdquo;
            </div>
          </div>
        </div>
      </section>

      {/* SCENE 2 — VOICE CHANGES EVERYTHING (PINNED SCROLLTRIGGER STAGE) */}
      <section className="sc-scene-2 rounded-3xl bg-[#12372A] text-white p-6 sm:p-10 shadow-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-[#4ADE80]">
              02 / Voice Changes Everything
            </p>
            <h3 className="text-2xl sm:text-4xl font-bold font-display leading-tight">
              Speak once. Structured accounting happens automatically.
            </h3>
            <p className="text-sm text-emerald-100/80 leading-relaxed">
              As you scroll, scattered paper entries converge into VoiceDukaan&apos;s real-time
              multilingual voice engine — validating amounts, products, and customer names before
              writing to SQLite.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="sc-chaos-chip-left rounded-full bg-amber-500/20 border border-amber-300/30 px-3 py-1 text-xs text-amber-200">
                Paper Khata Slips
              </span>
              <span className="sc-chaos-chip-right rounded-full bg-rose-500/20 border border-rose-300/30 px-3 py-1 text-xs text-rose-200">
                Manual Calculators
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col items-center justify-center relative py-4">
            <div className="sc-orb-stage-ring rounded-full border border-emerald-400/25 bg-emerald-400/5 p-6">
              {!reducedMotion && !webglFallback ? (
                <Suspense fallback={<div className="h-60 w-60 rounded-full bg-[#16A34A]/20" />}>
                  <LazyVoiceSphereWebGL
                    state={pinnedOrbState}
                    size={260}
                    scrollProgressRef={pinnedOrbScrollRef}
                    interactivePointer={true}
                    onWebGLError={() => setWebglFallback(true)}
                  />
                </Suspense>
              ) : (
                <div className="h-56 w-56 rounded-full bg-[#16A34A]/25 flex items-center justify-center">
                  <Mic className="h-14 w-14 text-emerald-200" />
                </div>
              )}
            </div>
            <span className="mt-3 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-200">
              Orb State: {pinnedOrbState.toUpperCase()}
            </span>
          </div>
        </div>
      </section>

      {/* SCENE 3 — MULTILINGUAL COMMUNICATION (HORIZONTAL SCRUB RIVER) */}
      <section className="sc-scene-3 rounded-3xl bg-white border border-[#E2E8DF] p-6 sm:p-10 shadow-xs overflow-hidden">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#16A34A]">
            03 / Multilingual Fluency
          </p>
          <TextReveal
            as="h3"
            text="Telugu, Hindi, English & natural code-switching."
            className="mt-2 text-2xl sm:text-4xl font-bold text-[#12372A] font-display"
          />
          <p className="mt-2 text-sm text-[#4A5D54]">
            Handles native Telugu & Devanagari scripts alongside Romanized everyday shop speech —
            working offline with zero required external API keys.
          </p>
        </div>

        <div className="overflow-hidden py-2">
          <div className="sc-command-river flex gap-4 w-max">
            {MULTILINGUAL_COMMANDS.map((cmd) => (
              <button
                key={cmd.text}
                type="button"
                onClick={() => launchExampleInVoice(cmd.text)}
                className="vd-press text-left w-72 shrink-0 rounded-2xl border border-[#E2E8DF] bg-[#F7F8F2] p-5 hover:border-[#16A34A] hover:bg-white shadow-xs cursor-pointer"
              >
                <span className="inline-block rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                  {cmd.lang}
                </span>
                <p className="mt-3 text-base font-bold text-[#12372A] leading-snug">
                  &ldquo;{cmd.text}&rdquo;
                </p>
                <p className="mt-2 text-xs font-medium text-[#4A5D54]">{cmd.intent}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SCENE 4 — VOICE BECOMES ACTION */}
      <section className="sc-scene-4 vd-perspective space-y-6">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#16A34A]">
            04 / Voice Becomes Verified Action
          </p>
          <TextReveal
            as="h3"
            text="Every spoken command previews clearly before committing to SQLite."
            className="mt-2 text-2xl sm:text-4xl font-bold text-[#12372A] font-display"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ACTION_PREVIEWS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.command}
                className="sc-action-card rounded-2xl bg-white border border-[#E2E8DF] p-6 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F7F8F2] border border-[#E2E8DF] px-3 py-1 text-xs font-semibold text-[#12372A]">
                      {card.badge}
                    </span>
                    <Icon className="h-5 w-5 text-[#16A34A]" />
                  </div>
                  <p className="mt-4 font-mono text-xs text-[#4A5D54]">
                    &ldquo;{card.command}&rdquo;
                  </p>
                  <h4 className="mt-1.5 text-lg font-bold text-[#12372A]">{card.title}</h4>
                  <p className="mt-1 text-xs text-[#4A5D54] leading-relaxed">{card.detail}</p>
                </div>

                <button
                  type="button"
                  onClick={() => launchExampleInVoice(card.command)}
                  className="vd-press self-start inline-flex items-center gap-1.5 rounded-xl bg-[#12372A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d291f] cursor-pointer"
                >
                  Run This Command <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* SCENE 5 — LIVE BUSINESS INTELLIGENCE */}
      <section className="sc-scene-5 vd-perspective">
        <div className="sc-bi-stage rounded-3xl bg-white border border-[#E2E8DF] p-6 sm:p-10 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E8DF] pb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#16A34A]">
                05 / Real-Time SQLite Intelligence
              </p>
              <h3 className="mt-2 text-2xl sm:text-3xl font-bold text-[#12372A] font-display">
                Live numbers from {summary?.shopName ?? 'your store database'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('reports')}
              className="vd-press inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-4 py-2 text-xs font-semibold text-[#12372A] hover:border-[#16A34A] cursor-pointer"
            >
              View Full Reports <TrendingUp className="h-4 w-4 text-[#16A34A]" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#F7F8F2] p-5 border border-[#E2E8DF]">
              <p className="text-xs font-semibold text-[#4A5D54] uppercase">Today&apos;s Sales</p>
              <p className="mt-2 text-3xl font-extrabold text-[#16A34A] font-display">
                {summary ? formatINR(summary.todaySalesPaise) : '—'}
              </p>
              <p className="mt-1 text-xs text-[#4A5D54]">
                {summary ? `${summary.todaySalesCount} verified bills` : 'Loading SQLite data'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F8F2] p-5 border border-[#E2E8DF]">
              <p className="text-xs font-semibold text-[#4A5D54] uppercase">Outstanding Credit</p>
              <p className="mt-2 text-3xl font-extrabold text-rose-700 font-display">
                {summary ? formatINR(summary.totalOutstandingCreditPaise) : '—'}
              </p>
              <p className="mt-1 text-xs text-[#4A5D54]">
                {summary ? `${summary.creditCustomersCount} pending accounts` : 'Loading SQLite data'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F8F2] p-5 border border-[#E2E8DF]">
              <p className="text-xs font-semibold text-[#4A5D54] uppercase">Low-Stock Alerts</p>
              <p className="mt-2 text-3xl font-extrabold text-amber-700 font-display">
                {summary ? summary.lowStockProducts.length : '—'}
              </p>
              <p className="mt-1 text-xs text-[#4A5D54]">Items at or below threshold</p>
            </div>
          </div>
        </div>
      </section>

      {/* SCENE 6 — FINAL PRODUCT CTA */}
      <section className="sc-scene-6 rounded-3xl bg-[#12372A] text-white p-8 sm:p-12 text-center shadow-xl">
        <p className="text-xs font-bold uppercase tracking-widest text-[#4ADE80]">
          06 / Ready to Operate
        </p>
        <TextReveal
          as="h3"
          text="Your Shop. Your Language. Your Voice."
          className="mt-3 text-3xl sm:text-5xl font-extrabold font-display"
          mode="word"
        />
        <p className="mt-3 max-w-xl mx-auto text-sm text-emerald-100/80">
          Jump straight into VoiceDukaan&apos;s live Voice Assistant or manage your daily bills,
          khata, and inventory from the Dashboard.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <MagneticButton
            type="button"
            onClick={() => setActivePage('voice')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#15803D] cursor-pointer shadow-md"
          >
            <Mic className="h-4 w-4" /> Open Voice Assistant
          </MagneticButton>
          <MagneticButton
            type="button"
            strength={4}
            onClick={() => setActivePage('dashboard')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Go to Dashboard <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        </div>
      </section>
    </div>
  );
}
