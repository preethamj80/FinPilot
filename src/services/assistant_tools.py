"""Gemini Function Declarations and local Python execution bridge for FinPilot."""

from __future__ import annotations

import json
import logging
from typing import Any

from google.genai import types

from src.services import indian_calculators as calc
from src.services.live_finance_info import retrieve_official_indian_finance_info

logger = logging.getLogger(__name__)


def _schema(
    properties: dict[str, Any],
    required: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": properties,
        "required": required or [],
    }


def _num(desc: str) -> dict[str, Any]:
    return {"type": "number", "description": desc}


def _int(desc: str) -> dict[str, Any]:
    return {"type": "integer", "description": desc}


def _str(desc: str) -> dict[str, Any]:
    return {"type": "string", "description": desc}


def build_assistant_tool_declarations() -> list[types.FunctionDeclaration]:
    """Return modular FunctionDeclaration tools wrapping Python calculators & live info retrieval."""
    return [
        types.FunctionDeclaration(
            name="calculate_sip",
            description=(
                "Calculate future value, total invested, and estimated gains of a monthly SIP in INR. "
                "Do not invent an undisclosed return rate as a single assured forecast—either use the user's rate "
                "or call for multiple explicitly labeled illustrative scenarios (e.g., 8%, 10%, 12%)."
            ),
            parameters_json_schema=_schema(
                {
                    "monthly_investment": _num("Monthly SIP amount in INR"),
                    "annual_rate_pct": _num("Expected annual return rate in % (e.g., 12)"),
                    "years": _num("Investment duration in years"),
                },
                ["monthly_investment", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_lumpsum",
            description="Calculate future value of a one-time lumpsum investment in INR.",
            parameters_json_schema=_schema(
                {
                    "principal": _num("One-time investment amount in INR"),
                    "annual_rate_pct": _num("Expected annual return rate in %"),
                    "years": _num("Duration in years"),
                },
                ["principal", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_step_up_sip",
            description="Calculate maturity of a Step-Up SIP where monthly contribution rises annually by a percentage.",
            parameters_json_schema=_schema(
                {
                    "initial_monthly": _num("Starting monthly SIP in INR"),
                    "annual_step_up_pct": _num("Annual percentage increase in SIP amount"),
                    "annual_rate_pct": _num("Expected annual return rate in %"),
                    "years": _num("Duration in years"),
                },
                ["initial_monthly", "annual_step_up_pct", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_compound_interest",
            description="Calculate compound interest in INR with configurable compounding frequency (1=annual, 2=half-yearly, 4=quarterly, 12=monthly).",
            parameters_json_schema=_schema(
                {
                    "principal": _num("Principal amount in INR"),
                    "annual_rate_pct": _num("Annual interest rate in %"),
                    "years": _num("Tenure in years"),
                    "compounding_per_year": _int("Compounding periods per year (1, 2, 4, 12, 365; default 4)"),
                },
                ["principal", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_cagr",
            description="Calculate Compound Annual Growth Rate (CAGR %) between initial and ending INR values.",
            parameters_json_schema=_schema(
                {
                    "beginning_value": _num("Initial value in INR"),
                    "ending_value": _num("Final value in INR"),
                    "years": _num("Duration in years"),
                },
                ["beginning_value", "ending_value", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_xirr",
            description="Calculate annualized XIRR % from dated cashflows (negative for investments/outflows, positive for redemptions/inflows).",
            parameters_json_schema=_schema(
                {
                    "cashflows": {
                        "type": "array",
                        "description": "List of cashflow objects with date (YYYY-MM-DD) and amount in INR",
                        "items": _schema(
                            {
                                "date": _str("ISO date YYYY-MM-DD"),
                                "amount": _num("Cashflow in INR (negative outflow, positive inflow)"),
                            },
                            ["date", "amount"],
                        ),
                    }
                },
                ["cashflows"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_swp",
            description="Calculate Systematic Withdrawal Plan (SWP) corpus balance and depletion risk in INR.",
            parameters_json_schema=_schema(
                {
                    "initial_corpus": _num("Starting investment corpus in INR"),
                    "monthly_withdrawal": _num("Monthly withdrawal amount in INR"),
                    "annual_rate_pct": _num("Assumed annual return rate in %"),
                    "years": _num("Withdrawal duration in years"),
                },
                ["initial_corpus", "monthly_withdrawal", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_stp",
            description="Calculate Systematic Transfer Plan (STP) moving monthly INR from a source fund to a target fund.",
            parameters_json_schema=_schema(
                {
                    "source_corpus": _num("Initial source fund balance in INR"),
                    "monthly_transfer": _num("Monthly transfer amount in INR"),
                    "source_annual_rate_pct": _num("Assumed source fund return % p.a."),
                    "target_annual_rate_pct": _num("Assumed target fund return % p.a."),
                    "years": _num("Duration in years"),
                },
                ["source_corpus", "monthly_transfer", "source_annual_rate_pct", "target_annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_inflation_adjusted",
            description="Calculate inflation-adjusted future cost or purchasing power erosion in INR.",
            parameters_json_schema=_schema(
                {
                    "amount": _num("Base amount in INR"),
                    "annual_inflation_pct": _num("Annual inflation rate in %"),
                    "years": _num("Years ahead"),
                    "mode": _str("'future_cost' (default) or 'purchasing_power'"),
                },
                ["amount", "annual_inflation_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_investment_goal",
            description="Calculate required monthly SIP and today's lumpsum to reach a future INR financial goal.",
            parameters_json_schema=_schema(
                {
                    "target_amount": _num("Target future corpus in INR"),
                    "annual_rate_pct": _num("Assumed annual return rate in %"),
                    "years": _num("Years until goal"),
                    "existing_corpus": _num("Existing savings toward this goal in INR (default 0)"),
                },
                ["target_amount", "annual_rate_pct", "years"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_emi",
            description="Calculate monthly EMI, total interest, and total repayment for an Indian home, car, personal, or education loan.",
            parameters_json_schema=_schema(
                {
                    "principal": _num("Loan principal in INR"),
                    "annual_rate_pct": _num("Annual interest rate in %"),
                    "tenure_months": _int("Loan tenure in months (e.g., 240 for 20 years)"),
                },
                ["principal", "annual_rate_pct", "tenure_months"],
            ),
        ),
        types.FunctionDeclaration(
            name="generate_loan_schedule",
            description="Generate year-by-year amortization schedule (opening/principal/interest/closing balance) in INR.",
            parameters_json_schema=_schema(
                {
                    "principal": _num("Loan principal in INR"),
                    "annual_rate_pct": _num("Annual interest rate in %"),
                    "tenure_months": _int("Tenure in months"),
                },
                ["principal", "annual_rate_pct", "tenure_months"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_loan_prepayment",
            description="Calculate months and interest saved in INR by adding monthly extra EMI or a lumpsum loan prepayment.",
            parameters_json_schema=_schema(
                {
                    "principal": _num("Loan principal in INR"),
                    "annual_rate_pct": _num("Annual interest rate in %"),
                    "tenure_months": _int("Original tenure in months"),
                    "extra_monthly": _num("Optional extra monthly payment in INR"),
                    "lump_sum": _num("Optional one-time prepayment in INR"),
                    "lump_sum_month": _int("Month number of lumpsum prepayment (default 1)"),
                },
                ["principal", "annual_rate_pct", "tenure_months"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_credit_card_interest",
            description="Calculate Indian credit card revolving interest and payoff duration under minimum-due vs fixed payment.",
            parameters_json_schema=_schema(
                {
                    "balance": _num("Outstanding card balance in INR"),
                    "annual_apr_pct": _num("Annualized interest rate % p.a. (e.g., 36 or 42)"),
                    "minimum_due_pct": _num("Minimum due percentage (default 5)"),
                    "min_due_floor": _num("Minimum due INR floor (default 200)"),
                    "fixed_monthly_payment": _num("Optional fixed monthly payoff in INR"),
                },
                ["balance", "annual_apr_pct"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_fd_maturity",
            description="Calculate Indian Fixed Deposit (FD) maturity amount and interest (quarterly compounding by default).",
            parameters_json_schema=_schema(
                {
                    "principal": _num("FD deposit amount in INR"),
                    "annual_rate_pct": _num("FD interest rate % p.a."),
                    "tenure_months": _int("FD tenure in months"),
                    "compounding_per_year": _int("Compounding frequency per year (default 4)"),
                },
                ["principal", "annual_rate_pct", "tenure_months"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_rd_maturity",
            description="Calculate Indian Recurring Deposit (RD) maturity amount and interest under quarterly compounding.",
            parameters_json_schema=_schema(
                {
                    "monthly_deposit": _num("Monthly RD installment in INR"),
                    "annual_rate_pct": _num("RD interest rate % p.a."),
                    "tenure_months": _int("RD tenure in months"),
                },
                ["monthly_deposit", "annual_rate_pct", "tenure_months"],
            ),
        ),
        types.FunctionDeclaration(
            name="analyze_monthly_budget",
            description="Analyze monthly INR income vs Needs/Wants/Savings categories against 50/30/20 guidelines.",
            parameters_json_schema=_schema(
                {
                    "monthly_income": _num("Monthly take-home income in INR"),
                    "category_expenses": {
                        "type": "object",
                        "description": "Mapping of expense category names to monthly INR amounts",
                    },
                },
                ["monthly_income", "category_expenses"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_savings_rate",
            description="Calculate monthly net savings, annual projection, and savings rate %.",
            parameters_json_schema=_schema(
                {
                    "monthly_income": _num("Monthly income in INR"),
                    "monthly_expenses": _num("Monthly expenses in INR"),
                },
                ["monthly_income", "monthly_expenses"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_emergency_fund",
            description="Calculate target emergency fund corpus in INR, shortfall against current reserve, and time to fill.",
            parameters_json_schema=_schema(
                {
                    "monthly_essential_expenses": _num("Monthly essential living expenses in INR"),
                    "months_target": _int("Target coverage months (commonly 6; default 6)"),
                    "current_reserve": _num("Existing liquid emergency fund in INR"),
                    "monthly_contribution": _num("Optional monthly savings added toward emergency fund in INR"),
                },
                ["monthly_essential_expenses"],
            ),
        ),
        types.FunctionDeclaration(
            name="calculate_retirement_corpus",
            description="Estimate inflation-adjusted Indian retirement corpus and required monthly SIP.",
            parameters_json_schema=_schema(
                {
                    "current_age": _int("Current age"),
                    "retirement_age": _int("Planned retirement age"),
                    "life_expectancy": _int("Assumed life expectancy age"),
                    "current_monthly_expenses": _num("Current monthly living expenses in INR"),
                    "annual_inflation_pct": _num("Assumed annual inflation %"),
                    "post_retire_return_pct": _num("Assumed post-retirement annual return %"),
                    "pre_retire_return_pct": _num("Assumed pre-retirement annual return %"),
                    "existing_corpus": _num("Existing retirement savings in INR"),
                },
                [
                    "current_age",
                    "retirement_age",
                    "life_expectancy",
                    "current_monthly_expenses",
                    "annual_inflation_pct",
                    "post_retire_return_pct",
                    "pre_retire_return_pct",
                ],
            ),
        ),
        types.FunctionDeclaration(
            name="estimate_indian_take_home_salary",
            description=(
                "Calculate Indian income tax and monthly/annual take-home salary using explicitly passed tax slabs "
                "(retrieved from official Income Tax India sources or explicitly supplied—never hardcode outdated slabs)."
            ),
            parameters_json_schema=_schema(
                {
                    "annual_ctc": _num("Annual CTC or gross salary in INR"),
                    "tax_slabs": {
                        "type": "array",
                        "description": "Ascending list of {up_to: number_or_null, rate_pct: number}",
                        "items": _schema(
                            {
                                "up_to": {"type": ["number", "null"], "description": "Upper limit in INR or null for top bracket"},
                                "rate_pct": _num("Marginal slab tax rate %"),
                            },
                            ["rate_pct"],
                        ),
                    },
                    "standard_deduction": _num("Standard deduction in INR"),
                    "annual_deductions": _num("Additional eligible deductions (80C/80D/etc.) in INR"),
                    "employee_epf_annual": _num("Employee EPF contribution per year in INR"),
                    "employer_epf_annual": _num("Employer EPF contribution excluded from taxable gross in INR"),
                    "professional_tax_annual": _num("Annual professional tax in INR (default 2400)"),
                    "cess_pct": _num("Health & Education Cess % (default 4)"),
                    "regime_label": _str("'new' or 'old'"),
                    "financial_year": _str("Applicable Financial Year e.g. FY 2026-27"),
                },
                ["annual_ctc", "tax_slabs"],
            ),
        ),
        types.FunctionDeclaration(
            name="lookup_current_indian_finance_info",
            description=(
                "Retrieve current/latest verified Indian financial information from official portals "
                "(RBI, SEBI, AMFI, IRDAI, PFRDA, Income Tax Department, GST Portal, EPFO, NPCI, NSE, BSE, NSI) "
                "such as income tax slabs, deduction limits, repo rate, small-savings rates, or mutual fund NAV."
            ),
            parameters_json_schema=_schema(
                {
                    "query": _str("Specific official Indian finance query (include scheme name if asking for NAV)"),
                    "financial_year": _str("Optional Indian Financial Year (e.g. FY 2026-27)"),
                },
                ["query"],
            ),
        ),
    ]


_TOOL_REGISTRY = {
    "calculate_sip": calc.calculate_sip,
    "calculate_lumpsum": calc.calculate_lumpsum,
    "calculate_step_up_sip": calc.calculate_step_up_sip,
    "calculate_compound_interest": calc.calculate_compound_interest,
    "calculate_cagr": calc.calculate_cagr,
    "calculate_xirr": calc.calculate_xirr,
    "calculate_swp": calc.calculate_swp,
    "calculate_stp": calc.calculate_stp,
    "calculate_inflation_adjusted": calc.calculate_inflation_adjusted,
    "calculate_investment_goal": calc.calculate_investment_goal,
    "calculate_emi": calc.calculate_emi,
    "generate_loan_schedule": calc.generate_loan_schedule,
    "calculate_loan_prepayment": calc.calculate_loan_prepayment,
    "calculate_credit_card_interest": calc.calculate_credit_card_interest,
    "calculate_fd_maturity": calc.calculate_fd_maturity,
    "calculate_rd_maturity": calc.calculate_rd_maturity,
    "analyze_monthly_budget": calc.analyze_monthly_budget,
    "calculate_savings_rate": calc.calculate_savings_rate,
    "calculate_emergency_fund": calc.calculate_emergency_fund,
    "calculate_retirement_corpus": calc.calculate_retirement_corpus,
    "estimate_indian_take_home_salary": calc.estimate_indian_take_home_salary,
}


def dispatch_assistant_tool(
    tool_name: str,
    raw_args: dict[str, Any] | str | None,
    *,
    api_key: str = "",
) -> dict[str, Any]:
    """Execute a declared FinPilot assistant tool safely and return structured JSON."""
    if isinstance(raw_args, str):
        try:
            args = json.loads(raw_args)
        except json.JSONDecodeError:
            return {"error": f"Invalid JSON arguments for tool '{tool_name}'."}
    else:
        args = dict(raw_args or {})

    if tool_name == "lookup_current_indian_finance_info":
        return retrieve_official_indian_finance_info(
            query=str(args.get("query", "")),
            financial_year=args.get("financial_year"),
            api_key=api_key,
        )

    fn = _TOOL_REGISTRY.get(tool_name)
    if fn is None:
        return {"error": f"Unknown tool '{tool_name}'."}

    try:
        return fn(**args)
    except (ValueError, TypeError, KeyError) as exc:
        return {
            "error": str(exc),
            "guidance": "If required numerical inputs or rates are missing, ask the user clearly or explicitly label illustrative scenarios without inventing hidden assumptions.",
        }
    except Exception as exc:
        logger.warning("Unexpected tool failure in %s: %s", tool_name, type(exc).__name__)
        return {"error": f"Tool '{tool_name}' failed temporarily."}
