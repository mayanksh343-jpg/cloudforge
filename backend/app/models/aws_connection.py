
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey
)
from sqlalchemy.sql import func

from app.database import Base


class AWSConnection(Base):
    __tablename__ = "aws_connections"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    aws_account_id = Column(String(12), nullable=False)

    # Connection method: iam_role or access_key
    connection_type = Column(
        String(30),
        nullable=False,
        default="iam_role"
    )

    # IAM Role credentials
    role_arn = Column(String(255), nullable=True)
    external_id = Column(String(255), unique=True, nullable=True)

    # Access Key credentials (encrypted before saving)
    access_key_id = Column(String(255), nullable=True)
    secret_access_key = Column(String(1000), nullable=True)

    connection_status = Column(
        String(30),
        nullable=False,
        default="pending_setup"
    )

    created_at = Column(
        DateTime,
        server_default=func.now()
    )
