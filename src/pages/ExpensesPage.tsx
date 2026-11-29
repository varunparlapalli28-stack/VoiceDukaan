import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, ReceiptIndianRupee, RotateCcw, Search } from 'lucide-react';
import type { Expense, ExpenseCategory } from '@shared/types';
import { AnimatedCounter } from '../components/motion/AnimatedCounter';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { EXPENSE_CATEGORY_LABELS } from '../i18n/translations';
import { api, newIdempotencyKey } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';

const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];

export function ExpensesPage() {
  const { t, dataVersion, triggerDataRefresh } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totals, setTotals] = useState({ todayTotalPaise: 0, monthTotalPaise: 0 });
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Form
  const [category, setCategory] = useState<ExpenseCategory>('utilities');
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [submitting, setSubmitting] = useState(false);

  const loadExpenses = async () => {
    try {
      const res = await api.listExpenses({ category: categoryFilter, search });
      setExpenses(res.expenses);
      setTotals(res.totals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expenses');
    }
  };

  useEffect(() => {
    void loadExpenses();
  }, [dataVersion, categoryFilter, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.createExpense({
        category,
        amountPaise: Math.round(Number(amountRupees) * 100),
        description,
        paymentMethod,
        idempotencyKey: newIdempotencyKey(),
      });
      setAmountRupees('');
      setDescription('');
      triggerDataRefresh();
      await loadExpenses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (id: number) => {
    try {
      await api.reverseExpense(id);
      triggerDataRefresh();
      await loadExpenses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reverse expense');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.nav.expenses}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">
            Today:{' '}
            <AnimatedCounter
              value={totals.todayTotalPaise}
              formatter={formatINR}
              className="font-bold text-amber-700"
            />{' '}
            • This Month:{' '}
            <AnimatedCounter
              value={totals.monthTotalPaise}
              formatter={formatINR}
              className="font-bold text-[#12372A]"
            />
          </p>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ScrollReveal className="lg:col-span-4 h-fit">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4"
          >
          <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#16A34A]" /> Record Expense
          </h3>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2.5 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">{t.common.amountInr}</span>
            <input
              type="number"
              min="1"
              step="0.5"
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="e.g. 1500"
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Description</span>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Current bill"
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            {(['cash', 'upi'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                className={`rounded-xl py-2 text-xs font-semibold uppercase border cursor-pointer ${
                  paymentMethod === m
                    ? 'bg-[#12372A] text-white border-[#12372A]'
                    : 'bg-[#F7F8F2] text-[#4A5D54] border-[#E2E8DF]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="vd-press w-full rounded-xl bg-[#12372A] py-2.5 text-sm font-semibold text-white hover:bg-[#0d291f] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Save Expense'}
          </button>
        </form>
        </ScrollReveal>

        <ScrollReveal delay={0.05} className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#4A5D54] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.common.search}
                className="w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-sm"
            >
              <option value="all">{t.common.all} Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {EXPENSE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-[#E2E8DF]">
            {expenses.map((exp) => (
              <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <ReceiptIndianRupee className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="font-semibold text-sm text-[#0F1F18]">{exp.description}</span>
                    <span className="rounded-md bg-[#F7F8F2] border border-[#E2E8DF] px-2 py-0.5 text-[11px] text-[#4A5D54]">
                      {EXPENSE_CATEGORY_LABELS[exp.category]}
                    </span>
                    {exp.isDemo && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        {t.common.demoBadge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4A5D54] mt-0.5">
                    {formatDateShort(exp.expenseDate)} • {exp.paymentMethod.toUpperCase()}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-bold ${
                      exp.status === 'reversed' ? 'line-through text-slate-400' : 'text-amber-800'
                    }`}
                  >
                    {formatINR(exp.amountPaise)}
                  </span>
                  {exp.status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => void handleReverse(exp.id)}
                      className="vd-press inline-flex items-center gap-1 rounded-lg border border-[#E2E8DF] px-2.5 py-1 text-xs font-medium text-[#4A5D54] hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t.common.reverse}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
