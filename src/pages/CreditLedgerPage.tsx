import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpenCheck, Plus, RotateCcw, Search, UserPlus } from 'lucide-react';
import type { CreditTransaction, Customer } from '@shared/types';
import { AnimatedCounter } from '../components/motion/AnimatedCounter';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { api, newIdempotencyKey } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';

export function CreditLedgerPage() {
  const { t, dataVersion, triggerDataRefresh } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [entryCustomerId, setEntryCustomerId] = useState<string>('');
  const [entryType, setEntryType] = useState<'credit' | 'repayment'>('credit');
  const [amountRupees, setAmountRupees] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const loadCreditData = async () => {
    try {
      const [custRes, txRes] = await Promise.all([
        api.listCustomers({ search, pendingOnly }),
        api.listCreditTransactions(selectedCustomerId ?? undefined),
      ]);
      setCustomers(custRes.customers);
      setTransactions(txRes.transactions);
      if (!entryCustomerId && custRes.customers.length > 0) {
        setEntryCustomerId(String(custRes.customers[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load credit ledger');
    }
  };

  useEffect(() => {
    void loadCreditData();
  }, [dataVersion, search, pendingOnly, selectedCustomerId]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.createCustomer({ name: newName, phone: newPhone || undefined });
      setNewName('');
      setNewPhone('');
      setEntryCustomerId(String(res.customer.id));
      triggerDataRefresh();
      await loadCreditData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add customer');
    }
  };

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.recordCreditEntry({
        customerId: Number(entryCustomerId),
        type: entryType,
        amountPaise: Math.round(Number(amountRupees) * 100),
        dueDate: entryType === 'credit' && dueDate ? dueDate : null,
        notes: notes.trim() || undefined,
        idempotencyKey: newIdempotencyKey(),
      });
      setAmountRupees('');
      setNotes('');
      triggerDataRefresh();
      await loadCreditData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record credit entry');
    }
  };

  const handleReverseTx = async (id: number) => {
    try {
      await api.reverseCreditTransaction(id);
      triggerDataRefresh();
      await loadCreditData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reverse transaction');
    }
  };

  const totalOutstanding = customers.reduce((sum, c) => sum + c.balancePaise, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.nav.credit}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">
            Total Outstanding Credit:{' '}
            <AnimatedCounter
              value={totalOutstanding}
              formatter={formatINR}
              className="font-bold text-rose-700"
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
        {/* Left column: Record Credit/Repayment + Add Customer */}
        <ScrollReveal className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleRecordEntry}
            className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-3.5"
          >
            <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#16A34A]" /> Record Credit or Repayment
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEntryType('credit')}
                className={`rounded-xl py-2 text-xs font-semibold border cursor-pointer ${
                  entryType === 'credit'
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-[#F7F8F2] text-[#4A5D54] border-[#E2E8DF]'
                }`}
              >
                Give Credit (Appu)
              </button>
              <button
                type="button"
                onClick={() => setEntryType('repayment')}
                className={`rounded-xl py-2 text-xs font-semibold border cursor-pointer ${
                  entryType === 'repayment'
                    ? 'bg-[#16A34A] text-white border-[#16A34A]'
                    : 'bg-[#F7F8F2] text-[#4A5D54] border-[#E2E8DF]'
                }`}
              >
                Repayment Received
              </button>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Customer</span>
              <select
                required
                value={entryCustomerId}
                onChange={(e) => setEntryCustomerId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Balance: {formatINR(c.balancePaise)})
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
                placeholder="e.g. 500"
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>

            {entryType === 'credit' && (
              <label className="block text-xs">
                <span className="font-semibold text-[#4A5D54]">Due Date (Optional)</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
                />
              </label>
            )}

            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Notes</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Groceries / partial payment..."
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#12372A] py-2.5 text-sm font-semibold text-white hover:bg-[#0d291f] cursor-pointer"
            >
              Save Ledger Entry
            </button>
          </form>

          <form
            onSubmit={handleCreateCustomer}
            className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#16A34A]" /> Add New Customer
            </h3>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Customer name"
              className="w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone number (optional)"
              className="w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="vd-press w-full rounded-xl border border-[#12372A] py-2 text-sm font-semibold text-[#12372A] hover:bg-[#F7F8F2] cursor-pointer"
            >
              Create Customer
            </button>
          </form>
        </ScrollReveal>

        {/* Right column: Customers List & Ledger History */}
        <ScrollReveal delay={0.05} className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#4A5D54] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer by name or phone..."
                  className="w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12372A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pendingOnly}
                  onChange={(e) => setPendingOnly(e.target.checked)}
                  className="rounded border-[#E2E8DF]"
                />
                Pending Balance Only
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customers.map((c) => {
                const selected = selectedCustomerId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCustomerId(selected ? null : c.id)}
                    className={`text-left rounded-xl border p-3.5 transition cursor-pointer ${
                      selected
                        ? 'border-[#16A34A] bg-[#DCFCE7]/30'
                        : 'border-[#E2E8DF] bg-[#F7F8F2]/60 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <BookOpenCheck className="h-4 w-4 text-[#12372A]" />
                          <span className="font-bold text-sm text-[#0F1F18]">{c.name}</span>
                          {c.isDemo && (
                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] border border-[#E2E8DF] text-[#4A5D54]">
                              {t.common.demoBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#4A5D54] mt-0.5">
                          {c.phone || 'No phone'}
                          {c.nextDueDate && c.balancePaise > 0
                            ? ` • Due: ${formatDateShort(c.nextDueDate)}`
                            : ''}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-bold ${
                          c.balancePaise > 0 ? 'text-rose-700' : 'text-[#16A34A]'
                        }`}
                      >
                        {formatINR(c.balancePaise)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Credit Transaction History */}
          <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#12372A]">
                {selectedCustomerId
                  ? `History for ${customers.find((c) => c.id === selectedCustomerId)?.name ?? 'Customer'}`
                  : 'All Credit & Repayment History'}
              </h3>
              {selectedCustomerId && (
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="text-xs font-semibold text-[#16A34A] hover:underline cursor-pointer"
                >
                  Show All Customers
                </button>
              )}
            </div>

            <div className="divide-y divide-[#E2E8DF]">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0F1F18]">{tx.customerName}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          tx.type === 'credit'
                            ? 'bg-rose-50 text-rose-700'
                            : tx.type === 'repayment'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {tx.type}
                      </span>
                      {tx.isDemo && (
                        <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] text-amber-800">
                          {t.common.demoBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A5D54] truncate">
                      {formatDateShort(tx.txDate)}
                      {tx.notes ? ` • ${tx.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        tx.status === 'reversed'
                          ? 'line-through text-slate-400'
                          : tx.type === 'repayment'
                            ? 'text-[#15803D]'
                            : 'text-rose-700'
                      }`}
                    >
                      {tx.type === 'repayment' ? '−' : '+'}
                      {formatINR(tx.amountPaise)}
                    </span>
                    {tx.status === 'completed' && tx.type !== 'reversal' && !tx.saleId && (
                      <button
                        type="button"
                        onClick={() => void handleReverseTx(tx.id)}
                        className="vd-press inline-flex items-center gap-1 rounded-lg border border-[#E2E8DF] px-2 py-1 text-xs text-[#4A5D54] hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
