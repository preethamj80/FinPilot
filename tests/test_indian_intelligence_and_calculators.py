"""Comprehensive tests for Indian Financial Calculators, Domain Knowledge, Live Retrieval, and Chat Tool Calling."""

from __future__ import annotations

from types import SimpleNamespace
import math
import pytest
from fastapi.testclient import TestClient

import backend.main as backend_main
from backend.auth.dependencies import AuthenticatedUser, get_current_user
import backend.routers.chat as chat_router
from src.services import indian_calculators as calc
from src.services.assistant_tools import dispatch_assistant_tool
from src.services.indian_knowledge import retrieve_indian_domain_context
import src.services.live_finance_info as live_info


# ---------------------------------------------------------------------------
# 1. Deterministic Calculator Math & Edge Case Tests
# ---------------------------------------------------------------------------


def test_sip_lumpsum_and_step_up_sip_math():
    sip = calc.calculate_sip(monthly_investment=3000, annual_rate_pct=12, years=10)
    assert sip["currency"] == "INR"
    assert sip["total_invested"] == 360000.0
    assert sip["formatted_inr"]["total_invested"] == "₹3,60,000"
    # Beginning-of-month SIP at 12% p.a. (1% monthly) for 120 months ≈ ₹6,97,017
    assert math.isclose(sip["future_value"], 697017.23, rel_tol=1e-4)

    sip_zero = calc.calculate_sip(monthly_investment=5000, annual_rate_pct=0, years=2)
    assert sip_zero["future_value"] == 120000.0
    assert sip_zero["estimated_returns"] == 0.0

    lump = calc.calculate_lumpsum(principal=100000, annual_rate_pct=10, years=5)
    assert math.isclose(lump["future_value"], 161051.0, rel_tol=1e-4)
    assert lump["formatted_inr"]["principal"] == "₹1,00,000"

    step_sip = calc.calculate_step_up_sip(initial_monthly=5000, annual_step_up_pct=10, annual_rate_pct=12, years=5)
    assert step_sip["total_invested"] > 5000 * 60
    assert step_sip["future_value"] > step_sip["total_invested"]
    assert step_sip["final_monthly_installment"] > 5000


def test_compound_interest_cagr_xirr_swp_stp_inflation_and_goal():
    ci = calc.calculate_compound_interest(principal=100000, annual_rate_pct=8, years=3, compounding_per_year=4)
    assert math.isclose(ci["maturity_amount"], 126824.18, rel_tol=1e-4)

    cagr = calc.calculate_cagr(beginning_value=100000, ending_value=200000, years=6)
    assert math.isclose(cagr["cagr_pct"], 12.25, abs_tol=0.05)

    xirr = calc.calculate_xirr([
        {"date": "2024-01-01", "amount": -100000},
        {"date": "2024-07-01", "amount": -50000},
        {"date": "2025-01-01", "amount": 168000},
    ])
    assert 10.0 < xirr["xirr_pct"] < 20.0
    assert xirr["total_invested"] == 150000.0

    swp = calc.calculate_swp(initial_corpus=1000000, monthly_withdrawal=50000, annual_rate_pct=6, years=5)
    assert swp["depleted_early"] is True
    assert swp["depleted_month"] is not None and swp["depleted_month"] < 30

    stp = calc.calculate_stp(source_corpus=600000, monthly_transfer=25000, source_annual_rate_pct=6, target_annual_rate_pct=12, years=2)
    assert stp["total_transferred"] > 0
    assert stp["total_combined_value"] > 600000

    inf = calc.calculate_inflation_adjusted(amount=1000000, annual_inflation_pct=6, years=10, mode="future_cost")
    assert math.isclose(inf["adjusted_amount"], 1790847.7, rel_tol=1e-4)

    goal = calc.calculate_investment_goal(target_amount=2500000, annual_rate_pct=12, years=10, existing_corpus=200000)
    assert goal["required_monthly_sip"] > 0
    assert goal["formatted_inr"]["target_amount"] == "₹25,00,000"


