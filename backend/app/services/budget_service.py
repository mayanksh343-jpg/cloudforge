"""Enumerate all supported, requirement-compatible instance sizes and rank them."""
from decimal import Decimal, ROUND_HALF_UP

from app.schemas.budget import BudgetRequest, BudgetRequirements, BudgetResult, BudgetOption, CostBreakdown, MEMORY_GIB
from app.services.ai_service import analyze_budget_requirements
from app.services.pricing_service import get_rates, HOURS, PUBLIC_IPV4_HOURLY

COST_NOTES = [
    "Estimates assume 730 hours/month of Linux on-demand EC2, baseline gp3 storage and one public IPv4 address.",
    "EC2 and EBS prices come from AWS Price List API; public IPv4 uses the published $0.005/hour rate.",
    "Excludes data transfer, surplus T3 CPU credits, taxes, optional services, discounts and free-tier credits.",
    "All options use one public-subnet instance; no high availability or application installation is included.",
    "CPU and RAM suitability is based on extracted requirements, not a performance benchmark. Review assumptions before choosing.",
    "Estimated budget fit is not a billing cap. Editing the selected configuration can change the estimate.",
]


def money(value):
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def rank_options(requirements: BudgetRequirements, request: BudgetRequest, compute, storage):
    """Pure deterministic optimizer. Preserve every non-instance field."""
    options = []
    budget = Decimal(str(request.monthly_budget_usd))
    for instance in requirements.allowed_instance_types:
        config = requirements.config.model_copy(update={"instance_type": instance})
        compute_cost = compute[instance] * HOURS
        storage_cost = storage * config.ebs_size_gb
        ip_cost = PUBLIC_IPV4_HOURLY * HOURS
        total = compute_cost + storage_cost + ip_cost
        options.append(BudgetOption(
            label=instance,
            config=config, vcpu=2, memory_gib=MEMORY_GIB[instance],
            cost=CostBreakdown(compute_usd=money(compute_cost), storage_usd=money(storage_cost),
                               public_ipv4_usd=money(ip_cost), total_usd=money(total)),
            within_budget=total <= budget, budget_difference_usd=money(budget - total),
        ))
    options.sort(key=lambda o: (o.cost.total_usd, o.memory_gib))
    feasible = [o for o in options if o.within_budget]
    if feasible:
        if request.preference == "capacity":
            chosen = max(feasible, key=lambda o: (o.memory_gib, -o.cost.total_usd))
        elif request.preference == "balanced":
            chosen = next((o for o in feasible if o.config.instance_type == requirements.config.instance_type), feasible[0])
        else:
            chosen = feasible[0]
        chosen.recommended = True
    return options


def plan_with_budget(request: BudgetRequest) -> BudgetResult:
    requirements = analyze_budget_requirements(request.prompt)
    common = dict(monthly_budget_usd=request.monthly_budget_usd, preference=request.preference)
    if requirements.status == "unsupported":
        return BudgetResult(**common, status="unsupported", notes=requirements.notes, options=[])
    compute, storage, as_of = get_rates(requirements.config.region, requirements.allowed_instance_types)
    options = rank_options(requirements, request, compute, storage)
    return BudgetResult(
        **common, status="ready" if any(o.within_budget for o in options) else "over_budget",
        pricing_source="AWS Price List API (EC2/gp3) + published public IPv4 rate",
        pricing_as_of=as_of, minimum_estimated_cost_usd=options[0].cost.total_usd,
        notes=requirements.notes + COST_NOTES, options=options,
    )
