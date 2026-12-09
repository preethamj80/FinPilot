import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Download,
  ShieldAlert,
  Sparkles,
  Tags,
  TrendingUp,
  Wallet,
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
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import { formatCurrency, getCategoryColor } from '../../utils/categories';
import DashboardChat from './DashboardChat';
import './Dashboard.css';

const PERIOD_OPTIONS = [
  { id: '3m', label: 'Last 3 Months', months: 3 },
  { id: '6m', label: 'Last 6 Months', months: 6 },
  { id: '12m', label: 'Last 12 Months', months: 12 },
];

const INITIAL_TOOL_TOGGLES = {
  gemini: true,
  categorizer: true,
  anomaly: false,
  forecast: true,
};

function loadSavedToolToggles() {
  try {
    const raw = window.localStorage.getItem('finpilot-connected-tools');
    if (raw) return { ...INITIAL_TOOL_TOGGLES, ...JSON.parse(raw) };
  } catch {
    // Use defaults
  }
  return INITIAL_TOOL_TOGGLES;
}

function formatMonthShort(ym) {
  if (!ym || typeof ym !== 'string' || !ym.includes('-')) return ym || '';
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(y, m - 1, 1));
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function Dashboard() {
  const { refreshTrigger, notify, setNotifications } = useFinance();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [today] = useState(() => new Date());
  const [periodId, setPeriodId] = useState('6m');
  const [periodOpen, setPeriodOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [categoryMix, setCategoryMix] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [coachInsights, setCoachInsights] = useState([]);
  const [categorizerInfo, setCategorizerInfo] = useState(null);
  const [anomalyInfo, setAnomalyInfo] = useState(null);
  const [forecastInfo, setForecastInfo] = useState(null);
  const [toolToggles, setToolToggles] = useState(loadSavedToolToggles);

  const activePeriod = PERIOD_OPTIONS.find((item) => item.id === periodId) || PERIOD_OPTIONS[1];
  const currentMonthStr = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [today]);

  const dateRangeLabel = useMemo(() => {
    const start = new Date(today.getFullYear(), today.getMonth() - (activePeriod.months - 1), 1);
    const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${fmt(start)} - ${fmt(today)}`;
  }, [today, activePeriod.months]);

  const greeting = useMemo(() => {
    const hour = today.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, [today]);

  const firstName = useMemo(() => {
    if (user?.full_name) return user.full_name.split(' ')[0];
    return 'there';
  }, [user]);

  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      setLoading(true);
      try {
        const [
          sumRes,
          trendRes,
          mixRes,
          txRes,
          coachRes,
          catRes,
          anomRes,
          fcRes,
        ] = await Promise.allSettled([
          api.get('/api/overview/summary'),
          api.get(`/api/overview/monthly-trend?last_months=${activePeriod.months}`),
          api.get(`/api/overview/category-mix?month=${currentMonthStr}`),
          api.get('/api/transactions?limit=4&offset=0'),
          api.get('/api/coach/insights'),
          api.get('/api/insights/categorization'),
          api.get('/api/insights/anomalies'),
          api.get('/api/insights/forecast'),
        ]);
        if (!mounted) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (trendRes.status === 'fulfilled') setTrend(trendRes.value || []);
        if (mixRes.status === 'fulfilled') setCategoryMix(mixRes.value || []);
        if (txRes.status === 'fulfilled') {
          setRecentTransactions(Array.isArray(txRes.value?.data) ? txRes.value.data : []);
        }
        if (coachRes.status === 'fulfilled' && coachRes.value?.insights) {
          setCoachInsights(coachRes.value.insights);
        }
        if (catRes.status === 'fulfilled') setCategorizerInfo(catRes.value);
        if (anomRes.status === 'fulfilled') {
          setAnomalyInfo(anomRes.value);
          const count = anomRes.value?.anomaly_count || 0;
          if (count > 0) {
            setNotifications([
              {
                id: 'anom-alert',
                title: `${count} unusual transaction${count > 1 ? 's' : ''} detected`,
                body: 'Open Analytics to inspect flagged spending outliers.',
              },
            ]);
          } else {
            setNotifications([]);
          }
        }
        if (fcRes.status === 'fulfilled') setForecastInfo(fcRes.value);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => {
      mounted = false;
    };
  }, [refreshTrigger, activePeriod.months, currentMonthStr, setNotifications]);

  if (loading && !summary) {
    return <LoadingSpinner text="Loading dashboard…" />;
  }

  const currentCash = summary?.current_cash ?? 0;
  const thisMonthIncome = summary?.current_month_income ?? 0;
  const thisMonthExpenses = summary?.current_month_expenses ?? 0;
  const spendable = summary?.spendable ?? 0;
  const safetyReserve = summary?.safety_reserve ?? 0;
  const savingsTarget = summary?.monthly_savings_target ?? 0;

  const previousMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const previousMonthTrend = trend.find((item) => item.month === previousMonthKey);

  const expenseChangePct = previousMonthTrend?.expenses > 0
    ? ((thisMonthExpenses - previousMonthTrend.expenses) / previousMonthTrend.expenses) * 100
    : null;
  const expenseBadgeText = expenseChangePct === null
    ? (thisMonthIncome > 0 ? `${((thisMonthExpenses / thisMonthIncome) * 100).toFixed(0)}% of inc` : '0%')
    : `${expenseChangePct > 0 ? '+' : ''}${expenseChangePct.toFixed(1)}%`;

  const safeCashShare = currentCash > 0 ? Math.max(0, Math.min(100, (spendable / currentCash) * 100)) : 0;
  const cashBadgeText = currentCash > 0 ? `${safeCashShare.toFixed(0)}% safe` : '0%';

  // Money Insight horizontal bar rows from real summary & category data
  const hasMonthlyActivity = categoryMix.length > 0 || thisMonthIncome > 0 || thisMonthExpenses > 0;
  const insightBarsRaw = categoryMix.length > 0
    ? categoryMix.slice(0, 5).map((item) => ({
        label: item.category,
        amount: item.amount,
      }))
    : hasMonthlyActivity
    ? [
        { label: 'Income', amount: thisMonthIncome },
        { label: 'Spendable', amount: Math.max(0, spendable) },
        { label: 'Expenses', amount: thisMonthExpenses },
        { label: 'Reserve', amount: safetyReserve },
        { label: 'Savings Goal', amount: savingsTarget },
      ].filter((item) => item.amount > 0)
    : [];

  const insightTotal = insightBarsRaw.reduce((sum, item) => sum + item.amount, 0);
  const maxInsightVal = Math.max(...insightBarsRaw.map((item) => item.amount), 1);

  // Trend chart data
  const trendChartData = trend.map((item) => ({
    name: formatMonthShort(item.month),
    Income: item.income,
    Expense: item.expenses,
  }));

  const periodIncome = trend.reduce((sum, item) => sum + (item.income || 0), 0);
  const periodExpenses = trend.reduce((sum, item) => sum + (item.expenses || 0), 0);
  const savingsRatePct = periodIncome > 0
    ? Math.round(((periodIncome - periodExpenses) / periodIncome) * 100)
    : 0;

  // Featured banner insight
  const featuredInsight = coachInsights[0];
  const bannerHeadline = featuredInsight?.observation
    || (savingsRatePct >= 15
      ? 'Cashflow margin is healthy'
      : 'Track your monthly balance');
  const bannerBody = featuredInsight?.reason
    || featuredInsight?.action
    || 'Review spending trends and forecast bounds in Analytics to optimize monthly savings.';

  const handleExportReport = () => {
    const rows = [
      ['Metric', 'Value'],
      ['As Of', summary?.as_of_date || currentMonthStr],
      ['Total Liquid Cash', currentCash],
      ['Monthly Income', thisMonthIncome],
      ['Monthly Expenses', thisMonthExpenses],
      ['Safe to Spend', spendable],
      ['Safety Reserve', safetyReserve],
      ['Savings Target', savingsTarget],
      [],
      ['Month', 'Income', 'Expenses', 'Net'],
      ...trend.map((t) => [t.month, t.income, t.expenses, t.net]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `finpilot-report-${currentMonthStr}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
    notify('Financial report exported as CSV.', 'success');
  };

  const toggleTool = (key, label) => {
    setToolToggles((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('finpilot-connected-tools', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      notify(`${label} ${next[key] ? 'enabled' : 'paused'}.`, 'success');
      return next;
    });
  };

  const connectedTools = [
    {
      key: 'gemini',
      name: 'Gemini AI',
      subtitle: 'Personal finance assistant',
      icon: Sparkles,
      on: toolToggles.gemini,
    },
    {
      key: 'categorizer',
      name: 'ML Categorizer',
      subtitle: categorizerInfo?.model_loaded
        ? `${categorizerInfo.training_samples} learned entries`
        : 'Keyword auto-tagging',
      icon: Tags,
      on: toolToggles.categorizer,
    },
    {
      key: 'anomaly',
      name: 'Anomaly Guard',
      subtitle: anomalyInfo
        ? `${anomalyInfo.anomaly_count} flagged of ${anomalyInfo.total_scanned}`
        : 'Spending outlier alerts',
      icon: ShieldAlert,
      on: toolToggles.anomaly,
    },
    {
      key: 'forecast',
      name: 'Forecast Engine',
      subtitle: forecastInfo?.overall?.best_model || 'Cashflow projections',
      icon: TrendingUp,
      on: toolToggles.forecast,
    },
  ];

  return (
    <div className="dashboard-page">
      {/* Greeting + Date Range & Export Report inside Lavender Header Band */}
      <section className="paykey-page-hero">
        <div>
          <h1>{greeting}, {firstName}.</h1>
          <p>Track your financial performance and insights.</p>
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
              <span>{dateRangeLabel}</span>
              <ChevronDown aria-hidden="true" />
            </button>
            {periodOpen && (
              <div className="topbar-dropdown min-w-[190px]" role="menu">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPeriodId(opt.id);
                      setPeriodOpen(false);
                    }}
                    className={`topbar-dropdown-item${opt.id === periodId ? ' font-bold text-[var(--color-primary)]' : ''}`}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button type="button" onClick={handleExportReport} className="paykey-header-pill">
            <Download aria-hidden="true" />
            <span>Export Report</span>
          </button>
        </div>
      </section>

      {/* Four-Column Pay Key Bento Grid */}
      <div className="dashboard-bento">
        {/* Left 3 Columns */}
        <div className="dashboard-left-grid">
          {/* Column 1: Total Liquid Cash + Monthly Expense stacked */}
          <div className="dashboard-stat-stack">
            <section className="paykey-card paykey-card--tint dashboard-metric-card">
              <p className="dashboard-metric-card__label">Total Liquid Cash</p>
              <div className="dashboard-metric-card__bottom">
                <h2 className="dashboard-metric-value">{formatCurrency(currentCash)}</h2>
                <span className={`dashboard-delta-pill ${currentCash >= 0 ? 'is-positive' : 'is-negative'}`}>
                  {cashBadgeText}
                </span>
              </div>
            </section>

            <section className="paykey-card paykey-card--tint dashboard-metric-card">
              <p className="dashboard-metric-card__label">Monthly Expense</p>
              <div className="dashboard-metric-card__bottom">
                <h2 className="dashboard-metric-value">{formatCurrency(thisMonthExpenses)}</h2>
                <span
                  className={`dashboard-delta-pill ${
                    expenseChangePct !== null && expenseChangePct <= 0 ? 'is-positive' : 'is-negative'
                  }`}
                >
                  {expenseBadgeText}
                </span>
              </div>
            </section>
          </div>

          {/* Column 2: Money Insight with Horizontal Bars */}
          <section className="paykey-card dashboard-insight-panel">
            <div>
              <div className="dashboard-card-head">
                <h2>Money Insight</h2>
                <button
                  type="button"
                  onClick={() => navigate('/analytics')}
                  className="paykey-circle-arrow"
                  aria-label="Open Analytics"
                  title="Open Analytics"
                >
                  <ArrowUpRight aria-hidden="true" />
                </button>
              </div>

              <div className="dashboard-insight-amount">
                <strong>{formatCurrency(spendable)}</strong>
                <small>Safe to spend · This month</small>
              </div>
            </div>

            {insightBarsRaw.length > 0 ? (
              <div>
                <ul className="dashboard-hbar-list" aria-label="Spending and cash breakdown">
                  {insightBarsRaw.map((item) => {
                    const widthPct = Math.max(22, Math.round((item.amount / maxInsightVal) * 100));
                    const sharePct = insightTotal > 0 ? Math.round((item.amount / insightTotal) * 100) : 0;
                    return (
                      <li key={item.label} className="dashboard-hbar-row">
                        <div className="dashboard-hbar-meta">
                          <span title={item.label}>{item.label}</span>
                          <strong>{formatCurrency(item.amount)}</strong>
                        </div>
                        <div className="dashboard-hbar-track">
                          <span className="dashboard-hbar-fill" style={{ width: `${widthPct}%` }}>
                            {sharePct}%
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="dashboard-hbar-axis" aria-hidden="true">
                  <span>0%</span>
                  <span>25%</span>
                  <span>50%</span>
                  <span>75%</span>
                  <span>100%</span>
                </div>
              </div>
            ) : (
              <div className="dashboard-empty-state">
                <Wallet className="w-6 h-6 text-[var(--color-primary)] opacity-70" />
                <span>Add income or expenses to see your monthly flow breakdown.</span>
              </div>
            )}
          </section>

          {/* Column 3: Activity List */}
          <section className="paykey-card dashboard-activity-panel">
            <div className="dashboard-card-head">
              <h2>Activity</h2>
              <button type="button" onClick={() => navigate('/transactions')} className="dashboard-text-link">
                View All
              </button>
            </div>

            {recentTransactions.length > 0 ? (
              <ul className="dashboard-activity-list">
                {recentTransactions.slice(0, 4).map((tx, idx) => {
                  const isExpense = tx.txn_type === 'Expense';
                  const Icon = isExpense ? ArrowDownRight : ArrowUpRight;
                  const badgeColor = isExpense ? getCategoryColor(tx.category) : '#179b73';
                  return (
                    <li key={tx.id || `${tx.txn_date}-${idx}`} className="dashboard-activity-item">
                      <span className="dashboard-activity-badge" style={{ backgroundColor: badgeColor }}>
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="dashboard-activity-copy">
                        <strong>{tx.description || tx.category || 'Transaction'}</strong>
                        <small>{tx.category} · {formatShortDate(tx.txn_date)}</small>
                      </span>
                      <span className={`dashboard-activity-amt ${isExpense ? 'is-expense' : 'is-income'}`}>
                        {isExpense ? '-' : '+'}{formatCurrency(tx.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="dashboard-empty-state">
                <p className="m-0">No recent transactions yet.</p>
                <button
                  type="button"
                  onClick={() => navigate('/transactions')}
                  className="dashboard-text-link"
                >
                  Go to Transactions
                </button>
              </div>
            )}
          </section>

          {/* Row 2, Columns 1 + 2: Wide Income vs Expense Bar Chart */}
          <section className="paykey-card dashboard-wide-chart">
            <div className="dashboard-card-head">
              <h2>Income vs Expense</h2>
              <div className="dashboard-chart-controls">
                <button
                  type="button"
                  onClick={() => setPeriodId((prev) => (prev === '3m' ? '6m' : prev === '6m' ? '12m' : '3m'))}
                  className="dashboard-select-pill"
                >
                  <span>Monthly ({activePeriod.months}M)</span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cashflow')}
                  className="paykey-circle-arrow"
                  aria-label="Open Cashflow"
                  title="Open Cashflow"
                >
                  <ArrowUpRight aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="dashboard-chart-subhead">
              <div className="dashboard-rate-group">
                <span className="dashboard-rate-value">{savingsRatePct}%</span>
                <span className="dashboard-rate-pill">
                  <TrendingUp className="w-3 h-3" aria-hidden="true" />
                  <span>Savings margin</span>
                </span>
              </div>
              <div className="dashboard-legend">
                <span><i style={{ backgroundColor: 'var(--chart-income)' }} /> Income</span>
                <span><i style={{ backgroundColor: 'var(--chart-expense)' }} /> Expense</span>
              </div>
            </div>

            {trendChartData.length > 0 ? (
              <div className="w-full h-[170px] mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendChartData} barGap={6} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                    <defs>
                      <linearGradient id="dashIncomeBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-income)" />
                        <stop offset="100%" stopColor="rgba(77, 82, 168, 0.35)" />
                      </linearGradient>
                      <linearGradient id="dashExpenseBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-expense)" />
                        <stop offset="100%" stopColor="rgba(25, 163, 130, 0.35)" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }}
                      dy={6}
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
                    <Bar dataKey="Income" fill="url(#dashIncomeBar)" barSize={14} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Expense" fill="url(#dashExpenseBar)" barSize={14} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="dashboard-empty-state min-h-[200px]">
                <TrendingUp className="w-7 h-7 text-[var(--color-primary)] opacity-70" />
                <span>No monthly income or expense history yet.</span>
                <button
                  type="button"
                  onClick={() => navigate('/transactions')}
                  className="dashboard-text-link"
                >
                  Log transactions to unlock trend charts
                </button>
              </div>
            )}
          </section>

          {/* Row 2, Column 3: Connected Tools */}
          <section className="paykey-card dashboard-tools-panel">
            <div className="dashboard-card-head">
              <h2>Connected tools</h2>
              <button
                type="button"
                onClick={() => navigate('/analytics')}
                className="paykey-circle-arrow"
                aria-label="Inspect Analytics tools"
                title="Inspect Analytics tools"
              >
                <ArrowUpRight aria-hidden="true" />
              </button>
            </div>

            <ul className="dashboard-tools-list">
              {connectedTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <li key={tool.key} className="dashboard-tool-item">
                    <span className="dashboard-tool-icon">
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="dashboard-tool-copy">
                      <strong>{tool.name}</strong>
                      <small>{tool.subtitle}</small>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tool.on}
                      aria-label={`Toggle ${tool.name}`}
                      onClick={() => toggleTool(tool.key, tool.name)}
                      className={`dashboard-switch${tool.on ? ' is-on' : ''}`}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Column 4: Gradient Insight Banner + Gemini Assistant Card */}
        <div className="dashboard-right-col">
          <section className="dashboard-insight-banner">
            <h2>{bannerHeadline}</h2>
            <p>{bannerBody}</p>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="dashboard-overview-pill"
            >
              <span>Overview</span>
              <ArrowRight aria-hidden="true" />
            </button>
          </section>

          <DashboardChat />
        </div>
      </div>
    </div>
  );
}
