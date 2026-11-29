import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  IndianRupee,
  Mic,
  PackagePlus,
  PlusCircle,
  ReceiptIndianRupee,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardSummary } from '@shared/types';
import { MagneticButton } from '../components/motion/MagneticButton';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { StaggerGroup, StaggerItem } from '../components/motion/StaggerGroup';
import { TextReveal } from '../components/motion/TextReveal';
import { StatCard } from '../components/StatCard';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { usePointerMotion } from '../hooks/usePointerMotion';
import { EXPENSE_CATEGORY_LABELS } from '../i18n/translations';
import { api } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';
import { ensureGsapRegistered } from '../lib/gsapSetup';
import { MOTION_EASING } from '../lib/motionConfig';

const LazyVoiceSphereWebGL = lazy(() => import('../components/webgl/VoiceSphereWebGL'));

const PIE_COLORS = ['#12372A', '#16A34A', '#4ADE80', '#D97706', '#0D9488', '#64748B'];

export function DashboardPage() {
  const { t, dataVersion, setActivePage } = useApp();
  const { speechSupported, startListening } = useVoice();
  const { reducedMotion } = useMotionPreference();
  const heroSpotlightRef = usePointerMotion<HTMLDivElement>();
  const dashRootRef = useRef<HTMLDivElement | null>(null);
  const heroOrbScrollRef = useRef(0);
  const [webglFallback, setWebglFallback] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api
      .getDashboard()
      .then((data) => {
        if (mounted) {
          setSummary(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [dataVersion]);

  // Coordinated GSAP ScrollTrigger scroll-linked hero sphere + chart perspective reveal
  useEffect(() => {
    const root = dashRootRef.current;
    if (!root || reducedMotion || !summary) return;
    const gsap = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      gsap.to('.dash-hero-stage', {
        y: -14,
        ease: 'none',
        scrollTrigger: {
          trigger: '.dash-hero-stage',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.7,
          onUpdate: (self) => {
            heroOrbScrollRef.current = self.progress;
          },
        },
      });

      gsap.fromTo(
        '.dash-chart-panel',
        { y: 24, scale: 0.985 },
        {
          y: 0,
          scale: 1,
          stagger: 0.1,
          duration: 0.6,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.dash-charts-row',
            start: 'top 90%',
            once: true,
          },
        },
      );
    }, root);

    return () => ctx.revert();
  }, [reducedMotion, summary !== null]);

  if (loading && !summary) {
    return (
      <div className="space-y-4">
        <div className="h-52 rounded-3xl bg-white border border-[#E2E8DF] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#E2E8DF] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-rose-800">
        {error || 'Unable to load dashboard summary.'}
      </div>
    );
  }

  const chartData = summary.weeklySales.map((d) => ({
    name: d.label,
    Sales: Math.round(d.salesPaise / 100),
    Expenses: Math.round(d.expensesPaise / 100),
  }));

  const pieData = summary.expenseBreakdown.map((e) => ({
    name: EXPENSE_CATEGORY_LABELS[e.category] ?? e.category,
    value: Math.round(e.totalPaise / 100),
  }));

  return (
    <div ref={dashRootRef} className="space-y-6">
      {/* Compact Cinematic 3D WebGL Hero Stage (never obstructs operational tools) */}
      <div
        ref={heroSpotlightRef}
        className="dash-hero-stage vd-spotlight-forest relative rounded-3xl bg-gradient-to-br from-[#0B2219] via-[#12372A] to-[#113D2E] text-white p-6 sm:p-8 shadow-lg overflow-hidden"
      >
        <div aria-hidden="true" className="vd-mesh-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#16A34A]/20 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 min-w-0 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-200">
              <Mic className="h-3.5 w-3.5" /> Voice-First Kirana Command Center
            </span>
            <TextReveal
              as="h2"
              text="Speak a sale, credit, expense, or stock query in Telugu, English, or Hindi"
              className="text-xl sm:text-3xl font-extrabold font-display leading-tight tracking-tight"
              mode="word"
            />
            <p className="text-xs sm:text-sm text-emerald-100/85 max-w-2xl">
              Try &ldquo;Ravi ki 500 rupayalu appu rayi&rdquo; or &ldquo;Ee roju sales entha?&rdquo; —
              with instant preview, voice corrections, and SQLite persistence.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <MagneticButton
                type="button"
                onClick={() => {
                  setActivePage('voice');
                  if (speechSupported) startListening();
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#15803D] cursor-pointer shadow-sm"
              >
                <Mic className="h-4 w-4" />
                {t.voice.tapToSpeak}
              </MagneticButton>
              <MagneticButton
                type="button"
                strength={4}
                onClick={() => setActivePage('showcase')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-emerald-300" />
                Launch Interactive Story
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            {!reducedMotion && !webglFallback ? (
              <Suspense
                fallback={<div className="h-48 w-48 rounded-full bg-[#16A34A]/20 vd-orb-fallback" />}
              >
                <LazyVoiceSphereWebGL
                  state="idle"
                  size={208}
                  scrollProgressRef={heroOrbScrollRef}
                  interactivePointer={true}
                  onWebGLError={() => setWebglFallback(true)}
                />
              </Suspense>
            ) : (
              <div className="h-40 w-40 rounded-full bg-[#16A34A]/25 border border-emerald-300/30 flex items-center justify-center">
                <Mic className="h-12 w-12 text-emerald-200" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Demo Data Notice */}
      {summary.hasDemoRecords && (
        <ScrollReveal distance={8}>
          <div className="rounded-xl bg-white border border-[#E2E8DF] px-4 py-2.5 text-xs text-[#4A5D54] flex items-center justify-between gap-2">
            <span>{t.dashboard.demoNotice}</span>
            <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-semibold text-amber-800">
              {t.common.demoBadge} Active
            </span>
          </div>
        </ScrollReveal>
      )}

      {/* Staggered KPI Cards */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StaggerItem>
          <StatCard
            title={t.dashboard.todaySales}
            value={formatINR(summary.todaySalesPaise)}
            numericValue={summary.todaySalesPaise}
            formatter={formatINR}
            subtitle={`${summary.todaySalesCount} bills today`}
            icon={<TrendingUp className="h-5 w-5" />}
            accent="emerald"
            onClick={() => setActivePage('sales')}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title={t.dashboard.todayExpenses}
            value={formatINR(summary.todayExpensesPaise)}
            numericValue={summary.todayExpensesPaise}
            formatter={formatINR}
            subtitle={`${summary.todayExpensesCount} expenses today`}
            icon={<ReceiptIndianRupee className="h-5 w-5" />}
            accent="amber"
            onClick={() => setActivePage('expenses')}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title={t.dashboard.netCashFlow}
            value={formatINR(summary.netCashFlowTodayPaise)}
            numericValue={summary.netCashFlowTodayPaise}
            formatter={formatINR}
            subtitle={`Cash/UPI + ${formatINR(summary.todayRepaymentsPaise)} repaid − expenses`}
            icon={<Wallet className="h-5 w-5" />}
            accent="forest"
            onClick={() => setActivePage('reports')}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title={t.dashboard.outstandingCredit}
            value={formatINR(summary.totalOutstandingCreditPaise)}
            numericValue={summary.totalOutstandingCreditPaise}
            formatter={formatINR}
            subtitle={`${summary.creditCustomersCount} customers pending`}
            icon={<BookOpenCheck className="h-5 w-5" />}
            accent="rose"
            onClick={() => setActivePage('credit')}
          />
        </StaggerItem>
      </StaggerGroup>

      {/* Quick Actions */}
      <ScrollReveal>
        <div className="rounded-2xl bg-white border border-[#E2E8DF] p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D54] mb-3">
            {t.dashboard.quickActions}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setActivePage('sales')}
              className="vd-press flex items-center gap-2 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm font-semibold text-[#12372A] hover:border-[#16A34A] hover:bg-white cursor-pointer"
            >
              <PlusCircle className="h-4 w-4 text-[#16A34A]" />
              {t.dashboard.newSale}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('expenses')}
              className="vd-press flex items-center gap-2 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm font-semibold text-[#12372A] hover:border-[#16A34A] hover:bg-white cursor-pointer"
            >
              <IndianRupee className="h-4 w-4 text-amber-600" />
              {t.dashboard.newExpense}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('credit')}
              className="vd-press flex items-center gap-2 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm font-semibold text-[#12372A] hover:border-[#16A34A] hover:bg-white cursor-pointer"
            >
              <BookOpenCheck className="h-4 w-4 text-[#12372A]" />
              {t.dashboard.recordCredit}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('inventory')}
              className="vd-press flex items-center gap-2 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm font-semibold text-[#12372A] hover:border-[#16A34A] hover:bg-white cursor-pointer"
            >
              <PackagePlus className="h-4 w-4 text-[#16A34A]" />
              {t.dashboard.addStock}
            </button>
          </div>
        </div>
      </ScrollReveal>

      {/* Charts Row */}
      <div className="dash-charts-row grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="dash-chart-panel lg:col-span-2 rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#12372A] mb-4">{t.dashboard.weeklySalesChart}</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8DF" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4A5D54' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4A5D54' }} />
                <Tooltip
                  formatter={(value: number) => [`₹${value.toLocaleString('en-IN')}`, '']}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8DF' }}
                />
                <Bar
                  dataKey="Sales"
                  fill="#16A34A"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={!reducedMotion}
                  animationDuration={700}
                />
                <Bar
                  dataKey="Expenses"
                  fill="#12372A"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={!reducedMotion}
                  animationDuration={850}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dash-chart-panel rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#12372A] mb-4">
            {t.dashboard.expenseBreakdown}
          </h3>
          {pieData.length === 0 ? (
            <p className="text-sm text-[#4A5D54] py-16 text-center">No expenses recorded yet.</p>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={72}
                      paddingAngle={3}
                      isAnimationActive={!reducedMotion}
                      animationDuration={750}
                    >
                      {pieData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {pieData.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#4A5D54]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-semibold text-[#0F1F18]">
                      ₹{entry.value.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Low Stock Alerts & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ScrollReveal className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              {t.dashboard.lowStockAlerts}
            </h3>
            <button
              type="button"
              onClick={() => setActivePage('inventory')}
              className="text-xs font-semibold text-[#16A34A] hover:underline cursor-pointer"
            >
              Manage Stock
            </button>
          </div>
          {summary.lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#4A5D54] py-6 text-center">{t.dashboard.noLowStock}</p>
          ) : (
            <div className="space-y-2.5">
              {summary.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 transition-colors hover:bg-amber-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0F1F18]">{p.name}</span>
                      {p.isDemo && (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#4A5D54] border border-[#E2E8DF]">
                          {t.common.demoBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A5D54]">
                      Threshold: {p.lowStockThreshold} {p.unit}
                    </p>
                  </div>
                  <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                    {p.stockQty} {p.unit} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </ScrollReveal>

        <ScrollReveal delay={0.06} className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#12372A]">{t.dashboard.recentTransactions}</h3>
            <button
              type="button"
              onClick={() => setActivePage('sales')}
              className="text-xs font-semibold text-[#16A34A] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-[#E2E8DF]">
            {summary.recentTransactions.map((tx, idx) => {
              const isOutflow = tx.kind === 'expense' || tx.kind === 'credit';
              return (
                <motion.div
                  key={`${tx.kind}-${tx.id}`}
                  initial={reducedMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: Math.min(idx * 0.03, 0.2),
                    ease: MOTION_EASING.tactile,
                  }}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isOutflow ? 'bg-amber-50 text-amber-700' : 'bg-[#DCFCE7] text-[#15803D]'
                      }`}
                    >
                      {isOutflow ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#0F1F18] truncate">{tx.title}</p>
                        {tx.isDemo && (
                          <span className="shrink-0 rounded bg-[#F7F8F2] px-1.5 py-0.5 text-[10px] font-medium text-[#4A5D54] border border-[#E2E8DF]">
                            {t.common.demoBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A5D54] truncate">
                        {tx.subtitle} • {formatDateShort(tx.date)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold ${
                        tx.status === 'reversed'
                          ? 'line-through text-slate-400'
                          : isOutflow
                            ? 'text-amber-800'
                            : 'text-[#15803D]'
                      }`}
                    >
                      {formatINR(tx.amountPaise)}
                    </p>
                    {tx.status === 'reversed' && (
                      <span className="text-[10px] font-medium text-rose-600">
                        {t.common.reversed}
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
