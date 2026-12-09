"""Deterministic Indian Personal Finance, Investment, and Banking Calculation Engine.

All monetary inputs and outputs are strictly in Indian Rupees (INR / ₹) formatted
using en-IN lakh/crore grouping via src.formatting. Return, interest, inflation,
and tax rates must be supplied explicitly—never silently invented.
"""

from __future__ import annotations

from datetime import date, datetime
import math
from typing import Any

from src.formatting import CURRENCY_CODE, CURRENCY_SYMBOL, LOCALE_CODE, format_inr


def _validate_positive(name: str, value: float) -> float:
    num = float(value)
    if not math.isfinite(num) or num <= 0:
        raise ValueError(f"{name} must be greater than zero.")
    return num


def _validate_non_negative(name: str, value: float) -> float:
    num = float(value)
    if not math.isfinite(num) or num < 0:
        raise ValueError(f"{name} cannot be negative.")
    return num


def _validate_rate(name: str, rate_pct: float, max_rate: float = 200.0) -> float:
    num = float(rate_pct)
    if not math.isfinite(num) or num < 0 or num > max_rate:
        raise ValueError(f"{name} must be between 0% and {max_rate}%.")
    return num


def _inr_block(values: dict[str, float], decimals: int = 0) -> dict[str, str]:
    return {key: format_inr(val, decimals=decimals) for key, val in values.items()}


def _base_meta(calculator: str, assumptions: list[str], disclaimer: str | None = None) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "calculator": calculator,
        "currency": CURRENCY_CODE,
        "currency_symbol": CURRENCY_SYMBOL,
        "locale": LOCALE_CODE,
        "assumptions": assumptions,
    }
    if disclaimer:
        meta["disclaimer"] = disclaimer
    return meta


# ---------------------------------------------------------------------------
# A. INVESTMENT CALCULATORS
# ---------------------------------------------------------------------------


def calculate_sip(
    monthly_investment: float,
    annual_rate_pct: float,
    years: float,
) -> dict[str, Any]:
    """Calculate Systematic Investment Plan (SIP) future value in INR."""
    p = _validate_positive("monthly_investment", monthly_investment)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=100.0)
    y = _validate_positive("years", years)

    months = max(1, round(y * 12))
    monthly_rate = (r / 100.0) / 12.0
    total_invested = p * months

    if monthly_rate == 0:
        future_value = total_invested
    else:
        future_value = p * (((1 + monthly_rate) ** months - 1) / monthly_rate) * (1 + monthly_rate)

    estimated_returns = max(0.0, future_value - total_invested)
    abs_return_pct = (estimated_returns / total_invested) * 100.0 if total_invested > 0 else 0.0

    result_nums = {
        "monthly_investment": round(p, 2),
        "total_invested": round(total_invested, 2),
        "estimated_returns": round(estimated_returns, 2),
        "future_value": round(future_value, 2),
    }
    return {
        **_base_meta(
            "sip",
            [
                f"Monthly SIP amount: {format_inr(p)}",
                f"Expected annual return rate: {r:.2f}% p.a. (compounded monthly, start-of-month investment)",
                f"Investment tenure: {y:g} years ({months} monthly installments)",
            ],
            "Market-linked mutual fund returns are not guaranteed; projection assumes the specified rate.",
        ),
        **result_nums,
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "months": months,
        "absolute_return_pct": round(abs_return_pct, 2),
        "formatted_inr": _inr_block(result_nums),
    }


def calculate_lumpsum(
    principal: float,
    annual_rate_pct: float,
    years: float,
) -> dict[str, Any]:
    """Calculate future value of a one-time lumpsum investment in INR."""
    p = _validate_positive("principal", principal)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=100.0)
    y = _validate_positive("years", years)

    future_value = p if r == 0 else p * ((1 + r / 100.0) ** y)
    estimated_returns = max(0.0, future_value - p)
    abs_return_pct = (estimated_returns / p) * 100.0

    nums = {
        "principal": round(p, 2),
        "estimated_returns": round(estimated_returns, 2),
        "future_value": round(future_value, 2),
    }
    return {
        **_base_meta(
            "lumpsum",
            [
                f"One-time investment: {format_inr(p)}",
                f"Expected annual return rate: {r:.2f}% p.a. compounded annually",
                f"Investment tenure: {y:g} years",
            ],
            "Market-linked investments carry risk and returns are illustrative, not assured.",
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "absolute_return_pct": round(abs_return_pct, 2),
        "formatted_inr": _inr_block(nums),
    }


def calculate_step_up_sip(
    initial_monthly: float,
    annual_step_up_pct: float,
    annual_rate_pct: float,
    years: float,
) -> dict[str, Any]:
    """Calculate Step-up SIP maturity where monthly SIP increases every 12 months."""
    p0 = _validate_positive("initial_monthly", initial_monthly)
    step = _validate_rate("annual_step_up_pct", annual_step_up_pct, max_rate=100.0)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=100.0)
    y = _validate_positive("years", years)

    months = max(1, round(y * 12))
    monthly_rate = (r / 100.0) / 12.0
    balance = 0.0
    total_invested = 0.0
    final_monthly = p0

    for m in range(months):
        year_index = m // 12
        monthly_amt = p0 * ((1 + step / 100.0) ** year_index)
        final_monthly = monthly_amt
        total_invested += monthly_amt
        balance = (balance + monthly_amt) * (1 + monthly_rate)

    estimated_returns = max(0.0, balance - total_invested)
    nums = {
        "initial_monthly": round(p0, 2),
        "final_monthly_installment": round(final_monthly, 2),
        "total_invested": round(total_invested, 2),
        "estimated_returns": round(estimated_returns, 2),
        "future_value": round(balance, 2),
    }
    return {
        **_base_meta(
            "step_up_sip",
            [
                f"Starting monthly SIP: {format_inr(p0)} stepped up by {step:.1f}% every year",
                f"Expected annual return rate: {r:.2f}% p.a. over {y:g} years ({months} months)",
            ],
            "Projection assumes disciplined annual step-ups and steady illustrative returns.",
        ),
        **nums,
        "annual_step_up_pct": round(step, 2),
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "months": months,
        "formatted_inr": _inr_block(nums),
    }


