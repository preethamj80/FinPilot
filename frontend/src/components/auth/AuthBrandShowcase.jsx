import React from 'react';
import {
  Sparkles,
  TrendingUp,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownLeft,
  Bot,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo';

export default function AuthBrandShowcase() {
  return (
    <div
      className="relative w-full h-full text-white p-8 sm:p-10 lg:p-12 flex flex-col justify-between overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 80% 15%, rgba(255,255,255,0.22) 0%, transparent 55%), linear-gradient(155deg, #686da4 0%, #8388b8 48%, #54598f 100%)',
      }}
    >
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.85) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative z-10 space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white border border-white/25 text-[11px] font-bold uppercase tracking-widest backdrop-blur-sm">
          <Sparkles className="w-3.5 h-3.5 text-white" />
          Spend Smarter.
        </div>

        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
          Your Money. Your Future.{' '}
          <span className="text-white/85">Under Control.</span>
        </h2>

        <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-md font-normal">
          Understand your spending, forecast your cashflow, and make smarter financial decisions with FinPilot.
        </p>
      </div>

      <div className="relative z-10 my-6 sm:my-8">
        <div className="relative mx-auto max-w-md rounded-[26px] bg-white/85 backdrop-blur-xl border border-white/70 p-5 sm:p-6 shadow-2xl space-y-4 text-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={30} variant="circle" />
              <div>
                <span className="text-xs font-bold text-slate-900 tracking-tight">FinPilot Vault</span>
                <span className="block text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Real-Time Active
                </span>
              </div>
            </div>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-50 text-accent-700">
              Preview
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-white to-accent-50/70 border border-white space-y-2 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="uppercase tracking-wider font-semibold text-[10px]">
                Available Liquid Cash
              </span>
              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold text-[11px] bg-emerald-50 px-2 py-0.5 rounded-full">
                <TrendingUp className="w-3 h-3" /> +14.2%
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-tabular">
                ₹1,48,500
              </span>
              <div className="text-right">
                <span className="text-[10px] font-bold text-accent-600 block">Safe to Spend</span>
                <span className="text-xs font-bold text-slate-900 font-tabular">₹4,950 /day</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/60">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 mb-1">
                <ArrowDownLeft className="w-3.5 h-3.5" />
                <span>Monthly Inflow</span>
              </div>
              <span className="text-sm font-bold text-slate-900 font-tabular">₹85,000</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Salary &amp; Returns</span>
            </div>

            <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/60">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 mb-1">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Monthly Outflow</span>
              </div>
              <span className="text-sm font-bold text-slate-900 font-tabular">₹32,400</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Bills &amp; Spending</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-accent-950/90 border border-accent-200/70 flex items-start gap-2.5">
            <div className="p-1.5 rounded-xl bg-accent-100 text-accent-700 shrink-0 mt-0.5">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-700 block">
                FinPilot Assistant
              </span>
              <p className="text-[11px] text-slate-700 leading-snug mt-0.5">
                &ldquo;Your savings margin is ahead of target this month with steady cashflow.&rdquo;
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 pt-4 border-t border-white/20 flex items-center justify-between text-xs text-white/80">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-white shrink-0" />
          <span>Local SQLite Vault</span>
        </div>
        <span className="text-white/70 text-[11px]">Private &amp; session-protected</span>
      </div>
    </div>
  );
}
