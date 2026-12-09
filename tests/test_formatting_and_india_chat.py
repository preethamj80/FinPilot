"""Tests for Indian Rupee (INR / en-IN) formatting and India-focused chat context."""

from __future__ import annotations

from datetime import date, timedelta
import pandas as pd

import backend.routers.chat as chat_router
from src.formatting import format_inr, format_inr_auto
from src.services.coach import generate_coach_insights
from src.services.safespending import calculate_safe_to_spend


def test_format_inr_indian_grouping_and_edge_cases():
    assert format_inr(1500) == "₹1,500"
    assert format_inr(25000) == "₹25,000"
    assert format_inr(125000) == "₹1,25,000"
    assert format_inr(1250000) == "₹12,50,000"
    assert format_inr(10000000) == "₹1,00,00,000"

    assert format_inr(125000, decimals=2) == "₹1,25,000.00"
    assert format_inr(999.999, decimals=2) == "₹1,000.00"
    assert format_inr(-250000) == "-₹2,50,000"
    assert format_inr(-0.001, decimals=2) == "₹0.00"
    assert format_inr(58962, show_plus=True) == "+₹58,962"
    assert format_inr(None, decimals=2) == "₹0.00"
    assert format_inr(float("nan")) == "₹0"
    assert format_inr(float("inf"), decimals=2) == "₹0.00"
    assert format_inr_auto(150000) == "₹1,50,000"
    assert format_inr_auto(58962.5) == "₹58,962.50"


def test_safespending_and_coach_use_indian_grouping():
    today = date.today()
    tx = pd.DataFrame([
        {
            "id": 1,
            "txn_date": today.isoformat(),
            "txn_type": "Income",
            "description": "Salary Credit",
            "amount": 125000.0,
            "category": "Salary",
            "notes": "",
        },
        {
            "id": 2,
            "txn_date": today.isoformat(),
            "txn_type": "Expense",
            "description": "Swiggy Order",
            "amount": 1500.0,
            "category": "Food & Dining",
            "notes": "",
        },
    ])
    bills = pd.DataFrame([
        {
            "id": 1,
            "description": "Society Maintenance",
            "amount": 5000.0,
            "due_date": (today + timedelta(days=3)).isoformat(),
            "paid": 0,
            "frequency": "Monthly",
        }
    ])
    res = calculate_safe_to_spend(
        transactions=tx,
        budgets=None,
        bills=bills,
        settings={"opening_balance": 125000.0, "safety_reserve": 25000.0, "monthly_savings_target": 20000.0},
        as_of_date=today,
    )
    assumptions_text = " ".join(res["assumptions"])
    assert "₹1,25,000.00" in assumptions_text
    assert "₹25,000.00" in assumptions_text
    assert "₹125,000.00" not in assumptions_text

    insights = generate_coach_insights(
        tx,
        pd.DataFrame(),
        bills,
        {"monthly_savings_target": 20000.0},
    )
    coach_text = " ".join(
        f"{item.get('observation', '')} {item.get('suggested_action', '')}"
        for item in insights
    )
    assert "checking balance" not in coach_text.lower()
    assert "bank account balance" in coach_text.lower()


def test_chat_system_instruction_and_financial_summary_india_context(monkeypatch):
    today = date.today()
    current_month = today.strftime("%Y-%m")
    categories = [
        ("Rent & Housing", 25000.0),
        ("Shopping", 8000.0),
        ("Travel", 7500.0),
        ("Utilities", 4500.0),
        ("Transportation", 3000.0),
        ("Food & Dining", 1850.0),
    ]
    tx_rows = [
        {
            "id": 1,
            "txn_date": today.isoformat(),
            "txn_type": "Income",
            "description": "Monthly Salary",
            "amount": 125000.0,
            "category": "Salary",
            "notes": "",
        }
    ]
    for idx, (cat, amt) in enumerate(categories, start=2):
        tx_rows.append({
            "id": idx,
            "txn_date": today.isoformat(),
            "txn_type": "Expense",
            "description": f"{cat} Expense",
            "amount": amt,
            "category": cat,
            "notes": "",
        })

    budgets_df = pd.DataFrame([
        {"id": 1, "month": current_month, "category": "Food & Dining", "limit_amount": 5000.0}
    ])
    bills_df = pd.DataFrame([
        {
            "id": 1,
            "description": "Broadband Bill",
            "amount": 1200.0,
            "due_date": (today + timedelta(days=5)).isoformat(),
            "paid": 0,
            "frequency": "Monthly",
        }
    ])

    monkeypatch.setattr(chat_router, "get_transactions_df", lambda user_id=0: pd.DataFrame(tx_rows))
    monkeypatch.setattr(chat_router, "get_budgets_df", lambda user_id=0: budgets_df)
    monkeypatch.setattr(chat_router, "get_bills_df", lambda user_id=0: bills_df)
    monkeypatch.setattr(
        chat_router,
        "get_settings_dict",
        lambda user_id=0: {
            "opening_balance": 10000.0,
            "safety_reserve": 20000.0,
            "monthly_savings_target": 25000.0,
        },
    )

    summary = chat_router._build_financial_summary(user_id=7)

    assert summary["currency"] == "INR"
    assert summary["currency_symbol"] == "₹"
    assert summary["locale"] == "en-IN"
    assert summary["country_context"] == "India"
    assert summary["financial_year"].startswith("FY ")
    assert summary["current_month_income"] == 125000.0
    assert summary["formatted_inr"]["current_month_income"] == "₹1,25,000"
    assert summary["savings_goals"] == {
        "monthly_savings_target": 25000.0,
        "safety_reserve": 20000.0,
    }
    assert summary["budget_information"]["has_budgets"] is True
    assert summary["budget_information"]["categories"][0]["category"] == "Food & Dining"
    assert summary["upcoming_bills"]["next_30_days_total"] == 1200.0
    all_cat_names = {item["category"]: item["amount"] for item in summary["all_expense_categories_this_month"]}
    assert all_cat_names["Food & Dining"] == 1850.0

    for keyword in ["INR", "₹", "India", "UPI", "NEFT", "IMPS", "SIP", "PPF", "NPS", "GST", "TDS"]:
        assert keyword in chat_router.SYSTEM_INSTRUCTION
