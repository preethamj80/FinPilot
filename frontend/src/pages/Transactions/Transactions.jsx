import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Edit,
  FileSpreadsheet,
  FolderPlus,
  MinusCircle,
  PlusCircle,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../api/client';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  formatCurrency,
  getCategoryColor,
  getCategoryColorMap,
  getCategoryTextColor,
} from '../../utils/categories';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { DEMO_MODE } from '../../demo/demoMode';

function computeDateWindow(preset) {
  const now = new Date();
  const toIso = (d) => {
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  };
  if (preset === 'this_month') {
    return {
      start: toIso(new Date(now.getFullYear(), now.getMonth(), 1)),
      end: toIso(now),
    };
  }
  if (preset === 'last_3m') {
    return {
      start: toIso(new Date(now.getFullYear(), now.getMonth() - 2, 1)),
      end: toIso(now),
    };
  }
  if (preset === 'last_6m') {
    return {
      start: toIso(new Date(now.getFullYear(), now.getMonth() - 5, 1)),
      end: toIso(now),
    };
  }
  return { start: '', end: '' };
}

export default function Transactions() {
  const {
    refreshTrigger,
    triggerRefresh,
    openAddTx,
    selectedCategoryFilter,
    filterByCategory,
    txSearchPrefill,
    setTxSearchPrefill,
    notify,
  } = useFinance();
  const { theme } = useTheme();

  const [transactions, setTransactions] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState(null);
  const [categoryMix, setCategoryMix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [localSearch, setLocalSearch] = useState('');
  const search = txSearchPrefill || localSearch;
  const [txnType, setTxnType] = useState('All');
  const [datePreset, setDatePreset] = useState('all');
  const [page, setPage] = useState(0);
  const pageSize = 25;

  // Custom Category State
  const [customCategories, setCustomCategories] = useState([]);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  // CSV Import State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importSummary, setImportSummary] = useState(null);
  const [importing, setImporting] = useState(false);

  // Edit & Delete State
  const [editingTxn, setEditingTxn] = useState(null);
  const [deletingTxnId, setDeletingTxnId] = useState(null);

  const handleSearchChange = (value) => {
    if (txSearchPrefill) setTxSearchPrefill('');
    setLocalSearch(value);
    setPage(0);
  };

  const dateRange = useMemo(() => computeDateWindow(datePreset), [datePreset]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (txnType !== 'All') params.append('txn_type', txnType);
        if (selectedCategoryFilter !== 'All') params.append('category', selectedCategoryFilter);
        if (dateRange.start) params.append('start_date', dateRange.start);
        if (dateRange.end) params.append('end_date', dateRange.end);
        params.append('limit', pageSize.toString());
        params.append('offset', (page * pageSize).toString());

        const [txRes, sumRes, mixRes] = await Promise.allSettled([
          api.get(`/api/transactions?${params.toString()}`),
          api.get('/api/overview/summary'),
          api.get('/api/overview/category-mix?month=all'),
        ]);

        if (!isMounted) return;
        if (txRes.status === 'fulfilled') {
          setTransactions(txRes.value?.data || []);
          setTotalCount(txRes.value?.total || 0);
        } else {
          setError(txRes.reason?.message || 'Failed to load transactions.');
        }
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value);
        if (mixRes.status === 'fulfilled') setCategoryMix(mixRes.value || []);
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load transactions.');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [refreshTrigger, search, txnType, selectedCategoryFilter, dateRange.start, dateRange.end, page]);

  const availableCategories = useMemo(() => {
    const set = new Set([
      ...DEFAULT_EXPENSE_CATEGORIES,
      ...DEFAULT_INCOME_CATEGORIES,
      ...customCategories,
      ...transactions.map((t) => t.category).filter(Boolean),
    ]);
    return Array.from(set);
  }, [customCategories, transactions]);

  const categoryColors = useMemo(
    () => getCategoryColorMap(transactions.map((transaction) => transaction.category)),
    [transactions]
  );

  const topCategoriesTotal = useMemo(
    () => categoryMix.reduce((sum, item) => sum + (item.amount || 0), 0),
    [categoryMix]
  );

  const handleExport = async () => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (txnType !== 'All') params.append('txn_type', txnType);
    if (selectedCategoryFilter !== 'All') params.append('category', selectedCategoryFilter);
    if (dateRange.start) params.append('start_date', dateRange.start);
    if (dateRange.end) params.append('end_date', dateRange.end);

    if (DEMO_MODE) {
      try {
        const result = await api.get(`/api/transactions?${params.toString()}`);
        const fields = ['txn_date', 'txn_type', 'description', 'amount', 'category', 'notes'];
        const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
        const csv = [fields.join(','), ...result.data.map((row) => fields.map((field) => quote(row[field])).join(','))].join('\r\n');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        link.download = 'finpilot-demo-transactions.csv';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
        notify('Synthetic demo transactions exported locally.', 'success');
      } catch (err) {
        notify(err.message || 'Unable to export demo transactions.', 'error');
      }
      return;
    }
    window.open(`/api/transactions/export-csv?${params.toString()}`, '_blank');
    notify('Export started — downloading CSV file.', 'success');
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (DEMO_MODE) {
      notify('CSV import is unavailable in demo mode. Use Add Expense or Add Income instead.', 'warning');
      e.target.value = '';
      return;
    }
    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const importPreview = await api.upload('/api/transactions/import-csv', formData);
      setImportSummary(importPreview);
    } catch (err) {
      notify(err.message || 'Failed to parse CSV.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importSummary?.preview || importSummary.preview.length === 0) return;
    setImporting(true);
    try {
      const res = await api.post('/api/transactions/confirm-import', {
        rows: importSummary.preview,
      });
      notify(res.message || 'Transactions imported successfully!', 'success');
      setShowImportModal(false);
      setImportSummary(null);
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Import confirmation failed.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/transactions/${id}`);
      notify('Transaction deleted successfully.', 'success');
      setDeletingTxnId(null);
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Failed to delete transaction.', 'error');
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingTxn) return;
    try {
      await api.put(`/api/transactions/${editingTxn.id}`, {
        txn_date: editingTxn.txn_date,
        txn_type: editingTxn.txn_type,
        description: editingTxn.description,
        amount: parseFloat(editingTxn.amount),
        category: editingTxn.category,
        notes: editingTxn.notes || '',
      });
      notify('Transaction updated successfully.', 'success');
      setEditingTxn(null);
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Failed to update transaction.', 'error');
    }
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    const trimmed = customCategoryInput.trim();
    if (!trimmed) return;
    if (!availableCategories.includes(trimmed)) {
      setCustomCategories((prev) => [trimmed, ...prev]);
    }
    filterByCategory(trimmed);
    setPage(0);
    notify(`Custom category "${trimmed}" added and active!`, 'success');
    setCustomCategoryInput('');
    setShowAddCategoryModal(false);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header inside Lavender Gradient Band */}
      <section className="paykey-page-hero">
        <div>
          <h1>Transactions</h1>
          <p>Track all your transactions in one place</p>
        </div>

        <div className="paykey-hero-controls">
          <button
            type="button"
            onClick={() => openAddTx('Expense')}
            className="paykey-header-pill"
          >
            <MinusCircle className="text-rose-500" aria-hidden="true" />
            <span>Add Expense</span>
          </button>
          <button
            type="button"
            onClick={() => openAddTx('Income')}
            className="paykey-header-pill paykey-header-pill--primary"
          >
            <PlusCircle aria-hidden="true" />
            <span>Add Income</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <section className="paykey-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Type Tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--surface-raised)]">
            {['All', 'Income', 'Expense'].map((typeOpt) => (
              <button
                key={typeOpt}
                type="button"
                onClick={() => {
                  setTxnType(typeOpt);
                  setPage(0);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  txnType === typeOpt
                    ? 'bg-[var(--color-card-solid)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {typeOpt}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <select
              aria-label="Filter by category"
              value={selectedCategoryFilter}
              onChange={(e) => {
                filterByCategory(e.target.value);
                setPage(0);
              }}
              className="px-3.5 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs font-medium outline-none"
            >
              <option value="All">All Categories</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              aria-label="Filter by date range"
              value={datePreset}
              onChange={(e) => {
                setDatePreset(e.target.value);
                setPage(0);
              }}
              className="px-3.5 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs font-medium outline-none"
            >
              <option value="all">All Time</option>
              <option value="this_month">This Month</option>
              <option value="last_3m">Last 3 Months</option>
              <option value="last_6m">Last 6 Months</option>
            </select>

            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddCategoryModal(true)}
              className="px-3 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>+ Category</span>
            </button>

            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-3 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Split: Summary Left + Table Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Summary Column */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="paykey-card paykey-card--tint p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="text-xs text-[var(--color-text-secondary)] block">Total Income</span>
                <strong className="text-xl font-bold text-[var(--color-text-primary)] font-tabular block">
                  {formatCurrency(summary?.total_income ?? 0)}
                </strong>
              </div>
            </div>

            <div className="border-t border-[var(--color-border)] pt-4 flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-full bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                <ArrowDownRight className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="text-xs text-[var(--color-text-secondary)] block">Total Expenses</span>
                <strong className="text-xl font-bold text-[var(--color-text-primary)] font-tabular block">
                  {formatCurrency(summary?.total_expenses ?? 0)}
                </strong>
              </div>
            </div>
          </div>

          <div className="paykey-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--color-text-primary)] m-0">Top Categories</h2>
              {selectedCategoryFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => {
                    filterByCategory('All');
                    setPage(0);
                  }}
                  className="text-[11px] font-semibold text-[var(--color-primary)] cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>

            {categoryMix.length > 0 ? (
              <ul className="space-y-3 m-0 p-0 list-none">
                {categoryMix.slice(0, 5).map((item) => {
                  const pct = topCategoriesTotal > 0 ? Math.round((item.amount / topCategoriesTotal) * 100) : 0;
                  const barColor = getCategoryColor(item.category);
                  const active = selectedCategoryFilter === item.category;
                  return (
                    <li key={item.category}>
                      <button
                        type="button"
                        onClick={() => {
                          filterByCategory(active ? 'All' : item.category);
                          setPage(0);
                        }}
                        className={`w-full text-left p-2 rounded-xl transition cursor-pointer ${
                          active ? 'bg-[var(--surface-raised)] ring-1 ring-[var(--color-primary)]' : 'hover:bg-[var(--surface-raised)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[var(--color-text-primary)] truncate">
                            {item.category}
                          </span>
                          <span className="font-bold text-[var(--color-text-secondary)] font-tabular">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--color-border)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(6, pct)}%`, backgroundColor: barColor }}
                          />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-secondary)] m-0 py-3">
                Category distribution appears once expenses are logged.
              </p>
            )}
          </div>
        </aside>

        {/* Right Table Card */}
        <section className="lg:col-span-9 paykey-card overflow-hidden">
          {loading ? (
            <LoadingSpinner text="Loading transactions..." />
          ) : transactions.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-base font-semibold text-[var(--color-text-primary)] m-0">
                No transactions match your filter.
              </p>
              <p className="text-xs text-[var(--color-text-secondary)] m-0">
                Adjust your search criteria or add a new expense or income entry.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--surface-raised)] text-[var(--color-text-secondary)] font-semibold border-b border-[var(--color-border)]">
                  <tr>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {transactions.map((tx) => {
                    const categoryColor = categoryColors[tx.category];
                    const categoryTextColor = getCategoryTextColor(tx.category, theme);
                    const isExpense = tx.txn_type === 'Expense';
                    return (
                      <tr key={tx.id} className="hover:bg-[var(--surface-raised)] transition-colors">
                        <td className="py-3.5 px-4 font-mono text-[var(--color-text-secondary)] whitespace-nowrap">
                          {tx.txn_date}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[var(--color-text-primary)]">{tx.description}</div>
                          {tx.notes && <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{tx.notes}</div>}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              filterByCategory(tx.category);
                              setPage(0);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer hover:opacity-80"
                            style={{
                              color: categoryTextColor,
                              backgroundColor: `${categoryColor}22`,
                            }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: categoryColor }} aria-hidden="true" />
                            <span>{tx.category}</span>
                          </button>
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-bold font-tabular text-sm whitespace-nowrap ${
                            isExpense ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {isExpense ? '-' : '+'}{formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                              isExpense
                                ? 'bg-rose-500/12 text-rose-600'
                                : 'bg-emerald-500/12 text-emerald-600'
                            }`}
                          >
                            {tx.txn_type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => setEditingTxn(tx)}
                            className="p-1.5 rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--surface-raised)] transition-colors cursor-pointer"
                            title="Edit Transaction"
                            aria-label={`Edit ${tx.description}`}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTxnId(tx.id)}
                            className="p-1.5 rounded-full text-[var(--color-text-muted)] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Transaction"
                            aria-label={`Delete ${tx.description}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="flex items-center justify-between p-4 border-t border-[var(--color-border)] bg-[var(--surface-raised)] text-xs text-[var(--color-text-secondary)]">
            <div>
              Showing {transactions.length} of {totalCount} transactions
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3.5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] font-semibold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="font-bold">Page {page + 1}</span>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * pageSize >= totalCount}
                className="px-3.5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Add Custom Category Modal */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="paykey-card bg-[var(--color-card-solid)] max-w-sm w-full p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-1">Create Custom Category</h3>
            <p className="text-xs text-[var(--color-text-secondary)] mb-4">
              Add a custom expense or income category for filtering.
            </p>
            <form onSubmit={handleAddCustomCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-strong)] mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Pet Care, Gaming, Side Hustle"
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--color-border)] text-sm outline-none focus:border-[var(--color-primary)]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--surface-raised)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Transaction Modal */}
      {editingTxn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="paykey-card bg-[var(--color-card-solid)] max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-4">
              Edit Transaction #{editingTxn.id}
            </h3>
            <form onSubmit={handleUpdate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editingTxn.amount}
                  onChange={(e) => setEditingTxn({ ...editingTxn, amount: e.target.value })}
                  className="w-full p-2.5 rounded-2xl border border-[var(--color-border)] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={editingTxn.description}
                  onChange={(e) => setEditingTxn({ ...editingTxn, description: e.target.value })}
                  className="w-full p-2.5 rounded-2xl border border-[var(--color-border)] text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">Category</label>
                <select
                  value={editingTxn.category}
                  onChange={(e) => setEditingTxn({ ...editingTxn, category: e.target.value })}
                  className="w-full p-2.5 rounded-2xl border border-[var(--color-border)] text-sm"
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editingTxn.txn_date}
                  onChange={(e) => setEditingTxn({ ...editingTxn, txn_date: e.target.value })}
                  className="w-full p-2.5 rounded-2xl border border-[var(--color-border)] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTxn(null)}
                  className="px-4 py-2 rounded-full text-[var(--color-text-secondary)] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[var(--color-primary)] text-white font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTxnId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="paykey-card bg-[var(--color-card-solid)] max-w-sm w-full p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] mb-2">Delete Transaction?</h3>
            <p className="text-xs text-[var(--color-text-secondary)] mb-5">
              This action cannot be undone. Are you sure you want to delete transaction #{deletingTxnId}?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTxnId(null)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--surface-raised)] cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deletingTxnId)}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="paykey-card bg-[var(--color-card-solid)] max-w-2xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[var(--color-primary)]" />
                <h3 className="text-base font-bold text-[var(--color-text-primary)]">Import Transactions CSV</h3>
              </div>
              <button type="button" onClick={() => setShowImportModal(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-[var(--color-text-muted)]" />
              </button>
            </div>

            <p className="text-xs text-[var(--color-text-secondary)] mb-4">
              Upload bank statements or CSV files. FinPilot validates dates, amounts, and duplicates before importing.
            </p>

            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="w-full p-3 border-2 border-dashed border-[var(--color-border)] rounded-2xl text-xs mb-4 cursor-pointer"
            />

            {importSummary && (
              <div className="space-y-3 mb-4">
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-2.5 bg-[var(--surface-raised)] rounded-xl">
                    <div className="font-bold">{importSummary.total_rows}</div>
                    <div className="text-[10px] text-[var(--color-text-secondary)]">Total Rows</div>
                  </div>
                  <div className="p-2.5 bg-emerald-50 rounded-xl">
                    <div className="font-bold text-emerald-700">{importSummary.valid_count}</div>
                    <div className="text-[10px] text-emerald-600">Valid</div>
                  </div>
                  <div className="p-2.5 bg-amber-50 rounded-xl">
                    <div className="font-bold text-amber-700">
                      {(importSummary.skipped_db_dup_count || 0) + (importSummary.skipped_file_dup_count || 0)}
                    </div>
                    <div className="text-[10px] text-amber-600">Duplicates</div>
                  </div>
                  <div className="p-2.5 bg-rose-50 rounded-xl">
                    <div className="font-bold text-rose-700">{importSummary.invalid_count}</div>
                    <div className="text-[10px] text-rose-600">Invalid</div>
                  </div>
                </div>

                {importSummary.preview && importSummary.preview.length > 0 && (
                  <div className="max-h-48 overflow-y-auto rounded-2xl border border-[var(--color-border)] text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-[var(--surface-raised)] font-bold sticky top-0">
                        <tr>
                          <th className="p-2">Date</th>
                          <th className="p-2">Description</th>
                          <th className="p-2">Category</th>
                          <th className="p-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {importSummary.preview.map((r, i) => (
                          <tr key={i}>
                            <td className="p-2">{r.txn_date}</td>
                            <td className="p-2">{r.description}</td>
                            <td className="p-2">{r.category}</td>
                            <td className="p-2 text-right font-mono font-bold">{formatCurrency(r.amount, { decimals: 2 })}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={!importSummary?.valid_count || importing}
                className="px-5 py-2 bg-[var(--color-primary)] text-white rounded-full text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                {importing ? 'Importing...' : `Import ${importSummary?.valid_count || 0} Transactions`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
