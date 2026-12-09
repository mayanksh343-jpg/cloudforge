
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, desc
from sqlalchemy.orm import Session

from app.database import get_db

from app.models.user import User
from app.models.aws_connection import AWSConnection
from app.models.infrastructure import InfrastructureRequest

from app.schemas.infrastructure import (
    InfrastructureCreate,
    InfrastructureResponse
)

from app.routes.auth import get_current_user

from app.services.encryption import decrypt_value
from app.services.terraform_service import generate_terraform

from app.services.terraform_execution import (
    run_terraform_plan,
    run_terraform_apply,
    OUTPUT_DIR
)


router = APIRouter(
    prefix="/api/infrastructure",
    tags=["Infrastructure"]
)


# --------------------------------------------------
# 1. GET VERIFIED AWS CONNECTION
# --------------------------------------------------

def get_verified_connection(
    db: Session,
    user_id
):
    connection = db.scalar(
        select(AWSConnection).where(
            AWSConnection.user_id == user_id
        )
    )

    if not connection:
        raise HTTPException(
            status_code=400,
            detail="Please connect your AWS account first."
        )

    if connection.connection_status != "verified":
        raise HTTPException(
            status_code=400,
            detail="Please verify your AWS account first."
        )

    return connection


# --------------------------------------------------
# 2. PREPARE TERRAFORM CREDENTIALS
# --------------------------------------------------

def get_terraform_credentials(
    connection: AWSConnection
):
    """
    IAM Role:
        Terraform assumes the customer's IAM role.

    Access Key:
        Decrypt customer credentials and pass them
        to the Terraform subprocess environment.
    """

    if connection.connection_type == "iam_role":

        if not connection.role_arn or not connection.external_id:
            raise HTTPException(
                status_code=400,
                detail="AWS IAM Role ARN or External ID is missing."
            )

        return {
            "connection_type": "iam_role",
            "access_key_id": None,
            "secret_access_key": None
        }

    elif connection.connection_type == "access_key":

        if (
            not connection.access_key_id
            or not connection.secret_access_key
        ):
            raise HTTPException(
                status_code=400,
                detail="AWS Access Key credentials are missing."
            )

        try:
            access_key_id = decrypt_value(
                connection.access_key_id
            )

            secret_access_key = decrypt_value(
                connection.secret_access_key
            )

            if not access_key_id or not secret_access_key:
                raise ValueError("Decrypted credentials are empty.")

            return {
                "connection_type": "access_key",
                "access_key_id": access_key_id,
                "secret_access_key": secret_access_key
            }

        except Exception:
            raise HTTPException(
                status_code=500,
                detail="Unable to decrypt AWS credentials."
            )

    raise HTTPException(
        status_code=400,
        detail="Unsupported AWS connection type."
    )


# --------------------------------------------------
# 3. VERIFY SAME AWS CONNECTION
# --------------------------------------------------

def ensure_same_connection(
    request: InfrastructureRequest,
    connection: AWSConnection
):
    """
    Ensure the request uses the same AWS connection
    that was selected during infrastructure generation.
    """

    saved_config = request.config or {}

    saved_account_id = saved_config.get(
        "aws_account_id"
    )

    saved_connection_type = saved_config.get(
        "connection_type"
    )

    saved_connection_id = saved_config.get(
        "aws_connection_id"
    )

    saved_role_arn = saved_config.get(
        "role_arn"
    )

    saved_external_id = saved_config.get(
        "external_id"
    )

    if saved_account_id != connection.aws_account_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "AWS account connection has changed since "
                "infrastructure generation. Generate a new request."
            )
        )

    if saved_connection_type != connection.connection_type:
        raise HTTPException(
            status_code=400,
            detail=(
                "AWS connection type has changed. "
                "Generate a new infrastructure request."
            )
        )

    if saved_connection_id != connection.id:
        raise HTTPException(
            status_code=400,
            detail=(
                "AWS connection has changed since generation. "
                "Generate a new infrastructure request."
            )
        )

    if connection.connection_type == "iam_role":

        if saved_role_arn != connection.role_arn:
            raise HTTPException(
                status_code=400,
                detail="IAM Role has changed. Generate a new request."
            )

        if saved_external_id != connection.external_id:
            raise HTTPException(
                status_code=400,
                detail="External ID has changed. Generate a new request."
            )


