
import os
import re
import secrets

from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import select

from botocore.exceptions import ClientError, ProfileNotFound

from app.database import get_db

from app.models.aws_connection import AWSConnection
from app.models.user import User

from app.schemas.aws import (
    AWSAutomaticConnectionCreate,
    AWSConnectionCreate,
    AWSAccessKeyCreate,
    AWSConnectionResponse
)

from app.routes.auth import get_current_user

from app.services.aws_service import (
    verify_aws_connection,
    verify_access_key_connection
)

from app.services.resource_inventory import scan_aws_resources

from app.services.encryption import (
    encrypt_value,
    decrypt_value
)


router = APIRouter(
    prefix="/api/aws",
    tags=["AWS Connection"]
)


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def get_user_connection(db: Session, user_id: int):
    return db.scalar(
        select(AWSConnection).where(
            AWSConnection.user_id == user_id
        )
    )


def validate_account_id(account_id: str):
    if not re.fullmatch(r"\d{12}", account_id):
        raise HTTPException(
            status_code=400,
            detail="AWS Account ID must contain exactly 12 digits."
        )


def ensure_no_existing_connection(db: Session, user_id: int):
    existing = get_user_connection(db, user_id)

    if existing:
        raise HTTPException(
            status_code=409,
            detail=(
                "An AWS connection already exists. "
                "Disconnect it before adding another connection."
            )
        )


def connection_response(connection: AWSConnection):
    """
    Return safe connection information.
    Never expose encrypted access keys or secret keys.
    """

    return {
        "id": connection.id,
        "aws_account_id": connection.aws_account_id,
        "connection_type": connection.connection_type,
        "role_arn": connection.role_arn,
        "external_id": connection.external_id,
        "connection_status": connection.connection_status,
        "created_at": connection.created_at
    }


# ==========================================
# 1. AUTOMATIC IAM ROLE CONNECTION
# ==========================================

