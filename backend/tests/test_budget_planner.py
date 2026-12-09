import unittest
from decimal import Decimal
from unittest.mock import patch, MagicMock
from app.schemas.budget import BudgetRequest, BudgetRequirements
from app.services.budget_service import rank_options, plan_with_budget
from app.services.pricing_service import _get_rate, PricingUnavailable
import json


def requirements(types=None, preferred="t3.small"):
    return BudgetRequirements.model_validate({
        "status":"ready",
        "config":{"project_name":"web-app","region":"ap-south-1","instance_type":preferred,
                  "vpc_cidr":"10.0.0.0/16","subnet_cidr":"10.0.1.0/24",
                  "ebs_size_gb":20,"allow_http":False},
        "allowed_instance_types": types or ["t3.micro","t3.small","t3.medium"],
        "notes":["Sample requirements"]
    })


RATES = {"t3.micro":Decimal(".01"),"t3.small":Decimal(".02"),"t3.medium":Decimal(".04")}
STORAGE = Decimal(".10")


class BudgetTests(unittest.TestCase):
    def test_cost_and_lowest(self):
        options = rank_options(requirements(), BudgetRequest(prompt="EC2",monthly_budget_usd=50,preference="cost"),RATES,STORAGE)
        self.assertEqual(options[0].cost.total_usd,12.95)
        self.assertTrue(options[0].recommended)
        self.assertEqual(sum(o.recommended for o in options),1)

    def test_balanced_and_capacity(self):
        for pref,expected in [("balanced","t3.small"),("capacity","t3.medium")]:
            options=rank_options(requirements(),BudgetRequest(prompt="EC2",monthly_budget_usd=50,preference=pref),RATES,STORAGE)
            self.assertEqual(next(o.config.instance_type for o in options if o.recommended),expected)

    def test_over_budget_no_recommendation(self):
        options=rank_options(requirements(),BudgetRequest(prompt="EC2",monthly_budget_usd=5),RATES,STORAGE)
        self.assertFalse(any(o.recommended or o.within_budget for o in options))

    def test_exact_size_not_downgraded(self):
        options=rank_options(requirements(["t3.small"]),BudgetRequest(prompt="Exactly t3.small",monthly_budget_usd=14),RATES,STORAGE)
        self.assertEqual(len(options),1)
        self.assertEqual(options[0].config.instance_type,"t3.small")
        self.assertFalse(options[0].within_budget)

    def test_preserve_constraints(self):
        original=requirements()
        for option in rank_options(original,BudgetRequest(prompt="EC2",monthly_budget_usd=50),RATES,STORAGE):
            self.assertEqual(option.config.model_dump(exclude={"instance_type"}),original.config.model_dump(exclude={"instance_type"}))

    @patch("app.services.budget_service.get_rates")
    @patch("app.services.budget_service.analyze_budget_requirements")
    def test_unsupported_skips_pricing(self,analyze,prices):
        analyze.return_value=BudgetRequirements(status="unsupported",config=None,allowed_instance_types=[],notes=["RDS unsupported"])
        result=plan_with_budget(BudgetRequest(prompt="RDS",monthly_budget_usd=30))
        self.assertEqual(result.status,"unsupported")
        prices.assert_not_called()

    @patch("app.services.budget_service.get_rates")
    @patch("app.services.budget_service.analyze_budget_requirements")
    def test_price_failure_not_fabricated(self,analyze,prices):
        analyze.return_value=requirements()
        prices.side_effect=PricingUnavailable("offline")
        with self.assertRaises(PricingUnavailable):
            plan_with_budget(BudgetRequest(prompt="EC2",monthly_budget_usd=30))

    def test_price_parser(self):
        client=MagicMock()
        raw={"terms":{"OnDemand":{"term":{"priceDimensions":{"rate":{"unit":"Hrs","beginRange":"0","endRange":"Inf","pricePerUnit":{"USD":"0.02"}}}}}}}
        client.get_paginator.return_value.paginate.return_value=[{"PriceList":[json.dumps(raw)]}]
        self.assertEqual(_get_rate(client,{"regionCode":"us-east-1"},"Hrs"),Decimal(".02"))
        client.get_paginator.return_value.paginate.return_value=[{"PriceList":[]}]
        with self.assertRaises(PricingUnavailable):
            _get_rate(client,{},"Hrs")


if __name__=="__main__":
    unittest.main()
