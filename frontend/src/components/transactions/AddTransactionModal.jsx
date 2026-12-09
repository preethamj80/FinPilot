import React, { useState, useEffect } from 'react';
import { X, Sparkles, Plus, Loader2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { api } from '../../api/client';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES, formatCurrency } from '../../utils/categories';

function AddTransactionModalForm({ defaultType, onClose, onSaved }) {
  const { notify } = useFinance();

  const [txnType, setTxnType] = useState(defaultType || 'Expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(defaultType === 'Income' ? 'Salary' : 'Food & Dining');
  const [txnDate, setTxnDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [predicting, setPredicting] = useState(false);
  const [predictionMethod, setPredictionMethod] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleTypeChange = (nextType) => {
    setTxnType(nextType);
    setCategory(nextType === 'Income' ? 'Salary' : 'Food & Dining');
  };

  useEffect(() => {
    if (!description.trim() || description.length < 3) {
      return undefined;
    }

    const timer = setTimeout(async () => {
      setPredicting(true);
      try {
        const res = await api.post('/api/transactions/predict-category', {
          description,
          txn_type: txnType,
        });
        if (res && res.category) {
          setCategory(res.category);
          setPredictionMethod(res.method || 'Auto-suggested');
        }
      } catch {
        // Fallback silently
      } finally {
        setPredicting(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [description, txnType]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than zero.');
      return;
    }

    if (!description.trim()) {
      setError('Please provide a description.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/api/transactions', {
        txn_date: txnDate,
        txn_type: txnType,
        description: description.trim(),
        amount: parsedAmount,
        category,
        notes: notes.trim(),
      });

      notify(
        `${txnType === 'Income' ? 'Income' : 'Expense'} of ${formatCurrency(parsedAmount)} saved successfully!`,
        'success'
      );

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = txnType === 'Income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-txn-modal-title"
    >
      <div className="paykey-card bg-[var(--color-card-solid)] max-w-md w-full shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)] bg-[var(--surface-raised)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center font-bold">
              <Plus className="w-5 h-5" />
            </div>
            <h3 id="add-txn-modal-title" className="text-base font-bold text-[var(--color-text-primary)]">
              Add Transaction
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-secondary-bg)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 p-1 bg-[var(--surface-raised)] rounded-2xl">
            <button
              type="button"
              onClick={() => handleTypeChange('Expense')}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                txnType === 'Expense'
                  ? 'bg-[var(--color-card-solid)] text-rose-600 shadow-sm'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Expense (Outflow)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('Income')}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                txnType === 'Income'
                  ? 'bg-[var(--color-card-solid)] text-emerald-600 shadow-sm'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Income (Inflow)
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-strong)] mb-1">
              Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-bold text-lg">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-8 pr-4 py-2.5 rounded-2xl border border-[var(--color-border)] focus:border-[var(--color-primary)] text-lg font-bold outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[var(--color-text-strong)]">
                Description <span className="text-rose-500">*</span>
              </label>
              {predicting && (
                <span className="text-[11px] text-[var(--color-primary)] flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Suggesting category...
                </span>
              )}
            </div>
            <input
              type="text"
              required
              placeholder="e.g. Swiggy lunch, Grocery store, Uber"
              value={description}
              onChange={(e) => {
                const next = e.target.value;
                setDescription(next);
                if (next.trim().length < 3) setPredictionMethod('');
              }}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--color-border)] focus:border-[var(--color-primary)] text-sm outline-none transition-all"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[var(--color-text-strong)]">Category</label>
              {predictionMethod && (
                <span className="text-[10px] text-accent-700 font-medium bg-accent-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {predictionMethod}
                </span>
              )}
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--color-border)] focus:border-[var(--color-primary)] text-sm outline-none cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-strong)] mb-1">Date</label>
            <input
              type="date"
              required
              value={txnDate}
              onChange={(e) => setTxnDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[var(--color-border)] focus:border-[var(--color-primary)] text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Notes <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Split with Priya"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-2xl border border-[var(--color-border)] focus:border-[var(--color-primary)] text-xs outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--surface-raised)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-full bg-[var(--color-primary)] hover:brightness-110 text-white text-xs font-bold shadow-sm flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                </>
              ) : (
                'Save Transaction'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AddTransactionModal() {
  const { isAddTxModalOpen, addTxDefaultType, closeAddTx, triggerRefresh } = useFinance();

  if (!isAddTxModalOpen) return null;

  return (
    <AddTransactionModalForm
      key={addTxDefaultType}
      defaultType={addTxDefaultType}
      onClose={closeAddTx}
      onSaved={triggerRefresh}
    />
  );
}
