"""Validated request and response contracts for budget-aware planning."""
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.schemas.ai import AIInfrastructureConfig, AIRequest

InstanceType = Literal["t3.micro", "t3.small", "t3.medium"]
Preference = Literal["cost", "balanced", "capacity"]
MEMORY_GIB = {"t3.micro": 1, "t3.small": 2, "t3.medium": 4}


class BudgetRequest(AIRequest):
    monthly_budget_usd: float = Field(ge=0.01, le=100000, allow_inf_nan=False)
    preference: Preference = "balanced"


class BudgetRequirements(BaseModel):
    """AI extracts constraints; it does not calculate money or choose final options."""
    model_config = ConfigDict(extra="forbid", strict=True)
    status: Literal["ready", "unsupported"]
    config: AIInfrastructureConfig | None
    allowed_instance_types: list[InstanceType] = Field(max_length=3)
    notes: list[str] = Field(max_length=8)

    @model_validator(mode="after")
    def validate_constraints(self):
        if self.status == "ready":
            if self.config is None or not self.allowed_instance_types:
                raise ValueError("Ready requirements must contain configuration and allowed instance types")
            if self.config.instance_type not in self.allowed_instance_types:
                raise ValueError("Preferred instance must be among allowed instance types")
            if len(set(self.allowed_instance_types)) != len(self.allowed_instance_types):
                raise ValueError("Duplicate instance types")
        elif self.config is not None or self.allowed_instance_types or not self.notes:
            raise ValueError("Unsupported requirements must explain the limitation without configurations")
        return self


class CostBreakdown(BaseModel):
    compute_usd: float
    storage_usd: float
    public_ipv4_usd: float
    total_usd: float


class BudgetOption(BaseModel):
    label: str
    config: AIInfrastructureConfig
    vcpu: int
    memory_gib: int
    cost: CostBreakdown
    within_budget: bool
    budget_difference_usd: float
    recommended: bool = False


class BudgetResult(BaseModel):
    status: Literal["ready", "over_budget", "unsupported"]
    monthly_budget_usd: float
    preference: Preference
    pricing_source: str | None = None
    pricing_as_of: str | None = None
    monthly_hours: int = 730
    minimum_estimated_cost_usd: float | None = None
    notes: list[str]
    options: list[BudgetOption]
