from fastapi import APIRouter, Depends, HTTPException

from app.models.user import User
from app.routes.auth import get_current_user
from app.schemas.ai import AIRequest, AIProposal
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
