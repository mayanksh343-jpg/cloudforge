
from typing import Optional

from pydantic import BaseModel, Field, ConfigDict


class AWSConnectionCreate(BaseModel):
    aws_account_id: str = Field(
        pattern=r"^\d{12}$"
    )

    role_arn: str = Field(
        min_length=20,
        max_length=255
    )


class AWSAccessKeyCreate(BaseModel):
    aws_account_id: str = Field(
        pattern=r"^\d{12}$"
    )

    access_key_id: str = Field(
        min_length=16,
        max_length=128
    )

    secret_access_key: str = Field(
        min_length=20,
        max_length=128
    )

    region: str = Field(
        default="ap-south-1",
        min_length=5,
        max_length=20
    )

class AWSAutomaticConnectionCreate(BaseModel):
    aws_account_id: str = Field(
        pattern=r"^\d{12}$"
    )

    region: str = Field(
        default="ap-south-1",
        min_length=5,
        max_length=20
    )




class AWSConnectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    aws_account_id: str
    connection_type: str

    role_arn: Optional[str] = None
    external_id: Optional[str] = None

    connection_status: str

