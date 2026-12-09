
import uuid

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    JSON
)
from sqlalchemy.sql import func

from app.database import Base


class InfrastructureRequest(Base):
    __tablename__ = "infrastructure_requests"

    id = Column(Integer, primary_key=True, index=True)

    request_id = Column(
        String(32),
        unique=True,
        nullable=False,
        default=lambda: uuid.uuid4().hex
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    project_name = Column(String(100), nullable=False)
    region = Column(String(30), nullable=False)

    config = Column(JSON, nullable=False)
    terraform_code = Column(Text, nullable=True)
    plan_output = Column(Text, nullable=True)

    status = Column(
        String(30),
        nullable=False,
        default="pending_review"
    )

    created_at = Column(
        DateTime,
        server_default=func.now()
    )

    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now()
    )
