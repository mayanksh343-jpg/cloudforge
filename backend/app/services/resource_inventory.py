

from botocore.exceptions import ClientError

from app.services.aws_service import (
    create_assumed_session,
    create_access_key_session
)


def scan_aws_resources(
    account_id: str,
    region: str,
    connection_type: str = "iam_role",
    role_arn: str = None,
    external_id: str = None,
    access_key_id: str = None,
    secret_access_key: str = None
):
    """
    Discover existing AWS resources using either:
    1. IAM Role
    2. AWS Access Keys
    """

    # Select AWS authentication method
    if connection_type == "iam_role":
        session = create_assumed_session(
            role_arn=role_arn,
            external_id=external_id,
            region=region
        )

    elif connection_type == "access_key":
        session = create_access_key_session(
            access_key_id=access_key_id,
            secret_access_key=secret_access_key,
            region=region
        )

    else:
        raise ValueError("Invalid AWS connection type")

    identity = session.client("sts").get_caller_identity()

    if identity["Account"] != account_id:
        raise ValueError("AWS account ID mismatch")

    resources = []

    def add_resource(
        service,
        resource_type,
        name,
        resource_id,
        resource_region,
        status
    ):
        resources.append({
            "service": service,
            "resource_type": resource_type,
            "name": name,
            "resource_id": resource_id,
            "region": resource_region,
            "status": status
        })

    # 1. EC2 INSTANCES
    ec2 = session.client("ec2", region_name=region)

    for page in ec2.get_paginator("describe_instances").paginate():
        for reservation in page.get("Reservations", []):
            for instance in reservation.get("Instances", []):
                name = next(
                    (
                        tag["Value"]
                        for tag in instance.get("Tags", [])
                        if tag["Key"] == "Name"
                    ),
                    instance["InstanceId"]
                )

                add_resource(
                    "EC2", "Instance", name,
                    instance["InstanceId"], region,
                    instance["State"]["Name"]
                )

    # 2. VPCS
    for page in ec2.get_paginator("describe_vpcs").paginate():
        for vpc in page.get("Vpcs", []):
            name = next(
                (
                    tag["Value"]
                    for tag in vpc.get("Tags", [])
                    if tag["Key"] == "Name"
                ),
                vpc["VpcId"]
            )

            add_resource(
                "VPC", "Virtual Private Cloud",
                name, vpc["VpcId"], region, vpc["State"]
            )

    # 3. SUBNETS
    for page in ec2.get_paginator("describe_subnets").paginate():
        for subnet in page.get("Subnets", []):
            add_resource(
                "VPC", "Subnet",
                subnet["SubnetId"], subnet["SubnetId"],
                region, "Available"
            )

    # 4. RDS DATABASES
    rds = session.client("rds", region_name=region)

    for page in rds.get_paginator("describe_db_instances").paginate():
        for db in page.get("DBInstances", []):
            add_resource(
                "RDS", "Database Instance",
                db["DBInstanceIdentifier"],
                db["DBInstanceIdentifier"],
                region, db["DBInstanceStatus"]
            )

    # 5. LAMBDA FUNCTIONS
    lambda_client = session.client("lambda", region_name=region)

    for page in lambda_client.get_paginator("list_functions").paginate():
        for function in page.get("Functions", []):
            add_resource(
                "Lambda", "Function",
                function["FunctionName"],
                function["FunctionArn"],
                region, "Available"
            )

    # 6. LOAD BALANCERS
    elb = session.client("elbv2", region_name=region)

    for page in elb.get_paginator("describe_load_balancers").paginate():
        for lb in page.get("LoadBalancers", []):
            add_resource(
                "Elastic Load Balancing",
                lb["Type"],
                lb["LoadBalancerName"],
                lb["LoadBalancerArn"],
                region, lb["State"]["Code"]
            )

    # 7. S3 BUCKETS
    s3 = session.client("s3", region_name=region)

    response = s3.list_buckets()

    for bucket in response.get("Buckets", []):
        bucket_region = "unknown"

        try:
            location = s3.get_bucket_location(
                Bucket=bucket["Name"]
            )

            bucket_region = (
                location.get("LocationConstraint")
                or "us-east-1"
            )

        except ClientError:
            pass

        add_resource(
            "S3", "Bucket",
            bucket["Name"], bucket["Name"],
            bucket_region, "Available"
        )

    return {
        "account_id": account_id,
        "region_scanned": region,
        "total_resources": len(resources),
        "resources": resources
    }