# --------------------------------------------------
# 4. GET USER'S INFRASTRUCTURE REQUEST
# --------------------------------------------------

def get_user_request(
    db: Session,
    request_id: str,
    user_id
):
    request = db.scalar(
        select(InfrastructureRequest).where(
            InfrastructureRequest.request_id == request_id,
            InfrastructureRequest.user_id == user_id
        )
    )

    if not request:
        raise HTTPException(
            status_code=404,
            detail="Infrastructure request not found."
        )

    return request


# --------------------------------------------------
# 5. GENERATE INFRASTRUCTURE
# --------------------------------------------------

@router.post(
    "/generate",
    response_model=InfrastructureResponse
)
def create_infrastructure(
    data: InfrastructureCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    connection = get_verified_connection(
        db,
        current_user.id
    )

    request_id = uuid.uuid4().hex

    config = data.model_dump()

    # Bind request to the exact AWS connection.
    config["connection_type"] = connection.connection_type
    config["aws_connection_id"] = connection.id
    config["aws_account_id"] = connection.aws_account_id

    if connection.connection_type == "iam_role":

        if not connection.role_arn or not connection.external_id:
            raise HTTPException(
                status_code=400,
                detail="AWS IAM Role configuration is incomplete."
            )

        config["role_arn"] = connection.role_arn
        config["external_id"] = connection.external_id

    elif connection.connection_type == "access_key":

        # Never save AWS Access Keys in Terraform configuration.
        config["role_arn"] = None
        config["external_id"] = None

    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported AWS connection type."
        )

    try:

        result = generate_terraform(
            config=config,
            request_id=request_id
        )

        request = InfrastructureRequest(
            request_id=request_id,
            user_id=current_user.id,
            project_name=data.project_name,
            region=data.region,
            config=config,
            terraform_code=result["terraform_code"],
            status="pending_review"
        )

        db.add(request)
        db.commit()
        db.refresh(request)

        # Redact External ID before returning Terraform code.
        safe_terraform_code = request.terraform_code or ""

        if connection.connection_type == "iam_role":
            safe_terraform_code = safe_terraform_code.replace(
                connection.external_id,
                "[REDACTED]"
            )

        return {
            "request_id": request.request_id,
            "project_name": request.project_name,
            "region": request.region,
            "status": request.status,
            "terraform_code": safe_terraform_code
        }

    except ValueError as error:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        db.rollback()

        print(
            "Infrastructure generation error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Infrastructure generation failed."
        )


# --------------------------------------------------
# 6. CREATE TERRAFORM PLAN
# --------------------------------------------------

