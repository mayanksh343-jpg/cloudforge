"""Regional, on-demand public list pricing (no account-specific discounts).

Use the platform's existing AWS CLI profile, not a customer's deployment
credentials. Never fall back to invented prices on error.
"""
import json
import os
import time
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from functools import lru_cache

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

HOURS = 730
# Published AWS VPC rate: https://aws.amazon.com/vpc/pricing/
# Explicit fixed assumption, separate from the queried EC2/EBS prices.
PUBLIC_IPV4_HOURLY = Decimal("0.005")
REGION_PREFIX = {"ap-south-1": "APS3-", "us-east-1": "", "us-west-2": "USW2-"}


class PricingUnavailable(Exception):
    pass


def _get_rate(client, filters, unit):
    """Require a unique positive USD on-demand rate, with no tiered pricing."""
    rates = set()
    pages = client.get_paginator("get_products").paginate(
        ServiceCode="AmazonEC2",
        Filters=[{"Type": "TERM_MATCH", "Field": key, "Value": value}
                 for key, value in filters.items()],
        PaginationConfig={"PageSize": 100},
    )
    for page in pages:
        for raw in page["PriceList"]:
            product = json.loads(raw)
            for term in product.get("terms", {}).get("OnDemand", {}).values():
                for dim in term.get("priceDimensions", {}).values():
                    if (dim.get("unit") == unit and dim.get("beginRange") == "0"
                            and dim.get("endRange") == "Inf"):
                        rate = Decimal(dim["pricePerUnit"]["USD"])
                        if rate.is_finite() and rate > 0:
                            rates.add(rate)
    if len(rates) != 1:
        raise PricingUnavailable("No unique public on-demand price for this configuration.")
    return rates.pop()


@lru_cache(maxsize=64)
def _region_rates(region, instance_types, hour_bucket, profile):
    client = boto3.Session(profile_name=profile).client(
        "pricing", region_name="us-east-1",
        config=Config(connect_timeout=5, read_timeout=12,
                      retries={"total_max_attempts": 2, "mode": "standard"}),
    )
    try:
        storage = _get_rate(client, {
            "regionCode": region, "productFamily": "Storage",
            "usagetype": REGION_PREFIX[region] + "EBS:VolumeUsage.gp3",
        }, "GB-Mo")
        compute = {}
        for instance_type in instance_types:
            compute[instance_type] = _get_rate(client, {
                "regionCode": region, "productFamily": "Compute Instance",
                "instanceType": instance_type, "operatingSystem": "Linux",
                "tenancy": "Shared", "preInstalledSw": "NA",
                "capacitystatus": "Used", "operation": "RunInstances",
                "usagetype": REGION_PREFIX[region] + "BoxUsage:" + instance_type,
            }, "Hrs")
        return compute, storage, datetime.now(timezone.utc).isoformat()
    finally:
        client.close()


def get_rates(region, instance_types):
    try:
        profile = os.getenv("CLOUDFORGE_PRICING_PROFILE") or os.getenv("AWS_PROFILE", "cloudforge-dev")
        return _region_rates(region, tuple(sorted(instance_types)), int(time.time() // 3600), profile)
    except (BotoCoreError, ClientError, ValueError, KeyError, TypeError, InvalidOperation) as exc:
        raise PricingUnavailable(
            "AWS public prices could not be retrieved. Check the CloudForge pricing profile and pricing:GetProducts permission."
        ) from exc
