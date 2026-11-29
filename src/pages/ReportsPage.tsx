import { useEffect, useState } from 'react';
import { Download, Info } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportsPayload } from '@shared/types';
import { AnimatedCounter } from '../components/motion/AnimatedCounter';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { StaggerGroup, StaggerItem } from '../components/motion/StaggerGroup';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { EXPENSE_CATEGORY_LABELS } from '../i18n/translations';
import { api } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';

export function ReportsPage() {
  const { t, dataVersion } = useApp();
  const { reducedMotion } = useMotionPreference();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const sevenDaysAgo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
    new Date(Date.now() - 6 * 86_400_000),
  );

  const [fromDate, setFromDate] = useState(sevenDaysAgo);
  const [toDate, setToDate] = useState(today);
  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getReports(fromDate, toDate)
      .then((res) => {
        setReport(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reports'));
  }, [fromDate, toDate, dataVersion]);

  const exportUrl = `/api/reports/export.csv?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.nav.reports}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">
            Live SQLite financial, credit, and inventory summaries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="vd-input rounded-xl border border-[#E2E8DF] bg-white px-3 py-2 text-xs font-medium"
          />
          <span className="text-xs text-[#4A5D54]">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="vd-input rounded-xl border border-[#E2E8DF] bg-white px-3 py-2 text-xs font-medium"
          />
          <a
            href={exportUrl}
            download
            className="vd-press inline-flex items-center gap-1.5 rounded-xl bg-[#12372A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d291f]"
          >
            <Download className="h-3.5 w-3.5" />
            {t.common.exportCsv}
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      {report && (
        <>
          {/* Summary Grid */}
          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StaggerItem className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D54]">
                Sales Summary ({report.salesSummary.transactionCount} bills)
              </p>
              <p className="text-2xl font-bold text-[#12372A] font-display">
                <AnimatedCounter value={report.salesSummary.totalSalesPaise} formatter={formatINR} />
              </p>
              <div className="text-xs text-[#4A5D54] space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Cash Sales</span>
                  <span className="font-semibold text-[#0F1F18]">
                    {formatINR(report.salesSummary.cashSalesPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>UPI Sales</span>
                  <span className="font-semibold text-[#0F1F18]">
                    {formatINR(report.salesSummary.upiSalesPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Credit Sales</span>
                  <span className="font-semibold text-[#0F1F18]">
                    {formatINR(report.salesSummary.creditSalesPaise)}
                  </span>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D54]">
                Expenses ({report.expenseSummary.transactionCount} entries)
              </p>
              <p className="text-2xl font-bold text-amber-700 font-display">
                <AnimatedCounter value={report.expenseSummary.totalExpensesPaise} formatter={formatINR} />
              </p>
              <div className="text-xs text-[#4A5D54] space-y-1 pt-1">
                {report.expenseSummary.byCategory.slice(0, 4).map((c) => (
                  <div key={c.category} className="flex justify-between">
                    <span>{EXPENSE_CATEGORY_LABELS[c.category]}</span>
                    <span className="font-semibold text-[#0F1F18]">{formatINR(c.totalPaise)}</span>
                  </div>
                ))}
              </div>
            </StaggerItem>

            <StaggerItem className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D54]">
                Net Cash Flow (Not Accounting Profit)
              </p>
              <p className="text-2xl font-bold text-[#16A34A] font-display">
                <AnimatedCounter value={report.cashFlowSummary.netCashFlowPaise} formatter={formatINR} />
              </p>
              <div className="text-xs text-[#4A5D54] space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Cash + UPI + Repayments</span>
                  <span className="font-semibold text-[#15803D]">
                    {formatINR(report.cashFlowSummary.cashInflowPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Operating Expenses</span>
                  <span className="font-semibold text-amber-700">
                    −{formatINR(report.cashFlowSummary.cashOutflowPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Item COGS</span>
                  <span className="font-semibold text-[#0F1F18]">
                    {formatINR(report.salesSummary.estimatedCogsPaise)}
                  </span>
                </div>
              </div>
            </StaggerItem>
          </StaggerGroup>

          <ScrollReveal distance={8}>
            <div className="rounded-xl bg-white border border-[#E2E8DF] p-3.5 flex items-start gap-2.5 text-xs text-[#4A5D54]">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#12372A]" />
              <p>{report.cashFlowSummary.note}</p>
            </div>
          </ScrollReveal>

          {/* Trend Chart */}
          <ScrollReveal className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#12372A] mb-4">Daily Cash Flow & Sales Trend</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={report.dailySeries.map((d) => ({
                    date: formatDateShort(d.date),
                    Sales: Math.round(d.salesPaise / 100),
                    Expenses: Math.round(d.expensesPaise / 100),
                    NetCashFlow: Math.round(d.netCashFlowPaise / 100),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8DF" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#4A5D54' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#4A5D54' }} />
                  <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                  <Line type="monotone" dataKey="Sales" stroke="#16A34A" strokeWidth={2.5} isAnimationActive={!reducedMotion} />
                  <Line type="monotone" dataKey="Expenses" stroke="#D97706" strokeWidth={2} isAnimationActive={!reducedMotion} />
                  <Line type="monotone" dataKey="NetCashFlow" stroke="#12372A" strokeWidth={2} isAnimationActive={!reducedMotion} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ScrollReveal>

          {/* Outstanding Credit & Low Stock Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#12372A] mb-3">Outstanding Customer Credit</h3>
              {report.outstandingCredits.length === 0 ? (
                <p className="text-xs text-[#4A5D54]">No pending credit balances.</p>
              ) : (
                <div className="divide-y divide-[#E2E8DF]">
                  {report.outstandingCredits.map((c) => (
                    <div key={c.id} className="py-2 flex justify-between text-xs">
                      <span className="font-semibold text-[#0F1F18]">{c.name}</span>
                      <span className="font-bold text-rose-700">{formatINR(c.balancePaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#12372A] mb-3">Low-Stock Report</h3>
              {report.lowStockProducts.length === 0 ? (
                <p className="text-xs text-[#4A5D54]">No items below threshold.</p>
              ) : (
                <div className="divide-y divide-[#E2E8DF]">
                  {report.lowStockProducts.map((p) => (
                    <div key={p.id} className="py-2 flex justify-between text-xs">
                      <span className="font-semibold text-[#0F1F18]">{p.name}</span>
                      <span className="font-bold text-amber-800">
                        {p.stockQty} / {p.lowStockThreshold} {p.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
