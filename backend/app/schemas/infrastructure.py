
from pydantic import BaseModel, Field, ConfigDict, model_validator
from typing import Literal
from ipaddress import IPv4Network

ServiceName = Literal["s3", "rds", "alb", "asg", "lambda", "dynamodb", "sqs", "sns", "ecr", "logs"]


class InfrastructureCreate(BaseModel):
    project_name: str = Field(
        min_length=3,
        max_length=100,
        pattern=r"^[a-zA-Z0-9-]+$"
    )

    region: Literal[
        "ap-south-1",
        "us-east-1",
        "us-west-2"
    ]

    instance_type: Literal[
        "t3.micro",
        "t3.small",
        "t3.medium"
    ]

    vpc_cidr: str = "10.0.0.0/16"

    subnet_cidr: str = "10.0.1.0/24"

    ebs_size_gb: int = Field(
        default=20,
        ge=8,
        le=100
    )

    allow_http: bool = True

    include_ec2: bool = True
    services: list[ServiceName] = Field(default_factory=list, max_length=10)
    rds_storage_gb: int = Field(default=20, ge=20, le=100)
    asg_min: int = Field(default=1, ge=1, le=5)
    asg_max: int = Field(default=3, ge=1, le=5)

    @model_validator(mode="after")
    def validate_services(self):
        if len(set(self.services)) != len(self.services):
            raise ValueError("Duplicate services are not allowed")
        if not self.include_ec2 and not self.services:
            raise ValueError("Select EC2 or at least one service")
        if ("alb" in self.services or "asg" in self.services) and not self.include_ec2:
            raise ValueError("ALB and Auto Scaling require EC2 compute")
        if "alb" in self.services and not self.allow_http:
            raise ValueError("Public HTTP ALB requires explicit HTTP enablement")
        if self.asg_min > self.asg_max:
            raise ValueError("Auto Scaling minimum must not exceed maximum")
        vpc = IPv4Network(self.vpc_cidr, strict=True)
        subnet = IPv4Network(self.subnet_cidr, strict=True)
        if not (16 <= vpc.prefixlen <= 28 and 16 <= subnet.prefixlen <= 28):
            raise ValueError("AWS IPv4 network prefix must be /16 through /28")
        if not subnet.subnet_of(vpc):
            raise ValueError("Subnet must belong to the VPC")
        if "alb" in self.services and subnet.prefixlen > 27:
            raise ValueError("ALB requires public subnets of /27 or larger")
        if self.services:
            from app.services.catalog_network import allocate_network
            allocate_network(vpc, subnet, self.services)
        return self


class InfrastructureResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    request_id: str
    project_name: str
    region: str
    status: str
    terraform_code: str
