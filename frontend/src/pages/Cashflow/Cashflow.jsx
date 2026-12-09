import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Lightbulb,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../api/client';
import { useFinance } from '../../context/FinanceContext';
import { formatCurrency, getCategoryColor } from '../../utils/categories';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const PERIODS = [
  { id: '3m', label: 'Last 3 Months', months: 3 },
  { id: '6m', label: 'Last 6 Months', months: 6 },
  { id: '12m', label: 'Last 12 Months', months: 12 },
];

function formatMonthLabel(ym) {
  if (!ym || typeof ym !== 'string' || !ym.includes('-')) return ym || '';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(new Date(y, m - 1, 1));
}

export default function Cashflow() {
  const { refreshTrigger } = useFinance();
  const forecastSectionRef = useRef(null);

  const [periodId, setPeriodId] = useState('6m');
  const [periodOpen, setPeriodOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [forecast, setForecast] = useState(null);

  const activePeriod = PERIODS.find((p) => p.id === periodId) || PERIODS[1];

  useEffect(() => {
    let mounted = true;
    async function loadCashflow() {
      setLoading(true);
      try {
        const [sumRes, trendRes, fcRes] = await Promise.allSettled([
          api.get('/api/overview/summary'),
          api.get(`/api/overview/monthly-trend?last_months=${activePeriod.months}`),
          api.get('/api/insights/forecast'),
        ]);
        if (!mounted) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (trendRes.status === 'fulfilled') setTrend(trendRes.value || []);
        if (fcRes.status === 'fulfilled') setForecast(fcRes.value);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadCashflow();
    return () => {
      mounted = false;
    };
  }, [refreshTrigger, activePeriod.months]);

  if (loading && !summary) {
    return <LoadingSpinner text="Loading cashflow & forecast..." />;
  }

  const chartData = trend.map((item) => ({
    name: formatMonthLabel(item.month),
    Income: item.income,
    Expenses: item.expenses,
    Net: item.net,
  }));

  const count = trend.length || 1;
  const avgMonthlyIncome = trend.reduce((s, r) => s + (r.income || 0), 0) / count;
  const avgMonthlyExpense = trend.reduce((s, r) => s + (r.expenses || 0), 0) / count;
  const avgMonthlyNet = avgMonthlyIncome - avgMonthlyExpense;

  const currentCash = summary?.current_cash ?? 0;
  const spendable = summary?.spendable ?? 0;
  const safeShare = currentCash > 0 ? Math.round((spendable / currentCash) * 100) : 0;

  const overall = forecast?.overall || {};
  const byCategory = forecast?.by_category || [];
  const hasForecast = Boolean(overall.prediction) && overall.status !== 'no_data';

  const scrollToForecast = () => {
    forecastSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header inside Lavender Gradient Band */}
      <section className="paykey-page-hero">
        <div>
          <h1>Cashflow</h1>
          <p>Visualize your money flow over time</p>
        </div>

        <div className="paykey-hero-controls">
          <div className="relative">
            <button
              type="button"
              onClick={() => setPeriodOpen((prev) => !prev)}
              className="paykey-header-pill"
              aria-expanded={periodOpen}
            >
              <CalendarDays aria-hidden="true" />
              <span>{activePeriod.label}</span>
              <ChevronDown aria-hidden="true" />
            </button>
            {periodOpen && (
              <div className="topbar-dropdown min-w-[180px]" role="menu">
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPeriodId(p.id);
                      setPeriodOpen(false);
                    }}
                    className={`topbar-dropdown-item${p.id === periodId ? ' font-bold text-[var(--color-primary)]' : ''}`}
                  >
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top Row: Cashflow Overview Chart + Gradient Balance & Monthly Summary + Cashflow Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Cashflow Overview Bar Chart */}
        <div className="lg:col-span-6 paykey-card p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0">Cashflow Overview</h2>
            <div className="flex items-center gap-4 text-xs text-[var(--color-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#179b73]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5257b8]" />
                Expenses
              </span>
            </div>
          </div>

          {chartData.length > 0 ? (
            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6} margin={{ top: 10, right: 8, bottom: 0, left: -10 }}>
                  <defs>
                    <linearGradient id="cashIncomeBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#19a382" />
                      <stop offset="100%" stopColor="#28b896" />
                    </linearGradient>
                    <linearGradient id="cashExpenseBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f54b8" />
                      <stop offset="100%" stopColor="#777ce0" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }}
                    width={52}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  />
                  <RechartsTooltip
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{
                      backgroundColor: 'var(--color-card-solid)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '14px',
                      boxShadow: 'var(--shadow-soft)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                  <Bar dataKey="Income" fill="url(#cashIncomeBar)" barSize={20} radius={[8, 8, 4, 4]} />
                  <Bar dataKey="Expenses" fill="url(#cashExpenseBar)" barSize={20} radius={[8, 8, 4, 4]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-[var(--color-text-secondary)]">
              No monthly cashflow records yet. Log income or expenses to compare monthly flow.
            </div>
          )}
        </div>

        {/* Middle Column: Gradient Current Balance + Monthly Summary */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div
            className="rounded-[24px] p-6 text-white relative overflow-hidden shadow-lg flex flex-col justify-between min-h-[156px]"
            style={{ background: 'var(--insight-banner-bg)' }}
          >
            <div className="flex items-center gap-2 text-xs text-white/85 font-semibold">
              <TrendingUp className="w-4 h-4" />
              <span>Current Balance</span>
            </div>
            <div className="flex items-end justify-between gap-2 mt-4">
              <strong className="text-2xl sm:text-3xl font-bold font-tabular tracking-tight">
                {formatCurrency(currentCash)}
              </strong>
              <span className="px-2.5 py-1 rounded-full bg-emerald-400/25 text-emerald-100 text-[11px] font-bold font-tabular">
                {safeShare}% safe
              </span>
            </div>
          </div>

          <div className="paykey-card p-5 flex-1 flex flex-col justify-between space-y-3">
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] m-0">Monthly Summary</h2>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <ArrowDownRight className="w-4 h-4" />
                </span>
                <span className="text-xs text-[var(--color-text-secondary)] truncate">Avg. Monthly Income</span>
              </div>
              <strong className="text-sm font-bold text-[var(--color-text-primary)] font-tabular shrink-0">
                {formatCurrency(avgMonthlyIncome)}
              </strong>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
                <span className="text-xs text-[var(--color-text-secondary)] truncate">Avg. Monthly Expense</span>
              </div>
              <strong className="text-sm font-bold text-[var(--color-text-primary)] font-tabular shrink-0">
                {formatCurrency(avgMonthlyExpense)}
              </strong>
            </div>

            <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
              <span className="text-[var(--color-text-secondary)]">Avg. Monthly Net</span>
              <strong className={`font-bold font-tabular ${avgMonthlyNet >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {avgMonthlyNet >= 0 ? '+' : ''}{formatCurrency(avgMonthlyNet)}
              </strong>
            </div>
          </div>
        </div>

        {/* Right Column: Cashflow Insights Card */}
        <div className="lg:col-span-3 paykey-card p-6 flex flex-col items-center justify-between text-center">
          <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0 self-start">
            Cashflow Insights
          </h2>

          <div className="my-4 space-y-2">
            <span className="w-11 h-11 rounded-2xl bg-accent-50 text-[var(--color-primary)] flex items-center justify-center mx-auto">
              <Lightbulb className="w-5 h-5" />
            </span>
            <p className="text-sm font-bold text-[var(--color-text-primary)] m-0 pt-1">
              {hasForecast
                ? `Projected outflow: ${formatCurrency(overall.prediction)}`
                : `Avg net savings: ${formatCurrency(avgMonthlyNet)}/mo`}
            </p>
            <p className="text-xs text-[var(--color-text-secondary)] m-0 leading-relaxed">
              {hasForecast
                ? `Estimated by ${overall.best_model || 'forecast model'} from your historical ledger.`
                : 'Log additional months of expenses to unlock automated next-month outflow forecasts.'}
            </p>
          </div>

          <button
            type="button"
            onClick={scrollToForecast}
            className="px-5 py-2.5 rounded-full bg-[var(--surface-raised)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] inline-flex items-center gap-2 cursor-pointer"
          >
            <span>View Forecast</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Bottom Section: Next-Month Expense Forecast */}
      <section ref={forecastSectionRef} className="space-y-4 pt-1">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-text-primary)] m-0">Next-Month Expense Forecast</h2>
            <p className="text-xs text-[var(--color-text-secondary)] m-0 mt-0.5">
              Projected expenses and confidence bounds based on your recorded history.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="paykey-card p-5">
            <span className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
              Predicted Next-Month Outflow
            </span>
            <div className="text-2xl font-bold text-[var(--color-text-primary)] mt-2 font-tabular">
              {hasForecast ? formatCurrency(overall.prediction) : 'Insufficient Data'}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 m-0">
              Best model: <strong className="text-[var(--color-primary)]">{overall.best_model || 'None'}</strong>
            </p>
          </div>

          <div className="paykey-card p-5">
            <span className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
              80% Confidence Range
            </span>
            <div className="text-lg font-bold text-[var(--color-text-primary)] mt-2 font-tabular">
              {overall.interval_80
                ? `${formatCurrency(overall.interval_80[0])} – ${formatCurrency(overall.interval_80[1])}`
                : 'N/A'}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 m-0">
              Expected range under typical spending variations
            </p>
          </div>

          <div className="paykey-card p-5">
            <span className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider">
              95% Outer Bounds
            </span>
            <div className="text-lg font-bold text-[var(--color-text-primary)] mt-2 font-tabular">
              {overall.interval_95
                ? `${formatCurrency(overall.interval_95[0])} – ${formatCurrency(overall.interval_95[1])}`
                : 'N/A'}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 m-0">
              Accounts for potential irregular spending spikes
            </p>
          </div>
        </div>

        {byCategory.length > 0 ? (
          <div className="paykey-card p-6 space-y-4">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] m-0">
              Projected Spending by Category
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-raised)] text-[var(--color-text-secondary)] font-semibold border-b border-[var(--color-border)]">
                  <tr>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Predicted Amount</th>
                    <th className="py-3 px-4 text-right">History Avg</th>
                    <th className="py-3 px-4">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {byCategory.map((c, idx) => (
                    <tr key={c.category || idx} className="hover:bg-[var(--surface-raised)]">
                      <td className="py-3 px-4 font-semibold text-[var(--color-text-primary)]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: getCategoryColor(c.category) }}
                            aria-hidden="true"
                          />
                          {c.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-tabular font-bold text-[var(--color-text-primary)]">
                        {formatCurrency(c.forecast || c.predicted_amount || 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-tabular text-[var(--color-text-secondary)]">
                        {formatCurrency(c.historical_avg || 0)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                            c.trend === 'increasing'
                              ? 'bg-rose-500/12 text-rose-600'
                              : c.trend === 'decreasing'
                              ? 'bg-emerald-500/12 text-emerald-600'
                              : 'bg-[var(--surface-raised)] text-[var(--color-text-secondary)]'
                          }`}
                        >
                          {c.trend || 'stable'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="paykey-card p-8 text-center text-xs text-[var(--color-text-secondary)]">
            Need more expense history across categories to generate a category-level forecast.
          </div>
        )}
      </section>
    </div>
  );
}