def test_emi_schedule_prepayment_fd_rd_and_credit_card():
    emi = calc.calculate_emi(principal=3000000, annual_rate_pct=8.5, tenure_months=240)
    assert emi["formatted_inr"]["principal"] == "₹30,00,000"
    assert math.isclose(emi["monthly_emi"], 26034.7, abs_tol=2.0)

    emi_zero = calc.calculate_emi(principal=120000, annual_rate_pct=0, tenure_months=12)
    assert emi_zero["monthly_emi"] == 10000.0
    assert emi_zero["total_interest"] == 0.0

    sched = calc.generate_loan_schedule(principal=1000000, annual_rate_pct=9, tenure_months=36)
    assert len(sched["yearly_schedule"]) == 3
    assert sched["yearly_schedule"][-1]["closing_balance"] == 0.0

    prepay = calc.calculate_loan_prepayment(
        principal=3000000,
        annual_rate_pct=8.5,
        tenure_months=240,
        extra_monthly=5000,
        lump_sum=200000,
        lump_sum_month=12,
    )
    assert prepay["months_saved"] > 40
    assert prepay["interest_saved"] > 500000

    fd = calc.calculate_fd_maturity(principal=200000, annual_rate_pct=7.2, tenure_months=36)
    assert fd["maturity_amount"] > 245000
    assert fd["effective_annual_yield_pct"] > 7.2

    rd = calc.calculate_rd_maturity(monthly_deposit=5000, annual_rate_pct=7.0, tenure_months=24)
    assert rd["total_deposited"] == 120000.0
    assert rd["maturity_amount"] > 128000.0

    cc = calc.calculate_credit_card_interest(balance=50000, annual_apr_pct=42, minimum_due_pct=5, min_due_floor=200)
    assert cc["total_interest"] > 10000
    assert cc["months_to_clear"] is not None and cc["months_to_clear"] > 24

    cc_trap = calc.calculate_credit_card_interest(balance=100000, annual_apr_pct=48, minimum_due_pct=2, min_due_floor=200)
    assert cc_trap["payoff_capped_or_trap"] is True


def test_personal_finance_budget_savings_emergency_retirement_and_salary_tax():
    budget = calc.analyze_monthly_budget(
        monthly_income=125000,
        category_expenses={"Rent & Housing": 28000, "Groceries": 8000, "Food & Dining": 6000, "Shopping": 7000},
    )
    assert budget["needs_total"] == 36000.0
    assert budget["wants_total"] == 13000.0
    assert budget["net_savings_capacity"] == 76000.0

    sr = calc.calculate_savings_rate(monthly_income=100000, monthly_expenses=65000)
    assert sr["savings_rate_pct"] == 35.0
    assert sr["status"] == "Surplus"

    ef = calc.calculate_emergency_fund(monthly_essential_expenses=45000, months_target=6, current_reserve=90000, monthly_contribution=15000)
    assert ef["target_corpus"] == 270000.0
    assert ef["shortfall"] == 180000.0
    assert ef["months_to_fill"] == 12

    ret = calc.calculate_retirement_corpus(
        current_age=30,
        retirement_age=60,
        life_expectancy=85,
        current_monthly_expenses=60000,
        annual_inflation_pct=6,
        post_retire_return_pct=7,
        pre_retire_return_pct=12,
        existing_corpus=500000,
    )
    assert ret["years_to_retirement"] == 30
    assert ret["required_retirement_corpus"] > 50000000
    assert ret["required_monthly_sip"] > 0

    sal = calc.estimate_indian_take_home_salary(
        annual_ctc=1200000,
        tax_slabs=[
            {"up_to": 400000, "rate_pct": 0},
            {"up_to": 800000, "rate_pct": 5},
            {"up_to": 1200000, "rate_pct": 10},
            {"up_to": None, "rate_pct": 15},
        ],
        standard_deduction=75000,
        employee_epf_annual=21600,
        employer_epf_annual=21600,
        regime_label="illustrative_custom",
        financial_year="FY 2026-27",
    )
    assert sal["annual_take_home"] > 0
    assert sal["monthly_take_home"] == round(sal["annual_take_home"] / 12.0, 2)
    assert sal["formatted_inr"]["annual_ctc"] == "₹12,00,000"


def test_calculator_invalid_inputs_raise_value_error():
    with pytest.raises(ValueError):
        calc.calculate_sip(-1000, 12, 5)
    with pytest.raises(ValueError):
        calc.calculate_emi(500000, 9, 0)
    with pytest.raises(ValueError):
        calc.calculate_xirr([{"date": "2025-01-01", "amount": -1000}, {"date": "2026-01-01", "amount": -500}])
    with pytest.raises(ValueError):
        calc.estimate_indian_take_home_salary(1000000, tax_slabs=[])


