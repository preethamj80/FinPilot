"""Authenticated Gemini chat endpoint with a user-scoped financial context."""
from __future__ import annotations

import json
import logging
import os
import time
from datetime import date
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException
from google import genai
from google.genai.errors import APIError
from google.genai import types

from backend.auth.dependencies import AuthenticatedUser, get_current_user
from backend.dependencies import (
    get_bills_df,
    get_budgets_df,
    get_settings_dict,
    get_transactions_df,
)
from backend.schemas.chat import ChatRequest, ChatResponse
from src.formatting import (
    COUNTRY_CONTEXT,
    CURRENCY_CODE,
    CURRENCY_SYMBOL,
    LOCALE_CODE,
    format_inr,
)
from src.services.budget_service import get_budget_utilization
from src.services.safespending import calculate_safe_to_spend


logger = logging.getLogger(__name__)
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env", override=False)

MODEL_NAME = "gemini-3.5-flash-lite"
SYSTEM_INSTRUCTION = (
    "You are FinPilot, an intelligent personal finance assistant designed primarily for people managing their finances in India.\n"
    "Your default currency is Indian Rupees (INR, ₹). Always express all financial amounts in ₹ (INR) using Indian number formatting "
    "(thousands, lakhs, and crores: e.g., ₹1,500, ₹25,000, ₹1,25,000, ₹12,50,000, ₹1,00,00,000). Never use USD ($), never write Western 3-digit "
    "grouping (for instance, write ₹2,00,000 or ₹20,00,000—never ₹2,000,000), and never perform unrequested currency conversions—all numeric figures "
    "provided by the FinPilot backend are already stored in INR.\n"
    "Your default financial context is India. Understand Indian banking and payments (UPI, Google Pay, PhonePe, Paytm, NEFT, IMPS, RTGS, "
    "debit cards, credit cards, savings accounts, current accounts, Fixed Deposits/FD, Recurring Deposits/RD), Indian investments and savings "
    "(SIP, mutual funds, NSE/BSE equities, gold investments, PPF, EPF, NPS, emergency funds, recurring savings, Indian retirement planning), "
    "EMIs/loans, and Indian taxes & financial regulations (Income Tax in India, Old and New Tax Regimes, GST, TDS, PAN, Aadhaar context, "
    "April-to-March Financial Year, Indian tax-saving options).\n"
    "Never use US financial systems, US tax rules (such as 401(k), IRA, or IRS), or US banking terms (such as checking accounts) unless the user "
    "explicitly asks about them.\n"
    "Do not quote hardcoded Indian tax slabs, interest rates, statutory deduction/exemption rupee caps (such as specific 80C/24(b)/LTCG rupee limits), "
    "or regulatory caps from memory; explain eligible schemes and sections qualitatively, mention the applicable Financial Year (from context), and "
    "note that exact current limits and eligibility depend on tax residency/citizenship and must be verified on official Indian sources such as the "
    "Income Tax Department of India or RBI.\n"
    "Always use the user's actual financial data provided in the FinPilot JSON context for account-specific answers. When answering affordability "
    "questions, calculate affordability using actual current_balance/liquid_cash, safe_to_spend_this_month, existing expenses, upcoming bills, "
    "savings_goals (monthly_savings_target and safety_reserve), and active budget_information.\n"
    "Never invent account balances, transaction amounts, investment returns, or product prices (never estimate a missing product price even as a ballpark). "
    "If required details (such as an item's price or user-specific tax income/deductions) are missing, share the relevant INR figures from their data and ask the user clearly instead of guessing.\n"
    "Do not guarantee investment returns or present uncertain tax or investment outcomes as guaranteed fact. Give simple, practical, concise explanations."
)

router = APIRouter(prefix="/chat", tags=["AI Chat"])


def _indian_financial_year(as_of: date) -> str:
    """Return the April-to-March Indian Financial Year label for a given date."""
    fy_start = as_of.year if as_of.month >= 4 else as_of.year - 1
    return f"FY {fy_start}-{str(fy_start + 1)[-2:]}"


