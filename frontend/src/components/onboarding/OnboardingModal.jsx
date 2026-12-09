import React, { useState } from 'react';
import { ArrowRight, Check, PiggyBank, TrendingUp, Wallet, X } from 'lucide-react';
import { api } from '../../api/client';
import { useFinance } from '../../context/FinanceContext';
import { DEMO_MODE } from '../../demo/demoMode';

export default function OnboardingModal() {
  const { triggerRefresh, notify } = useFinance();
  const [isOpen, setIsOpen] = useState(() => {
    if (DEMO_MODE) return false;
    try {
      return !localStorage.getItem('finpilot_onboarding_completed');
    } catch {
      return false;
    }
  });
  const [step, setStep] = useState(1);

  const [openingBalance, setOpeningBalance] = useState('');
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeSource, setIncomeSource] = useState('Salary');
  const [savingsTarget, setSavingsTarget] = useState('');

  const handleFinish = async () => {
    try {
      const ob = parseFloat(openingBalance) || 0;
      const st = parseFloat(savingsTarget) || 0;
      if (ob > 0 || st > 0) {
        await api.put('/api/settings', {
          opening_balance: ob,
          safety_reserve: 2000,
          monthly_savings_target: st,
        });
      }

      const inc = parseFloat(incomeAmount);
      if (!isNaN(inc) && inc > 0) {
        await api.post('/api/transactions', {
          txn_date: new Date().toISOString().split('T')[0],
          txn_type: 'Income',
          description: `Starting ${incomeSource}`,
          amount: inc,
          category: incomeSource,
          notes: 'Added during onboarding',
        });
      }

      notify('Welcome to FinPilot! Your finances are set up.', 'success');
      triggerRefresh();
    } catch {
      // Continue anyway
    } finally {
      try {
        localStorage.setItem('finpilot_onboarding_completed', 'true');
      } catch {
        // Ignore storage restrictions
      }
      setIsOpen(false);
    }
  };

  const handleSkip = () => {
    try {
      localStorage.setItem('finpilot_onboarding_completed', 'true');
    } catch {
      // Ignore storage restrictions
    }
    setIsOpen(false);
  };

  if (!isOpen || DEMO_MODE) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Onboarding setup"
    >
      <div className="paykey-card bg-[var(--color-card-solid)] max-w-lg w-full p-6 sm:p-8 shadow-2xl relative">
        <button
          type="button"
          onClick={handleSkip}
          className="absolute right-5 top-5 p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] rounded-full hover:bg-[var(--surface-raised)]"
          title="Skip onboarding"
          aria-label="Skip onboarding"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Step Indicator */}
        <div className="flex items-center gap-1.5 mb-6 pr-8">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full flex-1 transition-all ${
                s <= step ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center mb-2">
              <Wallet className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Welcome to FinPilot!</h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Let's personalize your Safe-to-Spend engine. What is your current available bank balance?
            </p>
            <div className="relative pt-2">
              <span className="absolute left-3.5 top-5 text-[var(--color-text-muted)] font-bold text-lg">₹</span>
              <input
                type="number"
                min="0"
                autoFocus
                placeholder="e.g. 25000"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="w-full pl-8 pr-4 py-3 rounded-2xl border border-[var(--color-border)] text-lg font-bold outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Monthly Inflow</h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              How much money do you typically earn or receive each month?
            </p>
            <div className="space-y-3 pt-2 text-xs">
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">
                  Estimated Monthly Income (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  autoFocus
                  placeholder="e.g. 50000"
                  value={incomeAmount}
                  onChange={(e) => setIncomeAmount(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-[var(--color-border)] text-base font-bold outline-none focus:border-[var(--color-primary)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--color-text-strong)] mb-1">Primary Source</label>
                <select
                  value={incomeSource}
                  onChange={(e) => setIncomeSource(e.target.value)}
                  className="w-full p-2.5 rounded-2xl border border-[var(--color-border)]"
                >
                  <option value="Salary">Salary (Full-time)</option>
                  <option value="Freelance">Freelance / Contract</option>
                  <option value="Business Income">Business / Trade</option>
                  <option value="Other Income">Other / Allowance</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-accent-50 text-accent-600 flex items-center justify-center mb-2">
              <PiggyBank className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[var(--color-text-primary)]">Monthly Savings Goal</h2>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              How much would you like to protect and save each month before calculating daily spendable cash? (Leave 0 to skip).
            </p>
            <div className="relative pt-2">
              <span className="absolute left-3.5 top-5 text-[var(--color-text-muted)] font-bold text-lg">₹</span>
              <input
                type="number"
                min="0"
                autoFocus
                placeholder="e.g. 5000"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(e.target.value)}
                className="w-full pl-8 pr-4 py-3 rounded-2xl border border-[var(--color-border)] text-lg font-bold outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>
        )}

        <div className="mt-8 pt-4 border-t border-[var(--color-border)] flex items-center justify-between">
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            Skip for now
          </button>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--surface-raised)] cursor-pointer"
              >
                Back
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="px-5 py-2.5 bg-[var(--color-primary)] hover:brightness-110 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="px-6 py-2.5 bg-[var(--color-primary)] hover:brightness-110 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Launch Dashboard <Check className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