# ---------------------------------------------------------------------------
# 2. Modular Knowledge & Domain Detection Tests (All 9 Domains A-I)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("query", "expected_domain"),
    [
        ("How should I divide my monthly salary and build an emergency fund?", "personal_finance"),
        ("Is investing ₹5,000 every month in mutual funds better than ETFs?", "investments"),
        ("Should I choose the old or new tax regime and how do capital gains work?", "taxation"),
        ("What is the difference between UPI, NEFT and IMPS for bank transfers?", "banking_payments"),
        ("How does CIBIL score affect my home loan EMI and prepayment?", "loans_credit"),
        ("What exclusions and waiting periods should I check in health insurance?", "insurance"),
        ("Explain EPF, PPF, NPS, APY, SCSS and Sukanya Samriddhi Yojana.", "retirement_schemes"),
        ("How do NIFTY 50 on NSE, SENSEX on BSE, IPO ASBA and NAV work?", "markets"),
        ("Someone sent me a fake UPI collect request QR code scam, what do I do?", "financial_security"),
    ],
)
def test_indian_domain_retriever_covers_all_domains(query: str, expected_domain: str):
    ctx = retrieve_indian_domain_context(query)
    assert expected_domain in ctx["matched_domains"]
    assert ctx["explicit_foreign_country_requested"] is False


def test_foreign_country_residency_and_followup_detection():
    foreign_ctx = retrieve_indian_domain_context("How do Roth IRA and 401(k) taxes work in the USA?")
    assert foreign_ctx["explicit_foreign_country_requested"] is True

    nri_ctx = retrieve_indian_domain_context("Can an NRI invest in PPF or mutual funds through NRE/NRO?")
    assert nri_ctx["residency_citizenship_nuance_needed"] is True
    assert "investments" in nri_ctx["matched_domains"] or "retirement_schemes" in nri_ctx["matched_domains"]

    followup_ctx = retrieve_indian_domain_context(
        "What if I extend the tenure to 15 years instead?",
        history=[{"role": "user", "content": "Calculate EMI on my ₹30 lakh home loan"}],
    )
    assert "loans_credit" in followup_ctx["matched_domains"]


# ---------------------------------------------------------------------------
# 3. Live Official Information Retrieval & Disclosure Tests
# ---------------------------------------------------------------------------


def test_live_retrieval_discloses_unverified_when_no_api_key():
    res = live_info.retrieve_official_indian_finance_info(
        "What are the current income tax slabs in India?",
        api_key="",
    )
    assert res["verified"] is False
    assert "could not verify" in res["disclosure"].lower() or "unavailable" in res["disclosure"].lower()
    assert len(res["official_reference_portals"]) >= 1
    assert any("incometax.gov.in" in item["url"] for item in res["official_reference_portals"])


def test_live_retrieval_ranks_official_sources_when_grounded(monkeypatch):
    fake_chunks = [
        SimpleNamespace(web=SimpleNamespace(uri="https://example.com/blog-tax", title="Finance Blog")),
        SimpleNamespace(web=SimpleNamespace(uri="https://www.incometax.gov.in/iec/foportal/", title="Income Tax India")),
    ]
    fake_resp = SimpleNamespace(
        text="Per Income Tax Department for FY 2026-27...",
        candidates=[SimpleNamespace(grounding_metadata=SimpleNamespace(grounding_chunks=fake_chunks))],
    )

    class FakeSearchModels:
        def generate_content(self, **kwargs):
            return fake_resp

    class FakeSearchClient:
        def __init__(self, **kwargs):
            self.models = FakeSearchModels()

    monkeypatch.setattr(live_info.genai, "Client", FakeSearchClient)
    res = live_info.retrieve_official_indian_finance_info(
        "latest income tax slabs FY 2026-27",
        api_key="dummy-key",
    )
    assert res["verified"] is True
    assert res["sources"][0]["official"] is True
    assert "incometax.gov.in" in res["sources"][0]["url"]


# ---------------------------------------------------------------------------
# 4. FastAPI Calculator Routes & Gemini Function-Calling Integration Tests
# ---------------------------------------------------------------------------


