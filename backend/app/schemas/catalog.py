from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.schemas.infrastructure import InfrastructureCreate


class CatalogConfig(InfrastructureCreate):
    model_config = ConfigDict(extra="forbid", strict=True)


class CatalogProposal(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    status: Literal["ready", "unsupported"]
    config: CatalogConfig | None
    notes: list[str] = Field(max_length=10)

    @model_validator(mode="after")
    def check_status(self):
        if (self.status=="ready") != (self.config is not None):
            raise ValueError("Only ready proposals contain a config")
        if not self.notes:
            raise ValueError("Provide assumptions or limitations")
        return self
