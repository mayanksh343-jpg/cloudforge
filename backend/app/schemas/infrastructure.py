
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal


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


class InfrastructureResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    request_id: str
    project_name: str
    region: str
    status: str
    terraform_code: str
