from __future__ import annotations

from datetime import date
from types import SimpleNamespace

import pandas as pd
from fastapi.testclient import TestClient

from backend.auth.dependencies import AuthenticatedUser, get_current_user
from backend.main import app
from backend.routers import chat


def test_chat_uses_authenticated_user_summary_and_returns_gemini_reply(monkeypatch, tmp_path):
    """Exercise the authenticated endpoint without a real Gemini key or user data."""
    import src.config as config

    monkeypatch.setattr(config, "DB_PATH", tmp_path / "chat_test.db")
    monkeypatch.setenv("GEMINI_API_KEY", "test-only-placeholder")

    current_month = date.today().strftime("%Y-%m")
    used_user_ids: list[int] = []

    def transactions(user_id: int = 0):
        used_user_ids.append(user_id)
        return pd.DataFrame([
            {"id": 1, "txn_date": f"{current_month}-02", "txn_type": "Income", "description": "Monthly salary", "amount": 50000, "category": "Salary"},
            {"id": 2, "txn_date": f"{current_month}-03", "txn_type": "Expense", "description": "Food shop", "amount": 1200, "category": "Food"},
            {"id": 3, "txn_date": f"{current_month}-04", "txn_type": "Expense", "description": "Market", "amount": 800, "category": "Groceries"},
        ])

    monkeypatch.setattr(chat, "get_transactions_df", transactions)
    monkeypatch.setattr(chat, "get_budgets_df", lambda user_id=0: (used_user_ids.append(user_id) or pd.DataFrame()))
    monkeypatch.setattr(chat, "get_bills_df", lambda user_id=0: (used_user_ids.append(user_id) or pd.DataFrame()))
    monkeypatch.setattr(chat, "get_settings_dict", lambda user_id=0: (used_user_ids.append(user_id) or {"opening_balance": 10000, "safety_reserve": 1000}))

    captured: dict[str, object] = {}

    class FakeModels:
        def generate_content(self, **kwargs):
            captured.update(kwargs)
            return SimpleNamespace(text="Your recorded income is ₹50,000 this month.")

    class FakeGeminiClient:
        def __init__(self, *, api_key, http_options):
            captured["api_key"] = api_key
            self.models = FakeModels()

    monkeypatch.setattr(chat.genai, "Client", FakeGeminiClient)
    user = AuthenticatedUser(
        id=42,
        full_name="Synthetic Test User",
        email="synthetic@example.test",
        csrf_token="chat-test-csrf-token",
    )
    app.dependency_overrides[get_current_user] = lambda: user

    try:
        with TestClient(
            app,
            headers={
                "Origin": "http://localhost:5173",
                "X-CSRF-Token": user.csrf_token,
            },
        ) as client:
            response = client.post("/api/chat", json={
                "message": "How much did I earn this month?",
                "history": [{"role": "user", "content": "Use only my records."}],
            })
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200, response.text
    assert response.json() == {"reply": "Your recorded income is ₹50,000 this month."}
    assert used_user_ids == [42, 42, 42, 42]
    assert captured["api_key"] == "test-only-placeholder"
    config_text = captured["config"].system_instruction
    assert "India" in config_text and "Indian Rupees (INR, ₹)" in config_text
    assert '"currency":"INR"' in config_text
    assert '"locale":"en-IN"' in config_text
    assert '"current_month_income":50000.0' in config_text
    assert '"current_month_expenses":2000.0' in config_text
    assert len(captured["contents"]) == 2


def test_chat_rejects_blank_message(monkeypatch, tmp_path):
    import src.config as config

    monkeypatch.setattr(config, "DB_PATH", tmp_path / "chat_validation_test.db")
    user = AuthenticatedUser(
        id=42,
        full_name="Synthetic Test User",
        email="synthetic@example.test",
        csrf_token="chat-test-csrf-token",
    )
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(app, headers={
            "Origin": "http://localhost:5173",
            "X-CSRF-Token": user.csrf_token,
        }) as client:
            response = client.post("/api/chat", json={"message": "   "})
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 422
