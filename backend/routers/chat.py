"""Authenticated Gemini chat endpoint with a user-scoped financial context."""
from __future__ import annotations

import json
import logging
import os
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
from src.services.safespending import calculate_safe_to_spend


logger = logging.getLogger(__name__)
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env", override=False)

MODEL_NAME = "gemini-3.5-flash-lite"
SYSTEM_INSTRUCTION = (
    "You are FinPilot, a concise personal finance assistant. Answer only using the provided data. "
    "Do not invent numbers. Give short, practical advice. Do not claim to perform actions."
)

router = APIRouter(prefix="/chat", tags=["AI Chat"])


def _build_financial_summary(user_id: int) -> dict:
    """Build a compact summary using only rows and settings owned by this user."""
    transactions = get_transactions_df(user_id=user_id)
    budgets = get_budgets_df(user_id=user_id)
    bills = get_bills_df(user_id=user_id)
    settings = get_settings_dict(user_id=user_id)
    current_month = date.today().strftime("%Y-%m")

    safe_to_spend = calculate_safe_to_spend(
        transactions=transactions if not transactions.empty else None,
        budgets=budgets if not budgets.empty else None,
        bills=bills if not bills.empty else None,
        settings=settings,
    )

    current_month_income = 0.0
    current_month_expenses = 0.0
    top_categories: list[dict[str, str | float]] = []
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
            .head(5)
        )
        top_categories = [
            {"category": str(category), "amount": float(amount)}
            for category, amount in category_totals.items()
        ]

        ordered = tx.sort_values(["txn_date", "id"], ascending=[False, False]) if "id" in tx.columns else tx.sort_values("txn_date", ascending=False)
        latest = [
            {
                "date": str(row["txn_date"]),
                "type": str(row["txn_type"]),
                "description": str(row["description"]),
                "amount": float(row["_amount"]),
                "category": str(row["category"]),
            }
            for _, row in ordered.head(10).iterrows()
        ]

    return {
        "as_of_date": date.today().isoformat(),
        "liquid_cash": float(safe_to_spend["current_cash"]),
        "current_month": current_month,
        "current_month_income": current_month_income,
        "current_month_expenses": current_month_expenses,
        "safe_to_spend_this_month": float(safe_to_spend["spendable"]),
        "safe_to_spend_per_day": float(safe_to_spend["daily_spendable"]),
        "top_spending_categories_this_month": top_categories,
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
        "Use only the financial context below when answering account-specific questions. "
        "If it does not contain the requested information, say that the information is unavailable.\n"
        f"Financial context (JSON): {json.dumps(financial_summary, ensure_ascii=False, separators=(',', ':'))}"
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
            http_options=types.HttpOptions(timeout=30_000),
        )
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.25,
                max_output_tokens=450,
            ),
        )
        reply = (response.text or "").strip()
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
