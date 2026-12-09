"""Authenticated FastAPI calculator endpoints backed by deterministic Python services."""

from __future__ import annotations

from typing import Any, Callable
from fastapi import APIRouter, Depends, HTTPException

from backend.auth.dependencies import AuthenticatedUser, get_current_user
from backend.schemas.calculators import (
    BudgetAnalysisRequest,
    CagrRequest,
    CompoundInterestRequest,
    CreditCardRequest,
    EmergencyFundRequest,
    EmiRequest,
    FdRequest,
    GoalRequest,
    InflationRequest,
    LumpsumRequest,
    PrepaymentRequest,
    RdRequest,
    RetirementRequest,
    SavingsRateRequest,
    SipRequest,
    StepUpSipRequest,
    StpRequest,
    SwpRequest,
    TakeHomeSalaryRequest,
    XirrRequest,
)
from src.services import indian_calculators as calc

router = APIRouter(prefix="/calculators", tags=["Indian Financial Calculators"])


def _run_calc(fn: Callable[..., dict[str, Any]], **kwargs: Any) -> dict[str, Any]:
    try:
        return fn(**kwargs)
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/sip")
def sip_endpoint(payload: SipRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_sip, **payload.model_dump())


@router.post("/lumpsum")
def lumpsum_endpoint(payload: LumpsumRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_lumpsum, **payload.model_dump())


@router.post("/step-up-sip")
def step_up_sip_endpoint(payload: StepUpSipRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_step_up_sip, **payload.model_dump())


@router.post("/compound-interest")
def compound_interest_endpoint(payload: CompoundInterestRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_compound_interest, **payload.model_dump())


@router.post("/cagr")
def cagr_endpoint(payload: CagrRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_cagr, **payload.model_dump())


@router.post("/xirr")
def xirr_endpoint(payload: XirrRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(
        calc.calculate_xirr,
        cashflows=[item.model_dump() for item in payload.cashflows],
    )


@router.post("/swp")
def swp_endpoint(payload: SwpRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_swp, **payload.model_dump())


@router.post("/stp")
def stp_endpoint(payload: StpRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_stp, **payload.model_dump())


@router.post("/inflation")
def inflation_endpoint(payload: InflationRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_inflation_adjusted, **payload.model_dump())


@router.post("/goal")
def goal_endpoint(payload: GoalRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_investment_goal, **payload.model_dump())


@router.post("/emi")
def emi_endpoint(payload: EmiRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_emi, **payload.model_dump())


@router.post("/loan-schedule")
def loan_schedule_endpoint(payload: EmiRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.generate_loan_schedule, **payload.model_dump())


@router.post("/loan-prepayment")
def loan_prepayment_endpoint(payload: PrepaymentRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_loan_prepayment, **payload.model_dump())


@router.post("/credit-card")
def credit_card_endpoint(payload: CreditCardRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_credit_card_interest, **payload.model_dump())


@router.post("/fd")
def fd_endpoint(payload: FdRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_fd_maturity, **payload.model_dump())


@router.post("/rd")
def rd_endpoint(payload: RdRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_rd_maturity, **payload.model_dump())


@router.post("/budget-analysis")
def budget_analysis_endpoint(payload: BudgetAnalysisRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.analyze_monthly_budget, **payload.model_dump())


@router.post("/savings-rate")
def savings_rate_endpoint(payload: SavingsRateRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_savings_rate, **payload.model_dump())


@router.post("/emergency-fund")
def emergency_fund_endpoint(payload: EmergencyFundRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_emergency_fund, **payload.model_dump())


@router.post("/retirement")
def retirement_endpoint(payload: RetirementRequest, _: AuthenticatedUser = Depends(get_current_user)):
    return _run_calc(calc.calculate_retirement_corpus, **payload.model_dump())


@router.post("/take-home-salary")
def take_home_salary_endpoint(payload: TakeHomeSalaryRequest, _: AuthenticatedUser = Depends(get_current_user)):
    data = payload.model_dump()
    return _run_calc(calc.estimate_indian_take_home_salary, **data)