def calculate_compound_interest(
    principal: float,
    annual_rate_pct: float,
    years: float,
    compounding_per_year: int = 4,
) -> dict[str, Any]:
    """Calculate compound interest with configurable compounding frequency."""
    p = _validate_positive("principal", principal)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=100.0)
    y = _validate_positive("years", years)
    k = int(compounding_per_year)
    if k not in (1, 2, 4, 12, 365):
        raise ValueError("compounding_per_year must be 1, 2, 4, 12, or 365.")

    maturity_amount = p if r == 0 else p * ((1 + (r / 100.0) / k) ** (k * y))
    interest_earned = max(0.0, maturity_amount - p)
    nums = {
        "principal": round(p, 2),
        "interest_earned": round(interest_earned, 2),
        "maturity_amount": round(maturity_amount, 2),
    }
    return {
        **_base_meta(
            "compound_interest",
            [
                f"Principal: {format_inr(p)}",
                f"Annual interest rate: {r:.2f}% p.a., compounded {k} time(s)/year for {y:g} years",
            ],
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "compounding_per_year": k,
        "formatted_inr": _inr_block(nums),
    }


def calculate_cagr(
    beginning_value: float,
    ending_value: float,
    years: float,
) -> dict[str, Any]:
    """Calculate Compound Annual Growth Rate (CAGR) over a given period."""
    v0 = _validate_positive("beginning_value", beginning_value)
    v1 = _validate_non_negative("ending_value", ending_value)
    y = _validate_positive("years", years)

    cagr_pct = (((v1 / v0) ** (1.0 / y)) - 1.0) * 100.0
    total_gain = v1 - v0
    nums = {
        "beginning_value": round(v0, 2),
        "ending_value": round(v1, 2),
        "total_gain": round(total_gain, 2),
    }
    return {
        **_base_meta(
            "cagr",
            [
                f"Start value: {format_inr(v0)}, End value: {format_inr(v1)} over {y:g} years",
            ],
        ),
        **nums,
        "years": round(y, 2),
        "cagr_pct": round(cagr_pct, 2),
        "multiple": round(v1 / v0, 3),
        "formatted_inr": _inr_block(nums),
    }


def _parse_cf_date(raw: date | datetime | str) -> date:
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw
    return datetime.fromisoformat(str(raw).strip()).date()


def calculate_xirr(cashflows: list[dict[str, Any]] | list[tuple[date | str, float]]) -> dict[str, Any]:
    """Calculate annualized XIRR (%) from dated cashflows (negative = invested, positive = received)."""
    if not cashflows or len(cashflows) < 2:
        raise ValueError("At least two dated cashflows are required to calculate XIRR.")

    parsed: list[tuple[date, float]] = []
    for item in cashflows:
        if isinstance(item, dict):
            dt = _parse_cf_date(item["date"])
            amt = float(item["amount"])
        else:
            dt = _parse_cf_date(item[0])
            amt = float(item[1])
        if not math.isfinite(amt):
            raise ValueError("Cashflow amounts must be finite numbers.")
        parsed.append((dt, amt))

    parsed.sort(key=lambda pair: pair[0])
    d0 = parsed[0][0]
    d_last = parsed[-1][0]
    if d_last <= d0:
        raise ValueError("Cashflows must span more than one calendar date.")

    has_pos = any(amt > 0 for _, amt in parsed)
    has_neg = any(amt < 0 for _, amt in parsed)
    if not (has_pos and has_neg):
        raise ValueError("XIRR requires at least one investment outflow (negative) and one inflow (positive).")

    day_offsets = [((dt - d0).days / 365.0, amt) for dt, amt in parsed]

    def xnpv(rate: float) -> float:
        base = 1.0 + rate
        if base <= 0:
            return float("inf")
        return sum(amt / (base ** yr) for yr, amt in day_offsets)

    grid = [-0.99, -0.95, -0.9, -0.8, -0.6, -0.4, -0.2, -0.1, 0.0, 0.05, 0.1, 0.15, 0.25, 0.4, 0.7, 1.0, 2.0, 5.0, 15.0, 50.0]
    lo = hi = None
    prev_r = grid[0]
    prev_v = xnpv(prev_r)
    for r in grid[1:]:
        v = xnpv(r)
        if abs(v) < 1e-9:
            lo = hi = r
            break
        if prev_v * v <= 0:
            lo, hi = prev_r, r
            break
        prev_r, prev_v = r, v

    if lo is None or hi is None:
        raise ValueError("Could not bracket a valid real XIRR rate for the supplied cashflows.")

    if lo != hi:
        f_lo = xnpv(lo)
        for _ in range(100):
            mid = 0.5 * (lo + hi)
            f_mid = xnpv(mid)
            if abs(f_mid) < 1e-9 or abs(hi - lo) < 1e-9:
                lo = hi = mid
                break
            if f_lo * f_mid <= 0:
                hi = mid
            else:
                lo = mid
                f_lo = f_mid

    rate = 0.5 * (lo + hi)
    total_invested = sum(-amt for _, amt in parsed if amt < 0)
    total_withdrawn = sum(amt for _, amt in parsed if amt > 0)
    net_gain = total_withdrawn - total_invested

    nums = {
        "total_invested": round(total_invested, 2),
        "total_inflows": round(total_withdrawn, 2),
        "net_gain": round(net_gain, 2),
    }
    return {
        **_base_meta(
            "xirr",
            [
                f"Calculated over {len(parsed)} cashflows from {d0.isoformat()} to {d_last.isoformat()}",
                "Uses 365-day year basis (standard Indian mutual fund XIRR convention)",
            ],
        ),
        **nums,
        "xirr_pct": round(rate * 100.0, 2),
        "cashflow_count": len(parsed),
        "formatted_inr": _inr_block(nums),
    }


def calculate_swp(
    initial_corpus: float,
    monthly_withdrawal: float,
    annual_rate_pct: float,
    years: float,
) -> dict[str, Any]:
    """Calculate Systematic Withdrawal Plan (SWP) corpus trajectory."""
    corpus = _validate_positive("initial_corpus", initial_corpus)
    withdrawal = _validate_positive("monthly_withdrawal", monthly_withdrawal)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=60.0)
    y = _validate_positive("years", years)

    months = max(1, round(y * 12))
    monthly_rate = (r / 100.0) / 12.0
    balance = corpus
    total_withdrawn = 0.0
    depleted_month: int | None = None

    for m in range(1, months + 1):
        balance *= 1.0 + monthly_rate
        actual_w = min(balance, withdrawal)
        total_withdrawn += actual_w
        balance -= actual_w
        if balance <= 1e-6:
            balance = 0.0
            if depleted_month is None:
                depleted_month = m
            break

    nums = {
        "initial_corpus": round(corpus, 2),
        "monthly_withdrawal": round(withdrawal, 2),
        "total_withdrawn": round(total_withdrawn, 2),
        "final_balance": round(balance, 2),
    }
    return {
        **_base_meta(
            "swp",
            [
                f"Initial corpus: {format_inr(corpus)}, monthly SWP: {format_inr(withdrawal)}",
                f"Expected return: {r:.2f}% p.a. over {y:g} years ({months} months)",
            ],
            "Actual mutual fund SWP sustainability fluctuates with market sequence-of-returns risk.",
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "months": months,
        "depleted_early": depleted_month is not None,
        "depleted_month": depleted_month,
        "formatted_inr": _inr_block(nums),
    }


def calculate_stp(
    source_corpus: float,
    monthly_transfer: float,
    source_annual_rate_pct: float,
    target_annual_rate_pct: float,
    years: float,
) -> dict[str, Any]:
    """Calculate Systematic Transfer Plan (STP) from a source fund to a target fund."""
    src0 = _validate_positive("source_corpus", source_corpus)
    xfer = _validate_positive("monthly_transfer", monthly_transfer)
    r_src = _validate_rate("source_annual_rate_pct", source_annual_rate_pct, max_rate=60.0)
    r_tgt = _validate_rate("target_annual_rate_pct", target_annual_rate_pct, max_rate=60.0)
    y = _validate_positive("years", years)

    months = max(1, round(y * 12))
    i_src = (r_src / 100.0) / 12.0
    i_tgt = (r_tgt / 100.0) / 12.0
    src_bal = src0
    tgt_bal = 0.0
    total_transferred = 0.0
    months_transferred = 0

    for _ in range(months):
        src_bal *= 1.0 + i_src
        tgt_bal *= 1.0 + i_tgt
        if src_bal > 0:
            actual_x = min(src_bal, xfer)
            src_bal -= actual_x
            tgt_bal += actual_x
            total_transferred += actual_x
            months_transferred += 1

    combined = src_bal + tgt_bal
    total_gain = combined - src0
    nums = {
        "source_corpus": round(src0, 2),
        "total_transferred": round(total_transferred, 2),
        "final_source_balance": round(src_bal, 2),
        "final_target_balance": round(tgt_bal, 2),
        "total_combined_value": round(combined, 2),
        "estimated_gain": round(total_gain, 2),
    }
    return {
        **_base_meta(
            "stp",
            [
                f"Source fund ({r_src:.2f}% p.a.) transferring {format_inr(xfer)}/mo into target fund ({r_tgt:.2f}% p.a.) over {y:g} years",
            ],
            "Each STP unit transfer is treated as a redemption for capital gains tax in India; returns are illustrative.",
        ),
        **nums,
        "months_transferred": months_transferred,
        "years": round(y, 2),
        "formatted_inr": _inr_block(nums),
    }


def calculate_inflation_adjusted(
    amount: float,
    annual_inflation_pct: float,
    years: float,
    mode: str = "future_cost",
) -> dict[str, Any]:
    """Calculate inflation-adjusted future cost or purchasing power erosion in INR."""
    amt = _validate_positive("amount", amount)
    inf = _validate_rate("annual_inflation_pct", annual_inflation_pct, max_rate=50.0)
    y = _validate_positive("years", years)
    norm_mode = mode.strip().lower()
    if norm_mode not in ("future_cost", "purchasing_power"):
        raise ValueError("mode must be 'future_cost' or 'purchasing_power'.")

    factor = (1.0 + inf / 100.0) ** y
    adjusted = amt * factor if norm_mode == "future_cost" else amt / factor
    pct_change = ((adjusted - amt) / amt) * 100.0

    nums = {
        "base_amount": round(amt, 2),
        "adjusted_amount": round(adjusted, 2),
    }
    return {
        **_base_meta(
            "inflation_adjusted",
            [
                f"Base amount: {format_inr(amt)}, inflation rate: {inf:.2f}% p.a. over {y:g} years ({norm_mode})",
            ],
        ),
        **nums,
        "annual_inflation_pct": round(inf, 2),
        "years": round(y, 2),
        "mode": norm_mode,
        "percentage_change": round(pct_change, 2),
        "formatted_inr": _inr_block(nums),
    }


def calculate_investment_goal(
    target_amount: float,
    annual_rate_pct: float,
    years: float,
    existing_corpus: float = 0.0,
) -> dict[str, Any]:
    """Calculate required monthly SIP or today's lumpsum to reach a future INR goal."""
    target = _validate_positive("target_amount", target_amount)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=60.0)
    y = _validate_positive("years", years)
    existing = _validate_non_negative("existing_corpus", existing_corpus)

    months = max(1, round(y * 12))
    monthly_rate = (r / 100.0) / 12.0
    fv_existing = existing if r == 0 else existing * ((1.0 + r / 100.0) ** y)
    remaining_target = max(0.0, target - fv_existing)

    if remaining_target == 0:
        req_sip = 0.0
        req_lumpsum = 0.0
    elif monthly_rate == 0:
        req_sip = remaining_target / months
        req_lumpsum = remaining_target
    else:
        sip_factor = (((1.0 + monthly_rate) ** months - 1.0) / monthly_rate) * (1.0 + monthly_rate)
        req_sip = remaining_target / sip_factor
        req_lumpsum = remaining_target / ((1.0 + r / 100.0) ** y)

    nums = {
        "target_amount": round(target, 2),
        "existing_corpus": round(existing, 2),
        "projected_existing_corpus_value": round(fv_existing, 2),
        "remaining_target_corpus": round(remaining_target, 2),
        "required_monthly_sip": round(req_sip, 2),
        "required_lumpsum_today": round(req_lumpsum, 2),
    }
    return {
        **_base_meta(
            "investment_goal",
            [
                f"Goal target: {format_inr(target)} in {y:g} years ({months} months)",
                f"Existing corpus: {format_inr(existing)} growing at assumed {r:.2f}% p.a.",
            ],
            "Market-linked return assumptions are not guaranteed; review goals annually.",
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "years": round(y, 2),
        "months": months,
        "formatted_inr": _inr_block(nums),
    }


# ---------------------------------------------------------------------------
# B. BANKING & LOAN CALCULATORS
# ---------------------------------------------------------------------------


def calculate_emi(
    principal: float,
    annual_rate_pct: float,
    tenure_months: int,
) -> dict[str, Any]:
    """Calculate Equated Monthly Installment (EMI) and total interest for a loan."""
    p = _validate_positive("principal", principal)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=60.0)
    n = int(tenure_months)
    if n <= 0 or n > 600:
        raise ValueError("tenure_months must be between 1 and 600 months.")

    monthly_rate = (r / 100.0) / 12.0
    if monthly_rate == 0:
        emi = p / n
    else:
        factor = (1.0 + monthly_rate) ** n
        emi = p * monthly_rate * factor / (factor - 1.0)

    total_payment = emi * n
    total_interest = max(0.0, total_payment - p)
    nums = {
        "principal": round(p, 2),
        "monthly_emi": round(emi, 2),
        "total_interest": round(total_interest, 2),
        "total_payment": round(total_payment, 2),
    }
    return {
        **_base_meta(
            "emi",
            [
                f"Loan amount: {format_inr(p)} at {r:.2f}% p.a. reducing balance for {n} months ({n / 12.0:.1f} years)",
            ],
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "tenure_months": n,
        "formatted_inr": _inr_block(nums),
    }


def generate_loan_schedule(
    principal: float,
    annual_rate_pct: float,
    tenure_months: int,
) -> dict[str, Any]:
    """Generate a yearly loan repayment schedule plus EMI breakdown."""
    emi_info = calculate_emi(principal, annual_rate_pct, tenure_months)
    p = float(principal)
    r = float(annual_rate_pct)
    n = int(tenure_months)
    monthly_rate = (r / 100.0) / 12.0
    emi = emi_info["monthly_emi"]
    if monthly_rate > 0:
        factor = (1.0 + monthly_rate) ** n
        raw_emi = p * monthly_rate * factor / (factor - 1.0)
    else:
        raw_emi = p / n

    balance = p
    yearly_schedule: list[dict[str, Any]] = []
    year_open = balance
    year_prin = 0.0
    year_int = 0.0

    for m in range(1, n + 1):
        interest_m = balance * monthly_rate
        principal_m = min(balance, max(0.0, raw_emi - interest_m))
        balance = max(0.0, balance - principal_m)
        year_int += interest_m
        year_prin += principal_m
        if m % 12 == 0 or m == n:
            year_num = ((m - 1) // 12) + 1
            yearly_schedule.append({
                "year": year_num,
                "opening_balance": round(year_open, 2),
                "principal_paid": round(year_prin, 2),
                "interest_paid": round(year_int, 2),
                "closing_balance": round(balance, 2),
            })
            year_open = balance
            year_prin = 0.0
            year_int = 0.0

    return {
        **emi_info,
        "calculator": "loan_schedule",
        "yearly_schedule": yearly_schedule,
    }


def calculate_loan_prepayment(
    principal: float,
    annual_rate_pct: float,
    tenure_months: int,
    extra_monthly: float = 0.0,
    lump_sum: float = 0.0,
    lump_sum_month: int = 1,
) -> dict[str, Any]:
    """Calculate interest and tenure saved via extra monthly EMI or lumpsum prepayments."""
    base = calculate_emi(principal, annual_rate_pct, tenure_months)
    extra_m = _validate_non_negative("extra_monthly", extra_monthly)
    lump = _validate_non_negative("lump_sum", lump_sum)
    if extra_m == 0 and lump == 0:
        raise ValueError("Specify either extra_monthly or lump_sum prepayment greater than zero.")

    lump_m = max(1, int(lump_sum_month))
    r_m = (float(annual_rate_pct) / 100.0) / 12.0
    n = int(tenure_months)
    raw_emi = (
        float(principal) / n
        if r_m == 0
        else float(principal) * r_m * ((1.0 + r_m) ** n) / (((1.0 + r_m) ** n) - 1.0)
    )

    balance = float(principal)
    revised_interest = 0.0
    revised_months = 0

    for m in range(1, n + 1):
        if balance <= 1e-6:
            break
        revised_months = m
        interest_m = balance * r_m
        payment_m = raw_emi + extra_m + (lump if m == lump_m else 0.0)
        principal_m = min(balance, max(0.0, payment_m - interest_m))
        balance = max(0.0, balance - principal_m)
        revised_interest += interest_m
        if balance <= 1e-6:
            break

    interest_saved = max(0.0, base["total_interest"] - revised_interest)
    months_saved = max(0, n - revised_months)

    nums = {
        "principal": round(float(principal), 2),
        "baseline_emi": base["monthly_emi"],
        "original_total_interest": base["total_interest"],
        "revised_total_interest": round(revised_interest, 2),
        "interest_saved": round(interest_saved, 2),
    }
    return {
        **_base_meta(
            "loan_prepayment",
            [
                f"Baseline EMI: {format_inr(base['monthly_emi'])} over {n} months at {annual_rate_pct:.2f}% p.a.",
                f"Prepayment applied: extra {format_inr(extra_m)}/mo + {format_inr(lump)} lumpsum in month {lump_m}",
            ],
            "Check bank prepayment/foreclosure rules; RBI restricts foreclosure charges on individual floating-rate home loans.",
        ),
        **nums,
        "original_months": n,
        "revised_months": revised_months,
        "months_saved": months_saved,
        "formatted_inr": _inr_block(nums),
    }


def calculate_credit_card_interest(
    balance: float,
    annual_apr_pct: float,
    minimum_due_pct: float = 5.0,
    min_due_floor: float = 200.0,
    fixed_monthly_payment: float | None = None,
) -> dict[str, Any]:
    """Simulate Indian credit card revolving interest and payoff duration."""
    bal0 = _validate_positive("balance", balance)
    apr = _validate_rate("annual_apr_pct", annual_apr_pct, max_rate=120.0)
    min_pct = _validate_rate("minimum_due_pct", minimum_due_pct, max_rate=100.0)
    floor = _validate_non_negative("min_due_floor", min_due_floor)
    fixed_pay = (
        _validate_positive("fixed_monthly_payment", fixed_monthly_payment)
        if fixed_monthly_payment is not None
        else None
    )

    monthly_rate = (apr / 100.0) / 12.0
    cur_bal = bal0
    total_interest = 0.0
    total_paid = 0.0
    months = 0
    max_months = 600
    debt_trap = False

    while cur_bal > 0.01 and months < max_months:
        months += 1
        interest_m = cur_bal * monthly_rate
        due_with_interest = cur_bal + interest_m
        if fixed_pay is not None:
            payment = min(due_with_interest, fixed_pay)
        else:
            min_due = max(floor, cur_bal * (min_pct / 100.0))
            payment = min(due_with_interest, min_due)

        if months == 1 and payment <= interest_m and monthly_rate > 0:
            debt_trap = True
            break

        total_interest += interest_m
        total_paid += payment
        cur_bal = max(0.0, due_with_interest - payment)

    nums = {
        "starting_balance": round(bal0, 2),
        "total_interest": round(total_interest, 2),
        "total_paid": round(total_paid, 2),
        "remaining_balance": round(cur_bal, 2),
    }
    return {
        **_base_meta(
            "credit_card_interest",
            [
                f"Revolving card balance: {format_inr(bal0)} at {apr:.2f}% p.a. ({apr / 12.0:.2f}%/month)",
                (
                    f"Fixed monthly payment: {format_inr(fixed_pay)}"
                    if fixed_pay is not None
                    else f"Paying only minimum due ({min_pct:.1f}% or ₹{floor:,.0f} floor)"
                ),
            ],
            "Minimum-due payments trigger heavy compounding and lose interest-free grace periods on fresh spends.",
        ),
        **nums,
        "annual_apr_pct": round(apr, 2),
        "months_to_clear": None if (debt_trap or cur_bal > 0.01) else months,
        "payoff_capped_or_trap": debt_trap or cur_bal > 0.01,
        "formatted_inr": _inr_block(nums),
    }


def calculate_fd_maturity(
    principal: float,
    annual_rate_pct: float,
    tenure_months: int,
    compounding_per_year: int = 4,
) -> dict[str, Any]:
    """Calculate Fixed Deposit (FD) maturity under Indian quarterly compounding convention."""
    p = _validate_positive("principal", principal)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=30.0)
    m = int(tenure_months)
    if m <= 0 or m > 600:
        raise ValueError("tenure_months must be between 1 and 600 months.")
    years = m / 12.0
    k = int(compounding_per_year)
    if k not in (1, 2, 4, 12):
        raise ValueError("compounding_per_year must be 1, 2, 4, or 12.")

    maturity = p if r == 0 else p * ((1.0 + (r / 100.0) / k) ** (k * years))
    interest = max(0.0, maturity - p)
    effective_yield_pct = (((1.0 + (r / 100.0) / k) ** k) - 1.0) * 100.0 if r > 0 else 0.0

    nums = {
        "principal": round(p, 2),
        "interest_earned": round(interest, 2),
        "maturity_amount": round(maturity, 2),
    }
    return {
        **_base_meta(
            "fd_maturity",
            [
                f"FD principal: {format_inr(p)} for {m} months ({years:.2f} years) at {r:.2f}% p.a.",
                f"Compounding frequency: {k} times/year (standard Indian bank FDs compound quarterly)",
            ],
            "FD interest is pre-tax and generally taxable at your Income Tax slab; TDS may apply above statutory limits.",
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "effective_annual_yield_pct": round(effective_yield_pct, 2),
        "tenure_months": m,
        "formatted_inr": _inr_block(nums),
    }


def calculate_rd_maturity(
    monthly_deposit: float,
    annual_rate_pct: float,
    tenure_months: int,
) -> dict[str, Any]:
    """Calculate Recurring Deposit (RD) maturity under Indian bank quarterly compounding."""
    p = _validate_positive("monthly_deposit", monthly_deposit)
    r = _validate_rate("annual_rate_pct", annual_rate_pct, max_rate=30.0)
    n = int(tenure_months)
    if n <= 0 or n > 600:
        raise ValueError("tenure_months must be between 1 and 600 months.")

    total_deposited = p * n
    if r == 0:
        maturity = total_deposited
    else:
        q_rate = (r / 100.0) / 4.0
        maturity = sum(p * ((1.0 + q_rate) ** ((n - idx) / 3.0)) for idx in range(n))

    interest = max(0.0, maturity - total_deposited)
    nums = {
        "monthly_deposit": round(p, 2),
        "total_deposited": round(total_deposited, 2),
        "interest_earned": round(interest, 2),
        "maturity_amount": round(maturity, 2),
    }
    return {
        **_base_meta(
            "rd_maturity",
            [
                f"Monthly RD deposit: {format_inr(p)} for {n} months at {r:.2f}% p.a. compounded quarterly",
            ],
            "RD interest is taxable as per your applicable Income Tax slab.",
        ),
        **nums,
        "annual_rate_pct": round(r, 2),
        "tenure_months": n,
        "formatted_inr": _inr_block(nums),
    }


# ---------------------------------------------------------------------------
# C. PERSONAL FINANCE CALCULATORS
# ---------------------------------------------------------------------------

_NEEDS_CATEGORIES = {
    "rent", "rent & housing", "housing", "groceries", "utilities",
    "health", "health & medical", "medical", "insurance", "education",
    "transportation", "emi", "loan", "bills",
}
_SAVINGS_CATEGORIES = {"savings", "investments", "sip", "ppf", "nps", "fd", "rd"}


def analyze_monthly_budget(
    monthly_income: float,
    category_expenses: dict[str, float],
) -> dict[str, Any]:
    """Analyze monthly INR cashflow against Indian 50/30/20 Needs/Wants/Savings guidelines."""
    income = _validate_positive("monthly_income", monthly_income)
    needs = 0.0
    wants = 0.0
    explicit_savings = 0.0
    cleaned_cats: dict[str, float] = {}

    for raw_cat, raw_val in (category_expenses or {}).items():
        val = _validate_non_negative(f"expense[{raw_cat}]", raw_val)
        cat = str(raw_cat).strip() or "Other"
        cleaned_cats[cat] = cleaned_cats.get(cat, 0.0) + val
        norm = cat.lower()
        if norm in _SAVINGS_CATEGORIES:
            explicit_savings += val
        elif norm in _NEEDS_CATEGORIES:
            needs += val
        else:
            wants += val

    total_outflow = needs + wants
    surplus = income - total_outflow
    total_saved = max(0.0, surplus + explicit_savings)

    nums = {
        "monthly_income": round(income, 2),
        "needs_total": round(needs, 2),
        "wants_total": round(wants, 2),
        "total_expenses": round(total_outflow, 2),
        "net_savings_capacity": round(total_saved, 2),
        "benchmark_50_needs": round(income * 0.50, 2),
        "benchmark_30_wants": round(income * 0.30, 2),
        "benchmark_20_savings": round(income * 0.20, 2),
    }
    return {
        **_base_meta(
            "monthly_budget_analysis",
            [
                f"Monthly take-home income: {format_inr(income)} evaluated against 50% Needs / 30% Wants / 20% Savings guideline",
            ],
        ),
        **nums,
        "needs_pct": round((needs / income) * 100.0, 1),
        "wants_pct": round((wants / income) * 100.0, 1),
        "savings_rate_pct": round((total_saved / income) * 100.0, 1),
        "categories": cleaned_cats,
        "formatted_inr": _inr_block(nums),
    }


def calculate_savings_rate(
    monthly_income: float,
    monthly_expenses: float,
) -> dict[str, Any]:
    """Calculate monthly net savings and savings rate percentage."""
    income = _validate_positive("monthly_income", monthly_income)
    expenses = _validate_non_negative("monthly_expenses", monthly_expenses)
    net = income - expenses
    rate_pct = (net / income) * 100.0

    nums = {
        "monthly_income": round(income, 2),
        "monthly_expenses": round(expenses, 2),
        "net_monthly_savings": round(net, 2),
        "annual_savings_projection": round(net * 12.0, 2),
    }
    return {
        **_base_meta(
            "savings_rate",
            [f"Income: {format_inr(income)} vs Expenses: {format_inr(expenses)} per month"],
        ),
        **nums,
        "savings_rate_pct": round(rate_pct, 1),
        "status": "Surplus" if net >= 0 else "Deficit",
        "formatted_inr": _inr_block(nums),
    }


def calculate_emergency_fund(
    monthly_essential_expenses: float,
    months_target: int = 6,
    current_reserve: float = 0.0,
    monthly_contribution: float | None = None,
) -> dict[str, Any]:
    """Calculate target emergency fund corpus and shortfall timeline."""
    essentials = _validate_positive("monthly_essential_expenses", monthly_essential_expenses)
    m_target = int(months_target)
    if m_target <= 0 or m_target > 36:
        raise ValueError("months_target must be between 1 and 36 months.")
    reserve = _validate_non_negative("current_reserve", current_reserve)
    contrib = (
        _validate_positive("monthly_contribution", monthly_contribution)
        if monthly_contribution is not None
        else None
    )

    target_corpus = essentials * m_target
    shortfall = max(0.0, target_corpus - reserve)
    months_to_reach = math.ceil(shortfall / contrib) if (contrib and shortfall > 0) else (0 if shortfall == 0 else None)

    nums = {
        "monthly_essential_expenses": round(essentials, 2),
        "current_reserve": round(reserve, 2),
        "target_corpus": round(target_corpus, 2),
        "min_3_month_buffer": round(essentials * 3, 2),
        "standard_6_month_buffer": round(essentials * 6, 2),
        "shortfall": round(shortfall, 2),
    }
    return {
        **_base_meta(
            "emergency_fund",
            [
                f"Essential monthly expenses: {format_inr(essentials)} with {m_target}-month safety target",
            ],
            "Keep emergency funds liquid (savings account, sweep-in FD, or liquid/overnight mutual funds).",
        ),
        **nums,
        "months_target": m_target,
        "months_to_fill": months_to_reach,
        "formatted_inr": _inr_block(nums),
    }


def calculate_retirement_corpus(
    current_age: int,
    retirement_age: int,
    life_expectancy: int,
    current_monthly_expenses: float,
    annual_inflation_pct: float,
    post_retire_return_pct: float,
    pre_retire_return_pct: float,
    existing_corpus: float = 0.0,
) -> dict[str, Any]:
    """Estimate inflation-adjusted Indian retirement corpus and required monthly SIP."""
    cur_age = int(current_age)
    ret_age = int(retirement_age)
    life_exp = int(life_expectancy)
    if cur_age < 18 or ret_age <= cur_age or life_exp <= ret_age or life_exp > 110:
        raise ValueError("Ages must satisfy 18 <= current_age < retirement_age < life_expectancy <= 110.")

    monthly_exp = _validate_positive("current_monthly_expenses", current_monthly_expenses)
    inf = _validate_rate("annual_inflation_pct", annual_inflation_pct, max_rate=30.0)
    post_r = _validate_rate("post_retire_return_pct", post_retire_return_pct, max_rate=30.0)
    pre_r = _validate_rate("pre_retire_return_pct", pre_retire_return_pct, max_rate=40.0)
    existing = _validate_non_negative("existing_corpus", existing_corpus)

    yrs_to_retire = ret_age - cur_age
    retire_years = life_exp - ret_age

    monthly_exp_at_retire = monthly_exp * ((1.0 + inf / 100.0) ** yrs_to_retire)
    annual_exp_at_retire = monthly_exp_at_retire * 12.0

    r_post = post_r / 100.0
    g_inf = inf / 100.0
    if abs(r_post - g_inf) < 1e-6:
        required_corpus = annual_exp_at_retire * retire_years
    else:
        real_rate = ((1.0 + r_post) / (1.0 + g_inf)) - 1.0
        # Real annuity due (beginning of each retirement year) covering inflation-indexed living expenses.
        required_corpus = annual_exp_at_retire * ((1.0 - ((1.0 + real_rate) ** (-retire_years))) / real_rate) * (1.0 + real_rate)

    fv_existing = existing * ((1.0 + pre_r / 100.0) ** yrs_to_retire)
    gap_corpus = max(0.0, required_corpus - fv_existing)

    months_to_retire = yrs_to_retire * 12
    i_pre = (pre_r / 100.0) / 12.0
    if gap_corpus == 0:
        req_sip = 0.0
    elif i_pre == 0:
        req_sip = gap_corpus / months_to_retire
    else:
        sip_factor = (((1.0 + i_pre) ** months_to_retire - 1.0) / i_pre) * (1.0 + i_pre)
        req_sip = gap_corpus / sip_factor

    nums = {
        "current_monthly_expenses": round(monthly_exp, 2),
        "monthly_expense_at_retirement": round(monthly_exp_at_retire, 2),
        "required_retirement_corpus": round(required_corpus, 2),
        "projected_existing_corpus": round(fv_existing, 2),
        "additional_corpus_needed": round(gap_corpus, 2),
        "required_monthly_sip": round(req_sip, 2),
    }
    return {
        **_base_meta(
            "retirement_corpus",
            [
                f"Age {cur_age} retiring at {ret_age} ({yrs_to_retire} yrs accumulation; {retire_years} yrs retirement until age {life_exp})",
                f"Assumed inflation: {inf:.2f}% p.a., pre-retirement return: {pre_r:.2f}% p.a., post-retirement return: {post_r:.2f}% p.a.",
            ],
            "All rates are illustrative user/model assumptions; taxation at withdrawal and sequence-of-returns risk can alter actual needs.",
        ),
        **nums,
        "years_to_retirement": yrs_to_retire,
        "retirement_duration_years": retire_years,
        "formatted_inr": _inr_block(nums),
    }


def estimate_indian_take_home_salary(
    annual_ctc: float,
    tax_slabs: list[dict[str, float | None]],
    standard_deduction: float = 0.0,
    annual_deductions: float = 0.0,
    employee_epf_annual: float = 0.0,
    employer_epf_annual: float = 0.0,
    professional_tax_annual: float = 2400.0,
    cess_pct: float = 4.0,
    regime_label: str = "custom",
    financial_year: str = "",
) -> dict[str, Any]:
    """Calculate Indian income tax and take-home salary using explicitly supplied tax slabs.

    tax_slabs format: list of {"up_to": upper_bound_or_None, "rate_pct": marginal_rate}
    sorted in ascending order, e.g. [{"up_to": 300000, "rate_pct": 0}, ..., {"up_to": None, "rate_pct": 30}].
    """
    ctc = _validate_positive("annual_ctc", annual_ctc)
    std_ded = _validate_non_negative("standard_deduction", standard_deduction)
    other_ded = _validate_non_negative("annual_deductions", annual_deductions)
    emp_epf = _validate_non_negative("employee_epf_annual", employee_epf_annual)
    er_epf = _validate_non_negative("employer_epf_annual", employer_epf_annual)
    prof_tax = _validate_non_negative("professional_tax_annual", professional_tax_annual)
    cess_rate = _validate_rate("cess_pct", cess_pct, max_rate=20.0)

    if not tax_slabs:
        raise ValueError("Explicit tax_slabs are required (do not hardcode outdated statutory slabs).")

    gross_taxable_salary = max(0.0, ctc - er_epf)
    taxable_income = max(0.0, gross_taxable_salary - std_ded - other_ded - prof_tax)

    slab_tax = 0.0
    prev_limit = 0.0
    slab_breakdown: list[dict[str, Any]] = []

    for idx, slab in enumerate(tax_slabs):
        upper = slab.get("up_to")
        rate_pct = _validate_rate(f"tax_slabs[{idx}].rate_pct", float(slab["rate_pct"]), max_rate=60.0)
        if upper is not None:
            upper_val = float(upper)
            if upper_val <= prev_limit:
                raise ValueError("tax_slabs 'up_to' thresholds must be strictly increasing.")
            taxable_in_slab = max(0.0, min(taxable_income, upper_val) - prev_limit)
            prev_limit = upper_val
        else:
            taxable_in_slab = max(0.0, taxable_income - prev_limit)

        tax_in_slab = taxable_in_slab * (rate_pct / 100.0)
        slab_tax += tax_in_slab
        if taxable_in_slab > 0:
            slab_breakdown.append({
                "rate_pct": rate_pct,
                "taxable_amount": round(taxable_in_slab, 2),
                "tax": round(tax_in_slab, 2),
            })

    cess = slab_tax * (cess_rate / 100.0)
    total_tax = slab_tax + cess
    annual_in_hand = max(0.0, gross_taxable_salary - total_tax - emp_epf - prof_tax)
    monthly_in_hand = annual_in_hand / 12.0
    effective_tax_rate = (total_tax / ctc) * 100.0 if ctc > 0 else 0.0

    nums = {
        "annual_ctc": round(ctc, 2),
        "gross_salary_after_employer_epf": round(gross_taxable_salary, 2),
        "taxable_income": round(taxable_income, 2),
        "base_income_tax": round(slab_tax, 2),
        "cess": round(cess, 2),
        "total_tax": round(total_tax, 2),
        "annual_take_home": round(annual_in_hand, 2),
        "monthly_take_home": round(monthly_in_hand, 2),
    }
    return {
        **_base_meta(
            "indian_take_home_salary",
            [
                f"Financial Year: {financial_year or 'As specified'}, Regime: {regime_label}",
                f"Standard deduction: {format_inr(std_ded)}, additional eligible deductions: {format_inr(other_ded)}",
                f"Employee EPF: {format_inr(emp_epf)}, Employer EPF: {format_inr(er_epf)}, Professional Tax: {format_inr(prof_tax)}, Cess: {cess_rate:.1f}%",
            ],
            "Does not automatically apply Section 87A rebate, surcharge, or perquisites unless reflected in inputs; verify final tax with Income Tax India rules or a CA.",
        ),
        **nums,
        "effective_tax_rate_pct": round(effective_tax_rate, 2),
        "slab_breakdown": slab_breakdown,
        "formatted_inr": _inr_block(nums),
    }
