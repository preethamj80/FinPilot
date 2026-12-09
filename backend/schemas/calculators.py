"""Pydantic V2 request schemas for FinPilot Indian Financial Calculator APIs."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class SipRequest(BaseModel):
    monthly_investment: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=100)
    years: float = Field(..., gt=0, le=100)


class LumpsumRequest(BaseModel):
    principal: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=100)
    years: float = Field(..., gt=0, le=100)


class StepUpSipRequest(BaseModel):
    initial_monthly: float = Field(..., gt=0)
    annual_step_up_pct: float = Field(..., ge=0, le=100)
    annual_rate_pct: float = Field(..., ge=0, le=100)
    years: float = Field(..., gt=0, le=100)


class CompoundInterestRequest(BaseModel):
    principal: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=100)
    years: float = Field(..., gt=0, le=100)
    compounding_per_year: int = Field(default=4)


class CagrRequest(BaseModel):
    beginning_value: float = Field(..., gt=0)
    ending_value: float = Field(..., ge=0)
    years: float = Field(..., gt=0, le=100)


class CashflowItem(BaseModel):
    date: str
    amount: float


class XirrRequest(BaseModel):
    cashflows: list[CashflowItem] = Field(..., min_length=2)


class SwpRequest(BaseModel):
    initial_corpus: float = Field(..., gt=0)
    monthly_withdrawal: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=60)
    years: float = Field(..., gt=0, le=100)


class StpRequest(BaseModel):
    source_corpus: float = Field(..., gt=0)
    monthly_transfer: float = Field(..., gt=0)
    source_annual_rate_pct: float = Field(..., ge=0, le=60)
    target_annual_rate_pct: float = Field(..., ge=0, le=60)
    years: float = Field(..., gt=0, le=100)


class InflationRequest(BaseModel):
    amount: float = Field(..., gt=0)
    annual_inflation_pct: float = Field(..., ge=0, le=50)
    years: float = Field(..., gt=0, le=100)
    mode: Literal["future_cost", "purchasing_power"] = "future_cost"


class GoalRequest(BaseModel):
    target_amount: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=60)
    years: float = Field(..., gt=0, le=100)
    existing_corpus: float = Field(default=0.0, ge=0)


class EmiRequest(BaseModel):
    principal: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=60)
    tenure_months: int = Field(..., gt=0, le=600)


class PrepaymentRequest(EmiRequest):
    extra_monthly: float = Field(default=0.0, ge=0)
    lump_sum: float = Field(default=0.0, ge=0)
    lump_sum_month: int = Field(default=1, ge=1)


class CreditCardRequest(BaseModel):
    balance: float = Field(..., gt=0)
    annual_apr_pct: float = Field(..., ge=0, le=120)
    minimum_due_pct: float = Field(default=5.0, ge=0, le=100)
    min_due_floor: float = Field(default=200.0, ge=0)
    fixed_monthly_payment: float | None = Field(default=None, gt=0)


class FdRequest(BaseModel):
    principal: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=30)
    tenure_months: int = Field(..., gt=0, le=600)
    compounding_per_year: int = Field(default=4)


class RdRequest(BaseModel):
    monthly_deposit: float = Field(..., gt=0)
    annual_rate_pct: float = Field(..., ge=0, le=30)
    tenure_months: int = Field(..., gt=0, le=600)


class BudgetAnalysisRequest(BaseModel):
    monthly_income: float = Field(..., gt=0)
    category_expenses: dict[str, float] = Field(default_factory=dict)


class SavingsRateRequest(BaseModel):
    monthly_income: float = Field(..., gt=0)
    monthly_expenses: float = Field(..., ge=0)


class EmergencyFundRequest(BaseModel):
    monthly_essential_expenses: float = Field(..., gt=0)
    months_target: int = Field(default=6, ge=1, le=36)
    current_reserve: float = Field(default=0.0, ge=0)
    monthly_contribution: float | None = Field(default=None, gt=0)


class RetirementRequest(BaseModel):
    current_age: int = Field(..., ge=18, le=90)
    retirement_age: int = Field(..., gt=18, le=95)
    life_expectancy: int = Field(..., gt=19, le=110)
    current_monthly_expenses: float = Field(..., gt=0)
    annual_inflation_pct: float = Field(..., ge=0, le=30)
    post_retire_return_pct: float = Field(..., ge=0, le=30)
    pre_retire_return_pct: float = Field(..., ge=0, le=40)
    existing_corpus: float = Field(default=0.0, ge=0)


class TaxSlab(BaseModel):
    up_to: float | None = None
    rate_pct: float = Field(..., ge=0, le=60)


class TakeHomeSalaryRequest(BaseModel):
    annual_ctc: float = Field(..., gt=0)
    tax_slabs: list[TaxSlab] = Field(..., min_length=1)
    standard_deduction: float = Field(default=0.0, ge=0)
    annual_deductions: float = Field(default=0.0, ge=0)
    employee_epf_annual: float = Field(default=0.0, ge=0)
    employer_epf_annual: float = Field(default=0.0, ge=0)
    professional_tax_annual: float = Field(default=2400.0, ge=0)
    cess_pct: float = Field(default=4.0, ge=0, le=20)
    regime_label: str = Field(default="custom", max_length=64)
    financial_year: str = Field(default="", max_length=32)