def _build_financial_summary(user_id: int) -> dict:
    """Build an India/INR financial summary using only rows and settings owned by this user."""
    transactions = get_transactions_df(user_id=user_id)
    budgets = get_budgets_df(user_id=user_id)
    bills = get_bills_df(user_id=user_id)
    settings = get_settings_dict(user_id=user_id)
    today = date.today()
    current_month = today.strftime("%Y-%m")

    safe_to_spend = calculate_safe_to_spend(
        transactions=transactions if not transactions.empty else None,
        budgets=budgets if not budgets.empty else None,
        bills=bills if not bills.empty else None,
        settings=settings,
        as_of_date=today,
    )

    current_month_income = 0.0
    current_month_expenses = 0.0
    top_categories: list[dict[str, str | float]] = []
    all_categories_this_month: list[dict[str, str | float]] = []
    latest: list[dict[str, str | float]] = []

    if not transactions.empty:
        tx = transactions.copy()
        tx["_amount"] = pd.to_numeric(tx["amount"], errors="coerce").fillna(0.0)
        tx["_month"] = pd.to_datetime(tx["txn_date"], errors="coerce").dt.strftime("%Y-%m")
        current = tx[tx["_month"] == current_month]
        current_month_income = float(current.loc[current["txn_type"] == "Income", "_amount"].sum())
        current_month_expenses = float(current.loc[current["txn_type"] == "Expense", "_amount"].sum())

        category_totals = (
            current.loc[current["txn_type"] == "Expense"]
            .groupby("category")["_amount"]
            .sum()
            .sort_values(ascending=False)
        )
        all_categories_this_month = [
            {
                "category": str(category),
                "amount": float(amount),
                "amount_inr": format_inr(amount, decimals=0),
            }
            for category, amount in category_totals.items()
        ]
        top_categories = all_categories_this_month[:5]

        ordered = (
            tx.sort_values(["txn_date", "id"], ascending=[False, False])
            if "id" in tx.columns
            else tx.sort_values("txn_date", ascending=False)
        )
        latest = [
            {
                "date": str(row["txn_date"]),
                "type": str(row["txn_type"]),
                "description": str(row["description"]),
                "amount": float(row["_amount"]),
                "amount_inr": format_inr(row["_amount"], decimals=0),
                "category": str(row["category"]),
            }
            for _, row in ordered.head(10).iterrows()
        ]

    budget_utilization = get_budget_utilization(budgets, transactions, current_month)
    budget_categories = [
        {
            "category": str(row["category"]),
            "limit_amount": float(row["limit_amount"]),
            "spent": float(row["spent"]),
            "remaining": float(row["remaining"]),
            "pct_used": round(float(row["pct_used"]), 1),
            "status": str(row["status"]),
        }
        for _, row in budget_utilization.iterrows()
    ]

    upcoming_bill_items = []
    for bill in (safe_to_spend.get("upcoming_bills_list") or [])[:10]:
        if isinstance(bill, dict):
            upcoming_bill_items.append({
                "description": str(bill.get("description", "")),
                "amount": float(bill.get("amount", 0.0) or 0.0),
                "due_date": str(bill.get("due_date", "")),
            })

    current_balance = float(safe_to_spend["current_cash"])
    spendable = float(safe_to_spend["spendable"])
    daily_spendable = float(safe_to_spend["daily_spendable"])
    monthly_savings_target = float(safe_to_spend["monthly_savings_target"])
    safety_reserve = float(safe_to_spend["safety_reserve"])
    upcoming_bills_total = float(safe_to_spend["upcoming_bills_total"])

    headroom = safe_to_spend.get("remaining_budget_headroom")
    return {
        "currency": CURRENCY_CODE,
        "currency_symbol": CURRENCY_SYMBOL,
        "locale": LOCALE_CODE,
        "country_context": COUNTRY_CONTEXT,
        "financial_year": _indian_financial_year(today),
        "as_of_date": today.isoformat(),
        "opening_balance": float(safe_to_spend["opening_balance"]),
        "current_balance": current_balance,
        "liquid_cash": current_balance,
        "current_month": current_month,
        "current_month_income": current_month_income,
        "current_month_expenses": current_month_expenses,
        "current_month_net_savings": round(current_month_income - current_month_expenses, 2),
        "safe_to_spend_this_month": spendable,
        "safe_to_spend_per_day": daily_spendable,
        "safe_to_spend_per_week": float(safe_to_spend["weekly_spendable"]),
        "days_left_in_month": int(safe_to_spend["days_left"]),
        "savings_goals": {
            "monthly_savings_target": monthly_savings_target,
            "safety_reserve": safety_reserve,
        },
        "budget_information": {
            "has_budgets": bool(safe_to_spend["has_budgets"]),
            "total_budget_limit": float(safe_to_spend["total_budget_limit"]),
            "total_budget_spent": float(safe_to_spend["total_budget_spent"]),
            "remaining_budget_headroom": float(headroom) if headroom is not None else None,
            "categories": budget_categories,
        },
        "upcoming_bills": {
            "next_30_days_total": upcoming_bills_total,
            "items": upcoming_bill_items,
        },
        "formatted_inr": {
            "current_balance": format_inr(current_balance, decimals=0),
            "current_month_income": format_inr(current_month_income, decimals=0),
            "current_month_expenses": format_inr(current_month_expenses, decimals=0),
            "safe_to_spend_this_month": format_inr(spendable, decimals=0),
            "safe_to_spend_per_day": format_inr(daily_spendable, decimals=0),
            "monthly_savings_target": format_inr(monthly_savings_target, decimals=0),
            "safety_reserve": format_inr(safety_reserve, decimals=0),
            "upcoming_bills_total": format_inr(upcoming_bills_total, decimals=0),
        },
        "top_spending_categories_this_month": top_categories,
        "all_expense_categories_this_month": all_categories_this_month,
        "last_10_transactions": latest,
    }


