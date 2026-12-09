from ipaddress import IPv4Network
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class AIRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prompt: str = Field(min_length=3, max_length=2000, pattern=r"\S")


class AIInfrastructureConfig(BaseModel):
    """Only the fields supported by the existing Terraform template."""
    model_config = ConfigDict(extra="forbid", strict=True)
    project_name: str = Field(min_length=3, max_length=100, pattern=r"^[a-zA-Z0-9-]+$")
    region: Literal["ap-south-1", "us-east-1", "us-west-2"]
    instance_type: Literal["t3.micro", "t3.small", "t3.medium"]
    vpc_cidr: str
    subnet_cidr: str
    ebs_size_gb: int = Field(ge=8, le=100)
    allow_http: bool

    @model_validator(mode="after")
    def check_network(self):
        vpc = IPv4Network(self.vpc_cidr, strict=True)
        subnet = IPv4Network(self.subnet_cidr, strict=True)
        if not (16 <= vpc.prefixlen <= 28 and 16 <= subnet.prefixlen <= 28):
            raise ValueError("AWS IPv4 network prefix must be /16 through /28")
        if not subnet.subnet_of(vpc):
            raise ValueError("Subnet must belong to the VPC")
        return self


class AIProposal(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    status: Literal["ready", "unsupported"]
    config: AIInfrastructureConfig | None
    notes: list[str] = Field(max_length=8)

    @model_validator(mode="after")
    def check_status(self):
        if (self.status == "ready") != (self.config is not None):
            raise ValueError("Only ready proposals may contain a configuration")
        if self.status == "unsupported" and not self.notes:
            raise ValueError("Explain why the request is unsupported")
        return self
