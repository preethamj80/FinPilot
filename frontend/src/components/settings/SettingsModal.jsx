import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Moon,
  RefreshCw,
  Settings as SettingsIcon,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinanceContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../api/client';
import { DEMO_MODE } from '../../demo/demoMode';

export default function SettingsModal() {
  const { user } = useAuth();
  const { isSettingsOpen, closeSettings, refreshTrigger, triggerRefresh, notify } = useFinance();
  const { theme, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('0');
  const [safetyReserve, setSafetyReserve] = useState('2000');
  const [savingsTarget, setSavingsTarget] = useState('0');
  const [savingSettings, setSavingSettings] = useState(false);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [resetting, setResetting] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  useEffect(() => {
    if (!isSettingsOpen) return undefined;
    let isMounted = true;
    async function loadSettings() {
      setLoading(true);
      try {
        const res = await api.get('/api/settings');
        if (isMounted && res) {
          setOpeningBalance(res.opening_balance?.toString() || '0');
          setSafetyReserve(res.safety_reserve?.toString() || '2000');
          setSavingsTarget(res.monthly_savings_target?.toString() || '0');
        }
      } catch {
        // Keep current values if settings fetch fails.
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadSettings();
    return () => {
      isMounted = false;
    };
  }, [isSettingsOpen, refreshTrigger]);

  if (!isSettingsOpen) return null;

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.put('/api/settings', {
        opening_balance: parseFloat(openingBalance) || 0,
        safety_reserve: parseFloat(safetyReserve) || 0,
        monthly_savings_target: parseFloat(savingsTarget) || 0,
      });
      notify('Financial parameters updated successfully!', 'success');
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Failed to update settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      const res = await api.post('/api/settings/load-demo');
      notify(res.message || 'Demo transactions loaded successfully!', 'success');
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Failed to load demo data.', 'error');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleResetData = async () => {
    if (resetConfirmInput.trim().toUpperCase() !== 'RESET') {
      notify('Type RESET to confirm deletion.', 'warning');
      return;
    }
    setResetting(true);
    try {
      const res = await api.post('/api/settings/reset-data');
      notify(res.message || 'All transactions cleared successfully.', 'success');
      setShowResetConfirm(false);
      setResetConfirmInput('');
      triggerRefresh();
    } catch (err) {
      notify(err.message || 'Reset failed.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="paykey-card bg-[var(--color-card-solid)] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center">
              <SettingsIcon className="w-5 h-5" />
            </span>
            <div>
              <h2 id="settings-modal-title" className="text-lg font-bold text-[var(--color-text-primary)]">
                Settings &amp; Preferences
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Account details, safe-to-spend rules, theme, and data management.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close settings"
            className="paykey-circle-arrow"
          >
            <X />
          </button>
        </div>

        {/* Account & Theme */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--color-border)]">
            <span className="text-[var(--color-text-muted)] flex items-center gap-1.5 mb-1">
              <User className="w-3.5 h-3.5" /> Signed In As
            </span>
            <strong className="text-sm text-[var(--color-text-primary)] block truncate">
              {user?.full_name || user?.username || 'User'}
            </strong>
          </div>
          <div className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--color-border)]">
            <span className="text-[var(--color-text-muted)] block mb-1">Email Address</span>
            <strong className="text-sm text-[var(--color-text-primary)] block truncate">
              {user?.email || 'N/A'}
            </strong>
          </div>
          <div className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--color-border)] flex items-center justify-between gap-2">
            <div>
              <span className="text-[var(--color-text-muted)] block mb-1">Appearance</span>
              <strong className="text-sm text-[var(--color-text-primary)] capitalize">{theme} Mode</strong>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-full bg-[var(--color-card-solid)] border border-[var(--color-border)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:border-[var(--color-primary)]"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              Switch
            </button>
          </div>
        </div>

        {/* Safe-to-Spend Parameters */}
        <form onSubmit={handleSaveSettings} className="p-4 sm:p-5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--color-border)] space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text-primary)]">Safe-to-Spend Parameters</h3>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Define your opening balance, protected safety cushion, and monthly savings target.
            </p>
          </div>

          {loading ? (
            <p className="text-xs text-[var(--color-text-secondary)] py-2">Loading saved parameters…</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">
                  Opening Balance (₹)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  required
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">
                  Safety Reserve (₹)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  required
                  value={safetyReserve}
                  onChange={(e) => setSafetyReserve(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">
                  Savings Target (₹)
                </label>
                <input
                  type="number"
                  step="50"
                  min="0"
                  required
                  value={savingsTarget}
                  onChange={(e) => setSavingsTarget(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] font-bold"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings || loading}
              className="px-5 py-2.5 rounded-full bg-[var(--color-primary)] hover:brightness-110 text-white text-xs font-bold cursor-pointer"
            >
              {savingSettings ? 'Saving…' : 'Update Parameters'}
            </button>
          </div>
        </form>

        {/* Data Management */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-text-primary)]">
            <Database className="w-4 h-4 text-[var(--color-primary)]" />
            <span>Data Management</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {!DEMO_MODE && (
              <div className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--color-border)] flex flex-col justify-between gap-3">
                <div>
                  <div className="font-bold text-[var(--color-text-primary)] flex items-center gap-1.5 mb-1">
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    Load Demo Records
                  </div>
                  <p className="text-[var(--color-text-secondary)]">
                    Populate realistic demo transactions to explore charts and forecasts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  disabled={loadingDemo}
                  className="px-4 py-2 rounded-full border border-[var(--color-border)] bg-[var(--color-card-solid)] font-bold text-[var(--color-text-primary)] hover:border-[var(--color-primary)] cursor-pointer"
                >
                  {loadingDemo ? 'Populating…' : 'Populate Demo Data'}
                </button>
              </div>
            )}

            <div className="p-4 rounded-2xl border border-rose-200/70 bg-rose-50/40 flex flex-col justify-between gap-3">
              <div>
                <div className="font-bold text-rose-700 flex items-center gap-1.5 mb-1">
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  {DEMO_MODE ? 'Restore Demo Samples' : 'Clear Financial History'}
                </div>
                <p className="text-rose-700/80">
                  {DEMO_MODE
                    ? 'Restore the original synthetic sample dataset for this browser session.'
                    : 'Permanently delete your transactions while keeping settings intact.'}
                </p>
              </div>
              {!showResetConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="px-4 py-2 rounded-full border border-rose-300 bg-[var(--color-card-solid)] text-rose-700 font-bold hover:bg-rose-600 hover:text-white cursor-pointer"
                >
                  {DEMO_MODE ? 'Restore Samples…' : 'Reset Records…'}
                </button>
              ) : (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Type RESET to confirm</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="RESET"
                      value={resetConfirmInput}
                      onChange={(e) => setResetConfirmInput(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-rose-300 text-xs font-bold uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleResetData}
                      disabled={resetConfirmInput.trim().toUpperCase() !== 'RESET' || resetting}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
                    >
                      {resetting ? '…' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowResetConfirm(false);
                        setResetConfirmInput('');
                      }}
                      className="px-2.5 py-1.5 rounded-xl text-[var(--color-text-secondary)] hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