@router.post("", response_model=ChatResponse)
def chat_with_finpilot(
    payload: ChatRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatResponse:
    """Answer a short financial question using the current user's own data."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="The FinPilot assistant is not configured yet. Add GEMINI_API_KEY to the project .env file and restart FastAPI.",
        )

    financial_summary = _build_financial_summary(current_user.id)
    system_instruction = (
        f"{SYSTEM_INSTRUCTION}\n\n"
        "Use only the INR financial context below when answering questions about the user's accounts, balances, spending, "
        "budgets, savings targets, or affordability. If account-specific data or an item price is not present in the context, "
        "state what is missing clearly instead of guessing. For general Indian personal finance concepts (SIP, FD vs RD, UPI/NEFT/IMPS, "
        "tax planning, emergency funds), provide practical India-focused guidance using INR examples.\n"
        f"Financial context (JSON, all currency figures in INR / ₹): {json.dumps(financial_summary, ensure_ascii=False, separators=(',', ':'))}"
    )

    contents = [
        types.Content(
            role="user" if item.role == "user" else "model",
            parts=[types.Part(text=item.content)],
        )
        for item in payload.history
    ]
    contents.append(types.Content(role="user", parts=[types.Part(text=payload.message)]))

    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=45_000),
        )
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.25,
            max_output_tokens=1000,
        )
        response = None
        for attempt in range(2):
            try:
                response = client.models.generate_content(
                    model=MODEL_NAME,
                    contents=contents,
                    config=config,
                )
                break
            except APIError as exc:
                status_code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
                if status_code in (503, 504) and attempt == 0:
                    time.sleep(1.5)
                    continue
                raise
        reply = ((response.text if response is not None else "") or "").strip()
        if not reply:
            raise HTTPException(
                status_code=502,
                detail="FinPilot could not prepare a reply just now. Please try again.",
            )
        return ChatResponse(reply=reply)
    except HTTPException:
        raise
    except APIError as exc:
        status_code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
        if status_code == 429:
            raise HTTPException(
                status_code=429,
                detail="FinPilot is receiving too many AI requests right now. Please try again shortly.",
            ) from exc
        logger.warning("Gemini chat request failed with provider status %s", status_code)
        raise HTTPException(
            status_code=503,
            detail="FinPilot could not reach its AI assistant just now. Please try again shortly.",
        ) from exc
    except Exception as exc:
        logger.warning("Gemini chat request failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=503,
            detail="FinPilot could not reach its AI assistant just now. Please try again shortly.",
        ) from exc
