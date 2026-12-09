// Dashboard – Stage 3 Premium Desktop Redesign
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  CalendarDays,
  PieChart as PieChartIcon,
  Receipt,
  PlusCircle,
  Plus,
  Download,
  ChevronDown,
  ArrowDownRight,
  ArrowUpRight,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useFinance } from '../../context/FinanceContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import { formatCurrency, getCategoryColorMap, getCategoryTextColor } from '../../utils/categories';
import DemoNotice from '../../components/common/DemoNotice';
import DashboardChat from './DashboardChat';
import './Dashboard.css';

export default function Dashboard() {
  const { refreshTrigger, openAddTx, filterByCategory } = useFinance();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [categoryMix, setCategoryMix] = useState([]);
  const [categoryPeriod] = useState('month'); // Fixed to month for consistency
  const [trend, setTrend] = useState([]);
  const [bills, setBills] = useState([]);
  const [coachInsights, setCoachInsights] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [error, setError] = useState('');

  // Date helpers – used for greetings and month labels
  const today = useMemo(() => new Date(), []);
  const currentMonthStr = useMemo(() => today.toISOString().slice(0, 7), [today]);
  const currentMonthName = useMemo(
    () => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(today),
    [today]
  );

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

  // ---------------------------------------------------------------------
  // Load core dashboard data (summary, trend, bills, AI coach)
  // ---------------------------------------------------------------------
  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      setLoading(true);
      setError('');
      try {
        const [sumRes, trendRes, billsRes, coachRes, recentTxRes] = await Promise.allSettled([
          api.get('/api/overview/summary'),
          api.get('/api/overview/monthly-trend?last_months=6'),
          api.get('/api/bills'),
          api.get('/api/coach/insights'),
          api.get('/api/transactions?limit=5&offset=0'),
        ]);
        if (!mounted) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (trendRes.status === 'fulfilled') setTrend(trendRes.value || []);
        if (billsRes.status === 'fulfilled') setBills(billsRes.value || []);
        if (coachRes.status === 'fulfilled' && coachRes.value?.insights) {
          setCoachInsights(coachRes.value.insights);
        }
        if (recentTxRes.status === 'fulfilled') {
          setRecentTransactions(Array.isArray(recentTxRes.value?.data) ? recentTxRes.value.data : []);
        }
      } catch (e) {
        if (mounted) setError(e.message || 'Failed to load dashboard');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => {
      mounted = false;
    };
  }, [refreshTrigger]);

  // ---------------------------------------------------------------------
  // Load expense‑category breakdown for the current month
  // ---------------------------------------------------------------------
  useEffect(() => {
    let mounted = true;
    async function loadMix() {
      try {
        const endpoint = `/api/overview/category-mix?month=${currentMonthStr}`;
        const data = await api.get(endpoint);
        if (mounted) setCategoryMix(data || []);
      } catch {
        if (mounted) setCategoryMix([]);
      }
    }
    loadMix();
    return () => {
      mounted = false;
    };
  }, [currentMonthStr, refreshTrigger]);

  if (loading && !summary) {
    return <LoadingSpinner text="Loading dashboard…" />;
  }

  // ---------------------------------------------------------------------
  // Derived values – all based on the *same* month for consistency
  // ---------------------------------------------------------------------
  const thisMonthIncome = summary?.current_month_income ?? 0;
  const thisMonthExpenses = summary?.current_month_expenses ?? 0;
  const spendable = summary?.spendable ?? 0;
  const currentCash = summary?.current_cash ?? 0;
  const dailySpendable = Math.round(summary?.daily_spendable || 0);

  // Safe‑to‑spend badge logic (kept from previous version)
  let spendableBadge = 'Comfortable';
  let spendableType = 'teal';
  if (spendable <= 0) {
    spendableBadge = 'Protected Reserve';
    spendableType = 'danger';
  } else if (spendable < 1000) {
    spendableBadge = 'Watch Pace';
    spendableType = 'warning';
  }

  // Total of category expenses for the month – used for percentage calculations
  const categoryTotal = categoryMix.reduce((sum, c) => sum + (c.amount || 0), 0);
  const categoryColors = getCategoryColorMap(categoryMix.map((entry) => entry.category));

  const handleCategoryClick = (cat) => {
    filterByCategory(cat);
    navigate('/transactions');
  };

  const previousMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const previousMonthKey = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const previousMonthTrend = trend.find((item) => item.month === previousMonthKey);
  const expenseChangePct = previousMonthTrend?.expenses > 0
    ? ((thisMonthExpenses - previousMonthTrend.expenses) / previousMonthTrend.expenses) * 100
    : null;
  const expenseBadgeText = expenseChangePct === null
    ? (previousMonthTrend && thisMonthExpenses > 0 ? 'New spend' : '—')
    : `${expenseChangePct > 0 ? '+' : ''}${expenseChangePct.toFixed(1)}%`;
  const safeCashShare = currentCash > 0 ? (spendable / currentCash) * 100 : null;
  const expenseIncomeShare = thisMonthIncome > 0 ? (thisMonthExpenses / thisMonthIncome) * 100 : null;
  const totalBudgetLimit = summary?.total_budget_limit ?? 0;
  const totalBudgetSpent = summary?.total_budget_spent ?? 0;
  const budgetUsagePct = totalBudgetLimit > 0
    ? Math.min((totalBudgetSpent / totalBudgetLimit) * 100, 100)
    : 0;
  const upcomingBills = bills.filter((bill) => !bill.paid).slice(0, 3);
  const featuredInsight = coachInsights[0];
  const trendChartData = trend.map((item) => ({
    name: item.month.slice(5),
    Income: item.income,
    Expense: item.expenses,
  }));
  const moneyInsightData = [
    { name: 'Monthly income', value: thisMonthIncome, color: 'var(--chart-primary)' },
    { name: 'Safe to spend', value: spendable, color: 'var(--chart-income)' },
  ];

  // ---------------------------------------------------------------------
  // UI – four-column financial overview with the existing data sources
  // ---------------------------------------------------------------------
  return (
    <div className="dashboard-page space-y-6 pb-12">
      <section className="dashboard-hero">
        <div className="dashboard-hero__top">
          <div className="dashboard-hero__copy">
            <h1>{greeting}, {firstName} <span aria-hidden="true">👋</span></h1>
            <p>Here’s your personal finance snapshot for {currentMonthName}.</p>
          </div>
          <div className="dashboard-hero__controls">
            <span className="dashboard-date-pill">
              <CalendarDays aria-hidden="true" />
              {currentMonthName}
              <ChevronDown aria-hidden="true" />
            </span>
            <button type="button" className="dashboard-export-pill" onClick={() => window.print()}>
              <Download aria-hidden="true" />
              Export Report
            </button>
          </div>
        </div>

        <div className="dashboard-hero__actions" aria-label="Quick actions">
          <button type="button" onClick={() => openAddTx('Expense')} className="dashboard-action dashboard-action--expense">
            <PlusCircle aria-hidden="true" /> Add Expense
          </button>
          <button type="button" onClick={() => openAddTx('Income')} className="dashboard-action dashboard-action--income">
            <Plus aria-hidden="true" /> Add Income
          </button>
          <button type="button" onClick={() => navigate('/budgets')} className="dashboard-action dashboard-action--budget">
            <PieChartIcon aria-hidden="true" /> Create Budget
          </button>
          <button type="button" onClick={() => navigate('/budgets')} className="dashboard-action dashboard-action--bill">
            <Receipt aria-hidden="true" /> Add Bill
          </button>
        </div>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-column">
          <section className="dashboard-panel dashboard-metric-card">
            <div className="dashboard-card-heading">
              <div>
                <p className="dashboard-eyebrow">Total Liquid Cash</p>
                <h2 className="dashboard-metric-value">{formatCurrency(currentCash)}</h2>
              </div>
              <span className="dashboard-icon-chip dashboard-icon-chip--purple"><Wallet aria-hidden="true" /></span>
            </div>
            <div className="dashboard-card-footer">
              <span className="dashboard-muted">Cumulative net cash</span>
              <span className={`dashboard-percent-badge ${currentCash >= 0 ? 'is-positive' : 'is-negative'}`}>
                {safeCashShare === null ? (currentCash >= 0 ? 'Positive' : 'Negative') : `${safeCashShare.toFixed(1)}% safe`}
              </span>
            </div>
          </section>

          <section className="dashboard-panel dashboard-metric-card">
            <div className="dashboard-card-heading">
              <div>
                <p className="dashboard-eyebrow">Monthly Expenses</p>
                <h2 className="dashboard-metric-value dashboard-metric-value--negative">{formatCurrency(thisMonthExpenses)}</h2>
              </div>
              <span className="dashboard-icon-chip dashboard-icon-chip--negative"><TrendingDown aria-hidden="true" /></span>
            </div>
            <div className="dashboard-card-footer">
              <span className="dashboard-muted">Expenses for {currentMonthName.split(' ')[0]}</span>
              <span className={`dashboard-percent-badge ${expenseChangePct !== null && expenseChangePct <= 0 ? 'is-positive' : 'is-negative'}`}>
                {expenseChangePct === null && expenseIncomeShare !== null
                  ? `${expenseIncomeShare.toFixed(1)}% of income`
                  : expenseBadgeText}
              </span>
            </div>
          </section>

          <section className="dashboard-panel dashboard-category-card">
            <div className="dashboard-panel-heading">
              <div>
                <p className="dashboard-eyebrow">Spending by Category</p>
                <h2>Where it went</h2>
              </div>
              <PieChartIcon className="dashboard-heading-icon" aria-hidden="true" />
            </div>
            {categoryMix.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={categoryMix} dataKey="amount" nameKey="category" innerRadius={42} outerRadius={66} paddingAngle={2}>
                      {categoryMix.map((entry, index) => (
                      <Cell key={`category-${index}`} fill={categoryColors[entry.category]} stroke="var(--color-card-bg)" strokeWidth={2} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ backgroundColor: 'var(--color-elevated-bg)', border: '1px solid var(--color-border)', borderRadius: '12px', color: 'var(--color-text-primary)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <ul className="dashboard-category-list" aria-label="Spending totals by category">
                  {categoryMix.map((category) => {
                    const pct = categoryTotal ? ((category.amount / categoryTotal) * 100).toFixed(1) : 0;
                    const color = categoryColors[category.category];
                    const textColor = getCategoryTextColor(category.category, 'dark');
                    return (
                      <li key={category.category}>
                        <button type="button" onClick={() => handleCategoryClick(category.category)}>
                          <span className="dashboard-category-name">
                            <span className="dashboard-category-dot" style={{ backgroundColor: color }} aria-hidden="true" />
                            <span className="truncate">{category.category}</span>
                          </span>
                          <span className="dashboard-category-amount" style={{ color: textColor }}>
                            {formatCurrency(category.amount)} <small>{pct}%</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="dashboard-empty-state">No category spending recorded for this month.</p>
            )}
          </section>
        </div>

        <div className="dashboard-column">
          <section className="dashboard-panel dashboard-money-insight">
            <div className="dashboard-panel-heading">
              <div>
                <p className="dashboard-eyebrow">Money Insight</p>
                <h2>Your monthly flow</h2>
              </div>
              <span className="dashboard-icon-chip dashboard-icon-chip--purple"><TrendingUp aria-hidden="true" /></span>
            </div>

            <div className="dashboard-insight-values">
              <div>
                <span>Monthly Income</span>
                <strong>{formatCurrency(thisMonthIncome)}</strong>
              </div>
              <div>
                <span>Safe to Spend</span>
                <strong className={spendable >= 0 ? 'is-positive-text' : 'is-negative-text'}>{formatCurrency(spendable)}</strong>
              </div>
            </div>

            <div className="dashboard-horizontal-chart" aria-label="Monthly income and safe-to-spend comparison">
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={moneyInsightData} layout="vertical" margin={{ top: 4, right: 6, bottom: 4, left: 4 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={104} tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    formatter={(value) => formatCurrency(value)}
                    contentStyle={{ backgroundColor: 'var(--color-elevated-bg)', border: '1px solid var(--color-border)', borderRadius: '12px', color: 'var(--color-text-primary)' }}
                  />
                  <Bar dataKey="value" barSize={13} radius={[0, 8, 8, 0]}>
                    {moneyInsightData.map((item) => <Cell key={item.name} fill={item.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="dashboard-safe-note">
              <ShieldCheck aria-hidden="true" />
              <span>{dailySpendable.toLocaleString('en-IN')} per day remaining</span>
              <span className={`dashboard-percent-badge ${spendableType === 'danger' ? 'is-negative' : 'is-positive'}`}>{spendableBadge}</span>
            </div>
          </section>
        </div>

        <div className="dashboard-column">
          <section className="dashboard-panel dashboard-activity-card">
            <div className="dashboard-panel-heading">
              <div>
                <p className="dashboard-eyebrow">Activity</p>
                <h2>Recent transactions</h2>
              </div>
              <button type="button" className="dashboard-text-link" onClick={() => navigate('/transactions')}>
                View all <ArrowRight aria-hidden="true" />
              </button>
            </div>

            {recentTransactions.length > 0 ? (
              <ul className="dashboard-activity-list">
                {recentTransactions.map((transaction, index) => {
                  const isExpense = transaction.txn_type === 'Expense';
                  const ActivityIcon = isExpense ? ArrowDownRight : ArrowUpRight;
                  return (
                    <li key={`${transaction.txn_date}-${transaction.description || transaction.merchant || index}`}>
                      <span className={`dashboard-activity-icon ${isExpense ? 'is-expense' : 'is-income'}`}>
                        <ActivityIcon aria-hidden="true" />
                      </span>
                      <span className="dashboard-activity-copy">
                        <strong>{transaction.description || transaction.merchant || transaction.category || 'Transaction'}</strong>
                        <small>{transaction.category} · {new Date(transaction.txn_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                      </span>
                      <span className={`dashboard-activity-amount ${isExpense ? 'is-expense-text' : 'is-income-text'}`}>
                        {isExpense ? '−' : '+'}{formatCurrency(transaction.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="dashboard-empty-state">Recent transactions will appear here when available.</p>
            )}
          </section>

          <section className="dashboard-panel dashboard-budget-card">
            <div className="dashboard-panel-heading">
              <div>
                <p className="dashboard-eyebrow">Budgets &amp; Bills</p>
                <h2>Your monthly plan</h2>
              </div>
              <button type="button" className="dashboard-heading-icon-button" aria-label="Open budgets and bills" onClick={() => navigate('/budgets')}>
                <ArrowRight aria-hidden="true" />
              </button>
            </div>

            {summary?.has_budgets ? (
              <div className="dashboard-budget-progress">
                <div className="dashboard-budget-progress__labels">
                  <span>Budget used</span>
                  <strong>{formatCurrency(totalBudgetSpent)} <small>of {formatCurrency(totalBudgetLimit)}</small></strong>
                </div>
                <div className="dashboard-budget-progress__track" role="progressbar" aria-valuenow={Math.round(budgetUsagePct)} aria-valuemin="0" aria-valuemax="100" aria-label="Monthly budget used">
                  <span style={{ width: `${budgetUsagePct}%` }} />
                </div>
              </div>
            ) : (
              <div className="dashboard-budget-empty">
                <span>No monthly budget yet</span>
                <button type="button" onClick={() => navigate('/budgets')}>Create one <ArrowRight aria-hidden="true" /></button>
              </div>
            )}

            <div className="dashboard-bills-heading">
              <span>Upcoming bills</span>
              <span>{upcomingBills.length}</span>
            </div>
            {upcomingBills.length > 0 ? (
              <ul className="dashboard-bill-list">
                {upcomingBills.map((bill, index) => (
                  <li key={`${bill.description}-${bill.due_date}-${index}`}>
                    <span className="dashboard-bill-icon"><Receipt aria-hidden="true" /></span>
                    <span className="dashboard-bill-copy"><strong>{bill.description}</strong><small>Due {new Date(bill.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span>
                    <strong className="dashboard-bill-amount">{formatCurrency(bill.amount)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dashboard-empty-state dashboard-empty-state--compact">No unpaid bills are coming up.</p>
            )}
          </section>
        </div>

        <div className="dashboard-column">
          <section className="dashboard-insight-card">
            <div className="dashboard-insight-card__topline">
              <span className="dashboard-insight-mark"><Sparkles aria-hidden="true" /></span>
              <span>AI Money Coach</span>
            </div>
            <DemoNotice ai compact className="dashboard-coach-demo-notice" />
            <h2>{featuredInsight?.observation || 'A clearer view of your money starts here.'}</h2>
            <p>
              {featuredInsight?.reason || featuredInsight?.action || 'Log income and expenses to receive personalized, evidence-backed financial insights.'}
            </p>
            {featuredInsight?.impact != null && (
              <span className="dashboard-insight-impact">Potential impact: {formatCurrency(featuredInsight.impact)}</span>
            )}
            <button type="button" className="dashboard-overview-pill" onClick={() => navigate('/coach')}>
              Overview <ArrowRight aria-hidden="true" />
            </button>
          </section>

          <DashboardChat />
        </div>

        <section className="dashboard-panel dashboard-trend-card">
          <div className="dashboard-panel-heading dashboard-trend-heading">
            <div>
              <p className="dashboard-eyebrow">Cash flow</p>
              <h2>Income / Expense Trend</h2>
            </div>
            <span className="dashboard-range-pill">Monthly <ChevronDown aria-hidden="true" /></span>
          </div>
          <div className="dashboard-trend-summary">
            <strong>{currentMonthName}</strong>
            <span><i className="dashboard-legend-dot is-income" /> Income</span>
            <span><i className="dashboard-legend-dot is-expense" /> Expense</span>
          </div>
          <ResponsiveContainer width="100%" height={245}>
            <BarChart data={trendChartData} barGap={7} margin={{ top: 10, right: 10, bottom: 0, left: -14 }}>
              <defs>
                <linearGradient id="dashboardIncomeGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-secondary)" />
                  <stop offset="100%" stopColor="var(--chart-primary)" />
                </linearGradient>
                <linearGradient id="dashboardExpenseGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-income)" />
                  <stop offset="100%" stopColor="var(--color-positive)" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} dy={8} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} width={48} />
              <RechartsTooltip
                formatter={(value) => formatCurrency(value)}
                contentStyle={{ backgroundColor: 'var(--color-elevated-bg)', border: '1px solid var(--color-border)', borderRadius: '12px', color: 'var(--color-text-primary)' }}
              />
              <Bar dataKey="Income" fill="url(#dashboardIncomeGradient)" barSize={10} radius={[6, 6, 0, 0]} />
              <Bar dataKey="Expense" fill="url(#dashboardExpenseGradient)" barSize={10} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </div>
  );
}