@router.post("/connect-automatic")
def connect_aws_automatic(
    data: AWSAutomaticConnectionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    validate_account_id(data.aws_account_id)

    template_url = os.getenv(
        "CLOUDFORGE_CFN_TEMPLATE_URL"
    )

    trusted_principal_arn = os.getenv(
        "CLOUDFORGE_TRUSTED_PRINCIPAL_ARN"
    )

    base_role_name = os.getenv(
        "CLOUDFORGE_ROLE_NAME",
        "CloudForgeAccessRole"
    )

    # Validate CloudForge configuration.
    if not template_url or not trusted_principal_arn:
        raise HTTPException(
            status_code=503,
            detail=(
                "Automatic AWS setup is not configured. "
                "Configure the CloudFormation template URL "
                "and trusted principal ARN."
            )
        )

    if not template_url.startswith("https://"):
        raise HTTPException(
            status_code=500,
            detail="CloudFormation template URL must use HTTPS."
        )

    if not re.fullmatch(
        r"arn:[^:]+:iam::\d{12}:(user|role)/.+",
        trusted_principal_arn
    ):
        raise HTTPException(
            status_code=500,
            detail="Invalid CloudForge trusted principal ARN."
        )

    if not re.fullmatch(
        r"[\w+=,.@-]+",
        base_role_name
    ):
        raise HTTPException(
            status_code=500,
            detail="Invalid CloudForge IAM role name configuration."
        )

    ensure_no_existing_connection(
        db,
        current_user.id
    )

    # Generate a strong hexadecimal External ID.
    external_id = secrets.token_hex(32)

    # Give each connection a unique role and stack name.
    suffix = external_id[:12]

    role_name = (
        f"{base_role_name[:51]}-{suffix}"
    )

    stack_name = (
        f"CloudForgeRoleSetup-{suffix}"
    )

    role_arn = (
        f"arn:aws:iam::{data.aws_account_id}:role/{role_name}"
    )

    region = data.region

    # Construct AWS CloudFormation Quick Create URL.
    base_url = (
        f"https://{region}.console.aws.amazon.com/"
        f"cloudformation/home?region={region}"
        "#/stacks/create/review"
    )

    parameters = {
        "templateURL": template_url,
        "stackName": stack_name,
        "param_ExternalId": external_id,
        "param_TrustedPrincipalArn": trusted_principal_arn,
        "param_RoleName": role_name
    }

    setup_url = (
        f"{base_url}?{urlencode(parameters)}"
    )

    connection = AWSConnection(
        user_id=current_user.id,
        aws_account_id=data.aws_account_id,
        connection_type="iam_role",
        role_arn=role_arn,
        external_id=external_id,
        connection_status="pending_setup"
    )

    try:
        db.add(connection)
        db.commit()
        db.refresh(connection)

    except Exception as error:
        db.rollback()

        print(
            "Automatic AWS connection error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to create AWS connection."
        )

    return {
        "success": True,
        "message": (
            "CloudFormation setup link generated successfully. "
            "Open AWS CloudFormation, create the stack, "
            "and then verify your connection."
        ),
        "connection": connection_response(connection),
        "setup_url": setup_url
    }


# ==========================================
# 2. MANUAL IAM ROLE CONNECTION
# ==========================================

@router.post(
    "/connect",
    response_model=AWSConnectionResponse
)
def connect_aws(
    data: AWSConnectionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    validate_account_id(data.aws_account_id)

    arn_pattern = (
        r"^arn:[^:]+:iam::(\d{12}):role/.+$"
    )

    match = re.match(
        arn_pattern,
        data.role_arn
    )

    if not match:
        raise HTTPException(
            status_code=400,
            detail="Invalid AWS IAM Role ARN."
        )

    if match.group(1) != data.aws_account_id:
        raise HTTPException(
            status_code=400,
            detail="Account ID does not match Role ARN."
        )

    ensure_no_existing_connection(
        db,
        current_user.id
    )

    external_id = secrets.token_hex(32)

    connection = AWSConnection(
        user_id=current_user.id,
        aws_account_id=data.aws_account_id,
        connection_type="iam_role",
        role_arn=data.role_arn,
        external_id=external_id,
        connection_status="pending_setup"
    )

    try:
        db.add(connection)
        db.commit()
        db.refresh(connection)

    except Exception as error:
        db.rollback()

        print(
            "Manual AWS connection error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save AWS connection."
        )

    return connection


# ==========================================
# 3. AWS ACCESS KEY CONNECTION
# ==========================================

@router.post(
    "/connect-access-key",
    response_model=AWSConnectionResponse
)
def connect_access_key(
    data: AWSAccessKeyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    validate_account_id(data.aws_account_id)

    ensure_no_existing_connection(
        db,
        current_user.id
    )

    # Verify credentials before storing them.
    result = verify_access_key_connection(
        account_id=data.aws_account_id,
        access_key_id=data.access_key_id,
        secret_access_key=data.secret_access_key,
        region=data.region
    )

    if not result["success"]:
        raise HTTPException(
            status_code=400,
            detail=result["message"]
        )

    # Encrypt credentials before database storage.
    connection = AWSConnection(
        user_id=current_user.id,
        aws_account_id=data.aws_account_id,
        connection_type="access_key",
        access_key_id=encrypt_value(
            data.access_key_id
        ),
        secret_access_key=encrypt_value(
            data.secret_access_key
        ),
        connection_status="verified"
    )

    try:
        db.add(connection)
        db.commit()
        db.refresh(connection)

    except Exception as error:
        db.rollback()

        print(
            "AWS access key connection error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to save AWS access key connection."
        )

    return connection


# ==========================================
# 4. GET AWS CONNECTION
# ==========================================

@router.get(
    "/connection",
    response_model=AWSConnectionResponse
)
def get_aws_connection(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    connection = get_user_connection(
        db,
        current_user.id
    )

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="No AWS account connected."
        )

    return connection


# ==========================================
# 5. VERIFY AWS CONNECTION
# ==========================================

@router.post("/verify")
def verify_connection(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    connection = get_user_connection(
        db,
        current_user.id
    )

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="No AWS account connected."
        )

    if connection.connection_type == "iam_role":

        if not connection.role_arn or not connection.external_id:
            raise HTTPException(
                status_code=400,
                detail="IAM Role ARN or External ID is missing."
            )

        result = verify_aws_connection(
            account_id=connection.aws_account_id,
            role_arn=connection.role_arn,
            external_id=connection.external_id
        )

    elif connection.connection_type == "access_key":

        if (
            not connection.access_key_id
            or not connection.secret_access_key
        ):
            raise HTTPException(
                status_code=400,
                detail="AWS access credentials are missing."
            )

        result = verify_access_key_connection(
            account_id=connection.aws_account_id,
            access_key_id=decrypt_value(
                connection.access_key_id
            ),
            secret_access_key=decrypt_value(
                connection.secret_access_key
            )
        )

    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported AWS connection type."
        )

    connection.connection_status = (
        "verified"
        if result["success"]
        else "verification_failed"
    )

    db.commit()

    return result


# ==========================================
# 6. DISCOVER AWS RESOURCES
# ==========================================

@router.get("/resources")
def get_aws_resources(
    region: str = Query(
        default=None,
        min_length=5,
        max_length=20
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    connection = get_user_connection(
        db,
        current_user.id
    )

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="No AWS account connected."
        )

    if connection.connection_status != "verified":
        raise HTTPException(
            status_code=400,
            detail="Please verify your AWS connection first."
        )

    selected_region = (
        region
        or os.getenv(
            "AWS_DEFAULT_REGION",
            "ap-south-1"
        )
    )

    try:

        if connection.connection_type == "iam_role":

            result = scan_aws_resources(
                account_id=connection.aws_account_id,
                connection_type="iam_role",
                role_arn=connection.role_arn,
                external_id=connection.external_id,
                region=selected_region
            )

        elif connection.connection_type == "access_key":

            result = scan_aws_resources(
                account_id=connection.aws_account_id,
                connection_type="access_key",
                access_key_id=decrypt_value(
                    connection.access_key_id
                ),
                secret_access_key=decrypt_value(
                    connection.secret_access_key
                ),
                region=selected_region
            )

        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported AWS connection type."
            )

        return {
            "success": True,
            "message": "AWS resources discovered successfully",
            **result
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except ClientError as error:

        error_code = error.response.get(
            "Error", {}
        ).get(
            "Code",
            "UnknownError"
        )

        raise HTTPException(
            status_code=403,
            detail=(
                f"AWS permission error: {error_code}. "
                "Check connected AWS permissions."
            )
        )

    except ProfileNotFound:
        raise HTTPException(
            status_code=500,
            detail="AWS development profile not found."
        )

    except Exception as error:

        print(
            "AWS resource scan error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to scan AWS resources."
        )


# ==========================================
# 7. DISCONNECT AWS ACCOUNT
# ==========================================

@router.delete("/disconnect")
def disconnect_aws(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    connection = get_user_connection(
        db,
        current_user.id
    )

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="No AWS connection found."
        )

    try:

        db.delete(connection)
        db.commit()

        return {
            "success": True,
            "message": "AWS account disconnected successfully."
        }

    except Exception as error:

        db.rollback()

        print(
            "AWS disconnect error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to disconnect AWS account."
        )