@router.post("/{request_id}/plan")
def create_infrastructure_plan(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    request = get_user_request(
        db,
        request_id,
        current_user.id
    )

    if request.status not in [
        "pending_review",
        "plan_failed"
    ]:
        raise HTTPException(
            status_code=400,
            detail=(
                "This request cannot be planned "
                f"in its current status: {request.status}"
            )
        )

    connection = get_verified_connection(
        db,
        current_user.id
    )

    ensure_same_connection(
        request,
        connection
    )

    try:

        credentials = get_terraform_credentials(
            connection
        )

        result = run_terraform_plan(
            request_id=request_id,
            role_arn=connection.role_arn,
            external_id=connection.external_id,
            **credentials
        )

        request.plan_output = result["output"]

        if result["success"]:
            request.status = "plan_ready"
        else:
            request.status = "plan_failed"

        db.commit()

        return {
            "request_id": request_id,
            "success": result["success"],
            "stage": result["stage"],
            "status": request.status,
            "output": result["output"]
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:

        db.rollback()

        print(
            "Terraform plan error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail="Terraform plan execution failed."
        )


# --------------------------------------------------
# 7. APPROVE TERRAFORM PLAN
# --------------------------------------------------

@router.post("/{request_id}/approve")
def approve_infrastructure(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    request = get_user_request(
        db,
        request_id,
        current_user.id
    )

    if request.status != "plan_ready":
        raise HTTPException(
            status_code=400,
            detail=(
                "Cannot approve request. "
                f"Current status: {request.status}"
            )
        )

    if not request.plan_output:
        raise HTTPException(
            status_code=400,
            detail="Terraform plan output is missing."
        )

    connection = get_verified_connection(
        db,
        current_user.id
    )

    ensure_same_connection(
        request,
        connection
    )

    plan_file = (
        Path(OUTPUT_DIR)
        / request_id
        / "tfplan"
    )

    if not plan_file.is_file():
        raise HTTPException(
            status_code=400,
            detail="Terraform plan file is missing. Generate a new plan."
        )

    request.status = "approved"

    db.commit()
    db.refresh(request)

    return {
        "request_id": request.request_id,
        "status": request.status,
        "message": "Terraform plan approved successfully."
    }


# --------------------------------------------------
# 8. APPLY INFRASTRUCTURE
# --------------------------------------------------

@router.post("/{request_id}/apply")
def apply_infrastructure(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    request = get_user_request(
        db,
        request_id,
        current_user.id
    )

    if request.status != "approved":
        raise HTTPException(
            status_code=400,
            detail=(
                "Infrastructure must be approved "
                "before applying."
            )
        )

    connection = get_verified_connection(
        db,
        current_user.id
    )

    ensure_same_connection(
        request,
        connection
    )

    try:

        credentials = get_terraform_credentials(
            connection
        )

        request.status = "applying"
        db.commit()

        result = run_terraform_apply(
            request_id=request_id,
            **credentials
        )

        request.plan_output = (
            (request.plan_output or "")
            + "\n\n========== TERRAFORM APPLY OUTPUT ==========\n"
            + result["output"]
        )

        if result["success"]:
            request.status = "applied"
        else:
            request.status = "apply_failed"

        db.commit()
        db.refresh(request)

        return {
            "request_id": request.request_id,
            "success": result["success"],
            "status": request.status,
            "output": result["output"]
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as error:

        db.rollback()

        print(
            "Terraform apply error:",
            error
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Infrastructure deployment failed. "
                "Check Terraform state and AWS resources "
                "before retrying."
            )
        )


# --------------------------------------------------
# 9. INFRASTRUCTURE HISTORY
# --------------------------------------------------

@router.get("/history")
def get_infrastructure_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    requests = (
        db.query(InfrastructureRequest)
        .filter(
            InfrastructureRequest.user_id == current_user.id
        )
        .order_by(
            desc(InfrastructureRequest.created_at)
        )
        .all()
    )

    return [
        {
            "request_id": request.request_id,
            "project_name": request.project_name,
            "region": request.region,
            "status": request.status,
            "created_at": request.created_at
        }
        for request in requests
    ]


# --------------------------------------------------
# 10. INFRASTRUCTURE DETAILS
# --------------------------------------------------

@router.get("/{request_id}")
def get_infrastructure_details(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    request = get_user_request(
        db,
        request_id,
        current_user.id
    )

    safe_config = dict(request.config or {})

    # Never expose External ID in API responses.
    safe_config.pop("external_id", None)

    safe_terraform_code = request.terraform_code or ""

    external_id = (request.config or {}).get(
        "external_id"
    )

    if external_id:
        safe_terraform_code = safe_terraform_code.replace(
            external_id,
            "[REDACTED]"
        )

    return {
        "request_id": request.request_id,
        "project_name": request.project_name,
        "region": request.region,
        "config": safe_config,
        "terraform_code": safe_terraform_code,
        "plan_output": request.plan_output,
        "status": request.status,
        "created_at": request.created_at,
        "updated_at": request.updated_at
    }
