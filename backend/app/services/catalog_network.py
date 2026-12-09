"""Deterministic non-overlapping subnet allocation for service dependencies."""
from ipaddress import IPv4Network


def allocate_network(vpc: IPv4Network, primary: IPv4Network, services):
    used = [primary]
    result = {}

    def take(name, minimum_prefix):
        # Prefer /24 where possible, otherwise smaller valid subnets.
        for prefix in range(max(vpc.prefixlen, 24), minimum_prefix + 1):
            for candidate in vpc.subnets(new_prefix=prefix):
                if not any(candidate.overlaps(x) for x in used):
                    used.append(candidate)
                    result[name] = str(candidate)
                    return
        raise ValueError("VPC has insufficient non-overlapping subnet space for selected services")

    if "alb" in services or "asg" in services:
        take("public_b", 27 if "alb" in services else 28)
    if "rds" in services:
        take("db_a", 28)
        take("db_b", 28)
    return result