def test_calculator_api_endpoints_require_auth_and_return_inr():
    with TestClient(backend_main.app, base_url="http://localhost:5173") as client:
        unauth = client.post("/api/calculators/sip", json={"monthly_investment": 5000, "annual_rate_pct": 12, "years": 10})
        assert unauth.status_code in (401, 403)

    user = AuthenticatedUser(id=99, full_name="Test Investor", email="investor@example.in", csrf_token="calc-csrf")
    backend_main.app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(
            backend_main.app,
            base_url="http://localhost:5173",
            headers={"Origin": "http://localhost:5173", "X-CSRF-Token": user.csrf_token},
        ) as client:
            r_sip = client.post("/api/calculators/sip", json={"monthly_investment": 5000, "annual_rate_pct": 12, "years": 10})
            assert r_sip.status_code == 200
            assert r_sip.json()["formatted_inr"]["total_invested"] == "₹6,00,000"

            r_emi = client.post("/api/calculators/emi", json={"principal": 3000000, "annual_rate_pct": 8.5, "tenure_months": 240})
            assert r_emi.status_code == 200
            assert r_emi.json()["formatted_inr"]["principal"] == "₹30,00,000"

            r_fd = client.post("/api/calculators/fd", json={"principal": 150000, "annual_rate_pct": 7.0, "tenure_months": 12})
            assert r_fd.status_code == 200
            assert r_fd.json()["maturity_amount"] > 150000

            r_bad = client.post("/api/calculators/cagr", json={"beginning_value": 100, "ending_value": 200, "years": 0})
            assert r_bad.status_code == 422
    finally:
        backend_main.app.dependency_overrides.pop(get_current_user, None)


def test_assistant_tool_dispatcher_handles_missing_args_safely():
    bad = dispatch_assistant_tool("calculate_sip", {"monthly_investment": -500, "annual_rate_pct": 12, "years": 5})
    assert "error" in bad and "guidance" in bad

    good = dispatch_assistant_tool("calculate_rd_maturity", {"monthly_deposit": 2000, "annual_rate_pct": 6.5, "tenure_months": 12})
    assert good["formatted_inr"]["total_deposited"] == "₹24,000"


def test_chat_executes_gemini_function_calling_loop(monkeypatch):
    import pandas as pd

    monkeypatch.setenv("GEMINI_API_KEY", "test-key-only")
    monkeypatch.setattr(chat_router, "get_transactions_df", lambda user_id=0: pd.DataFrame())
    monkeypatch.setattr(chat_router, "get_budgets_df", lambda user_id=0: pd.DataFrame())
    monkeypatch.setattr(chat_router, "get_bills_df", lambda user_id=0: pd.DataFrame())
    monkeypatch.setattr(chat_router, "get_settings_dict", lambda user_id=0: {"opening_balance": 50000, "safety_reserve": 10000})

    calls = []

    class FakeModels:
        def generate_content(self, *, model, contents, config):
            calls.append({"model": model, "contents": contents, "tools": config.tools})
            if len(calls) == 1:
                return SimpleNamespace(
                    function_calls=[
                        SimpleNamespace(
                            name="calculate_emi",
                            args={"principal": 3000000, "annual_rate_pct": 8.5, "tenure_months": 240},
                        )
                    ],
                    candidates=[],
                    text="",
                )
            # Second round receives the Python function_response part in conversation history
            tool_resp_part = contents[-1].parts[0].function_response
            assert tool_resp_part.name == "calculate_emi"
            assert tool_resp_part.response["formatted_inr"]["principal"] == "₹30,00,000"
            return SimpleNamespace(
                function_calls=[],
                text="For a ₹30,00,000 home loan at 8.5% for 20 years, your EMI is ₹26,035.",
            )

    class FakeClient:
        def __init__(self, **kwargs):
            self.models = FakeModels()

    monkeypatch.setattr(chat_router.genai, "Client", FakeClient)
    user = AuthenticatedUser(id=77, full_name="Aarav", email="aarav@example.in", csrf_token="fc-csrf")
    backend_main.app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(
            backend_main.app,
            base_url="http://localhost:5173",
            headers={"Origin": "http://localhost:5173", "X-CSRF-Token": user.csrf_token},
        ) as client:
            res = client.post("/api/chat", json={"message": "How much EMI will I pay for a ₹30 lakh home loan at 8.5% for 20 years?", "history": []})
    finally:
        backend_main.app.dependency_overrides.pop(get_current_user, None)

    assert res.status_code == 200
    assert len(calls) == 2
    assert "₹30,00,000" in res.json()["reply"]
