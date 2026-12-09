import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  PieChart as PieChartIcon,
  Search,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../api/client';
import { useFinance } from '../../context/FinanceContext';
import { formatCurrency, getCategoryColorMap } from '../../utils/categories';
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
  return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(y, m - 1, 1));
}

function MiniSparkline({ data, dataKey, stroke, gradientId }) {
  if (!data || data.length === 0) return null;
  return (
    <div className="h-12 w-full mt-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={stroke}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Analytics() {
  const { refreshTrigger, filterByCategory } = useFinance();
  const navigate = useNavigate();

  const [today] = useState(() => new Date());
  const [periodId, setPeriodId] = useState('6m');
  const [periodOpen, setPeriodOpen] = useState(false);
  const [mixScope, setMixScope] = useState('month');

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [categoryMix, setCategoryMix] = useState([]);
  const [anomalies, setAnomalies] = useState(null);
  const [patterns, setPatterns] = useState(null);
  const [categorizerStatus, setCategorizerStatus] = useState(null);
  const [testDesc, setTestDesc] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [testingCategory, setTestingCategory] = useState(false);

  const activePeriod = PERIODS.find((p) => p.id === periodId) || PERIODS[1];
  const currentMonthStr = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [today]);

  useEffect(() => {
    let mounted = true;
    async function loadAnalytics() {
      setLoading(true);
      try {
        const mixQuery = mixScope === 'month' ? currentMonthStr : 'all';
        const [sumRes, trendRes, mixRes, anomRes, patRes, catRes] = await Promise.allSettled([
          api.get('/api/overview/summary'),
          api.get(`/api/overview/monthly-trend?last_months=${activePeriod.months}`),
          api.get(`/api/overview/category-mix?month=${mixQuery}`),
          api.get('/api/insights/anomalies'),
          api.get('/api/insights/patterns'),
          api.get('/api/insights/categorization'),
        ]);
        if (!mounted) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (trendRes.status === 'fulfilled') setTrend(trendRes.value || []);
        if (mixRes.status === 'fulfilled') setCategoryMix(mixRes.value || []);
        if (anomRes.status === 'fulfilled') setAnomalies(anomRes.value);
        if (patRes.status === 'fulfilled') setPatterns(patRes.value);
        if (catRes.status === 'fulfilled') setCategorizerStatus(catRes.value);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadAnalytics();
    return () => {
      mounted = false;
    };
  }, [refreshTrigger, activePeriod.months, mixScope, currentMonthStr]);

  const handleTestCategory = async (e) => {
    e.preventDefault();
    if (!testDesc.trim()) return;
    setTestingCategory(true);
    setTestResult(null);
    try {
      const res = await api.post('/api/insights/categorization/test', {
        description: testDesc.trim(),
        txn_type: 'Expense',
      });
      setTestResult(res);
    } catch {
      // Silent fallback
    } finally {
      setTestingCategory(false);
    }
  };

  if (loading && !summary) {
    return <LoadingSpinner text="Loading spending analytics & insights..." />;
  }

  const trendData = trend.map((item) => ({
    name: formatMonthLabel(item.month),
    Income: item.income,
    Expenses: item.expenses,
    Net: item.net,
  }));

  const monthIncome = summary?.current_month_income ?? 0;
  const monthExpenses = summary?.current_month_expenses ?? 0;
  const monthNet = monthIncome - monthExpenses;
  const savingsRate = monthIncome > 0 ? Math.round((monthNet / monthIncome) * 100) : 0;

  const prevTrend = trend.length >= 2 ? trend[trend.length - 2] : null;
  const incomeDeltaPct = prevTrend?.income > 0
    ? Math.round(((monthIncome - prevTrend.income) / prevTrend.income) * 100)
    : null;
  const expenseDeltaPct = prevTrend?.expenses > 0
    ? Math.round(((monthExpenses - prevTrend.expenses) / prevTrend.expenses) * 100)
    : null;

  const categoryTotal = categoryMix.reduce((sum, c) => sum + (c.amount || 0), 0);
  const categoryColors = getCategoryColorMap(categoryMix.map((item) => item.category));
  const anomalyList = anomalies?.anomalies || [];
  const clusters = patterns?.clusters || [];

  return (
    <div className="space-y-5 pb-10">
      {/* Header inside Lavender Gradient Band */}
      <section className="paykey-page-hero">
        <div>
          <h1>Analytics</h1>
          <p>Deep insights into your financial habits</p>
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

      {/* Top 3 Sparkline KPI Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="paykey-card paykey-card--tint p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs text-[var(--color-text-secondary)] block">Monthly Income</span>
                <strong className="text-2xl font-bold text-[var(--color-text-primary)] font-tabular">
                  {formatCurrency(monthIncome)}
                </strong>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 font-tabular">
              {incomeDeltaPct === null ? 'This month' : `${incomeDeltaPct >= 0 ? '+' : ''}${incomeDeltaPct}%`}
            </span>
          </div>
          <MiniSparkline data={trendData} dataKey="Income" stroke="#179b73" gradientId="anaIncGrad" />
        </div>

        <div className="paykey-card paykey-card--tint p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                <ArrowDownRight className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs text-[var(--color-text-secondary)] block">Monthly Expenses</span>
                <strong className="text-2xl font-bold text-[var(--color-text-primary)] font-tabular">
                  {formatCurrency(monthExpenses)}
                </strong>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-600 font-tabular">
              {expenseDeltaPct === null ? 'This month' : `${expenseDeltaPct >= 0 ? '+' : ''}${expenseDeltaPct}%`}
            </span>
          </div>
          <MiniSparkline data={trendData} dataKey="Expenses" stroke="#df4d66" gradientId="anaExpGrad" />
        </div>

        <div className="paykey-card paykey-card--tint p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-accent-500/15 text-[var(--color-primary)] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs text-[var(--color-text-secondary)] block">Net Savings</span>
                <strong className="text-2xl font-bold text-[var(--color-text-primary)] font-tabular">
                  {formatCurrency(monthNet)}
                </strong>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-accent-500/15 text-[var(--color-primary)] font-tabular">
              {savingsRate}% rate
            </span>
          </div>
          <MiniSparkline data={trendData} dataKey="Net" stroke="#5257b8" gradientId="anaNetGrad" />
        </div>
      </section>

      {/* Middle 2-Column Row: Expense Overview Donut + Spending Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Expense Overview Donut */}
        <div className="lg:col-span-5 paykey-card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0">Expense Overview</h2>
            <div className="inline-flex rounded-full p-1 bg-[var(--surface-raised)] text-xs">
              <button
                type="button"
                onClick={() => setMixScope('month')}
                className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                  mixScope === 'month' ? 'bg-[var(--color-card-solid)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)]'
                }`}
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => setMixScope('all')}
                className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                  mixScope === 'all' ? 'bg-[var(--color-card-solid)] text-[var(--color-text-primary)] shadow-sm' : 'text-[var(--color-text-secondary)]'
                }`}
              >
                All Time
              </button>
            </div>
          </div>

          {categoryMix.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 my-auto">
              <div className="relative h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryMix}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                    >
                      {categoryMix.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={categoryColors[entry.category]}
                          stroke="var(--color-card-solid)"
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{
                        backgroundColor: 'var(--color-card-solid)',
                        border: '1px solid var(--color-border)',
                        borderRadius: '14px',
                        color: 'var(--color-text-primary)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <strong className="text-base font-bold text-[var(--color-text-primary)] font-tabular">
                    {formatCurrency(categoryTotal)}
                  </strong>
                  <span className="text-[11px] text-[var(--color-text-secondary)]">Total</span>
                </div>
              </div>

              <ul className="space-y-2 max-h-[210px] overflow-y-auto m-0 p-0 list-none">
                {categoryMix.slice(0, 6).map((cat) => {
                  const pct = categoryTotal > 0 ? Math.round((cat.amount / categoryTotal) * 100) : 0;
                  return (
                    <li key={cat.category}>
                      <button
                        type="button"
                        onClick={() => {
                          filterByCategory(cat.category);
                          navigate('/transactions');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-[var(--surface-raised)] text-xs text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: categoryColors[cat.category] }}
                          />
                          <span className="truncate text-[var(--color-text-primary)] font-medium">
                            {cat.category}
                          </span>
                        </span>
                        <span className="font-bold text-[var(--color-text-secondary)] font-tabular shrink-0">
                          {pct}%
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="py-14 text-center space-y-2 text-xs text-[var(--color-text-secondary)]">
              <PieChartIcon className="w-8 h-8 mx-auto text-[var(--color-primary)] opacity-60" />
              <p className="m-0 font-semibold text-[var(--color-text-primary)]">No category spending recorded</p>
              <p className="m-0">Try switching to All Time or logging an expense in Transactions.</p>
            </div>
          )}
        </div>

        {/* Spending Trend Chart */}
        <div className="lg:col-span-7 paykey-card p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0">Spending Trend</h2>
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

          {trendData.length > 0 ? (
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 12, bottom: 0, left: -10 }}>
                  <defs>
                    <linearGradient id="trendIncFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#179b73" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#179b73" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="trendExpFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#5257b8" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#5257b8" stopOpacity={0} />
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
                  <Area
                    type="monotone"
                    dataKey="Income"
                    stroke="#179b73"
                    strokeWidth={2.5}
                    fill="url(#trendIncFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="Expenses"
                    stroke="#5257b8"
                    strokeWidth={2.5}
                    fill="url(#trendExpFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-14 text-center text-xs text-[var(--color-text-secondary)]">
              Add transactions across months to inspect your income vs spending curves.
            </div>
          )}
        </div>
      </section>

      {/* Bottom Insights Section (Anomalies, Pattern Clusters, Category Detector) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Unusual Spending / Anomalies */}
        <div className="paykey-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Unusual Spending
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--surface-raised)] text-[var(--color-text-secondary)]">
              {anomalies?.total_scanned || 0} scanned
            </span>
          </div>

          {anomalyList.length === 0 ? (
            <div className="p-5 rounded-2xl bg-[var(--surface-raised)] text-center space-y-1.5">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
              <p className="text-xs font-bold text-[var(--color-text-primary)] m-0">
                No unusual outliers detected
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)] m-0">
                All scanned expenses are within typical category bounds.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5 m-0 p-0 list-none max-h-60 overflow-y-auto">
              {anomalyList.map((item, idx) => (
                <li
                  key={item.id || idx}
                  className="p-3 rounded-2xl bg-[var(--surface-raised)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <strong className="block text-[var(--color-text-primary)] truncate">{item.description}</strong>
                    <span className="block text-[11px] text-[var(--color-text-secondary)]">
                      {item.category} · {item.txn_date}
                    </span>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-600 text-[10px] font-bold">
                      {item.reason || 'High outlier'}
                    </span>
                  </div>
                  <strong className="text-sm font-bold text-rose-600 font-tabular shrink-0">
                    {formatCurrency(item.amount)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Spending Habits / Pattern Clusters */}
        <div className="paykey-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--color-primary)]" />
              Spending Habits
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--surface-raised)] text-[var(--color-text-secondary)]">
              {clusters.length} clusters
            </span>
          </div>

          <p className="text-xs text-[var(--color-text-secondary)] m-0 leading-relaxed">
            {patterns?.summary || 'Cluster analysis summarizes recurring vs discretionary spending habits.'}
          </p>

          {clusters.length > 0 ? (
            <div className="space-y-2.5">
              {clusters.map((cluster, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-[var(--surface-raised)] space-y-1 text-xs">
                  <div className="flex items-center justify-between font-bold text-[var(--color-text-primary)]">
                    <span>{cluster.cluster_name || `Pattern #${idx + 1}`}</span>
                    <span className="text-[var(--color-primary)]">{cluster.month_count || 0} mo</span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-secondary)] m-0">
                    {cluster.description || cluster.profile}
                  </p>
                  <div className="text-xs font-bold font-tabular text-[var(--color-text-primary)] pt-0.5">
                    Avg Outflow: {formatCurrency(cluster.avg_monthly_spending || cluster.avg_spend || 0)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-secondary)] py-6 text-center m-0">
              Need at least 3 months of expense history to cluster habits.
            </p>
          )}
        </div>

        {/* ML Category Auto-Detector */}
        <div className="paykey-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-text-primary)] m-0 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--color-primary)]" />
              Category Detector
            </h2>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600">
              {categorizerStatus?.model_loaded ? 'ML Active' : 'Keyword Mode'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-2xl bg-[var(--surface-raised)]">
              <span className="text-[11px] text-[var(--color-text-secondary)] block">Engine</span>
              <strong className="text-[var(--color-text-primary)] truncate block">
                {categorizerStatus?.model_type || 'Auto-Categorizer'}
              </strong>
            </div>
            <div className="p-3 rounded-2xl bg-[var(--surface-raised)]">
              <span className="text-[11px] text-[var(--color-text-secondary)] block">Samples</span>
              <strong className="text-[var(--color-text-primary)] font-tabular block">
                {categorizerStatus?.training_samples || 0} txns
              </strong>
            </div>
          </div>

          <form onSubmit={handleTestCategory} className="space-y-2.5 text-xs">
            <input
              type="text"
              placeholder="Test merchant (e.g. Swiggy, Uber, Pharmacy)"
              value={testDesc}
              onChange={(e) => setTestDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-full border border-[var(--color-border)] outline-none focus:border-[var(--color-primary)]"
            />
            <button
              type="submit"
              disabled={testingCategory || !testDesc.trim()}
              className="w-full py-2.5 rounded-full bg-[var(--color-primary)] text-white font-bold cursor-pointer"
            >
              {testingCategory ? 'Detecting…' : 'Detect Category'}
            </button>
          </form>

          {testResult && (
            <div className="p-3 rounded-2xl bg-accent-50 text-xs space-y-0.5">
              <div className="font-bold text-[var(--color-primary)]">
                Predicted: {testResult.category}
              </div>
              <div className="text-[var(--color-text-secondary)]">
                {testResult.method}
                {testResult.confidence ? ` · ${(testResult.confidence * 100).toFixed(0)}% confidence` : ''}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
