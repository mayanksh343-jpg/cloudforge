from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routes.auth import get_current_user
from app.schemas.ai import AIRequest, AIProposal
from app.schemas.catalog import CatalogProposal
from app.services.ai_service import propose_catalog
from app.schemas.budget import BudgetRequest, BudgetResult
from app.services.budget_service import plan_with_budget
from app.services.pricing_service import PricingUnavailable
from app.services.ai_service import propose_infrastructure, PlannerUnavailable, InvalidProposal

router = APIRouter(prefix="/api/ai", tags=["AI Planner"])


@router.post("/generate", response_model=AIProposal)
def generate_proposal(data: AIRequest, current_user: User = Depends(get_current_user)):
    """Draft a configuration only; no Terraform or AWS calls are made."""
    try:
        return propose_infrastructure(data.prompt)
    except PlannerUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except InvalidProposal as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/budget-plan", response_model=BudgetResult)
def generate_budget_plan(data: BudgetRequest, current_user: User = Depends(get_current_user)):
    """Read-only requirements analysis and price comparison; no AWS provisioning."""
    try:
        return plan_with_budget(data)
    except (PlannerUnavailable, PricingUnavailable) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except InvalidProposal as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/service-plan", response_model=CatalogProposal)
def generate_service_plan(data: AIRequest, current_user: User = Depends(get_current_user)):
    """AI drafts a catalog configuration; prices are not estimated here."""
    try:
        return propose_catalog(data.prompt)
    except PlannerUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except InvalidProposal as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
