
import os
import boto3

from botocore.exceptions import ClientError, ProfileNotFound


# ==========================================
# 1. IAM ROLE CONNECTION (EXISTING)
# ==========================================

def create_assumed_session(
    role_arn: str,
    external_id: str,
    region: str = None
):
    profile_name = os.getenv("AWS_PROFILE", "cloudforge-dev")

    region = region or os.getenv(
        "AWS_DEFAULT_REGION",
        "ap-south-1"
    )

    base_session = boto3.Session(
        profile_name=profile_name,
        region_name=region
    )

    sts_client = base_session.client("sts")

    response = sts_client.assume_role(
        RoleArn=role_arn,
        RoleSessionName="CloudForgeSession",
        ExternalId=external_id,
        DurationSeconds=900
    )

    credentials = response["Credentials"]

    return boto3.Session(
        aws_access_key_id=credentials["AccessKeyId"],
        aws_secret_access_key=credentials["SecretAccessKey"],
        aws_session_token=credentials["SessionToken"],
        region_name=region
    )


# ==========================================
# 2. ACCESS KEY CONNECTION (NEW)
# ==========================================

def create_access_key_session(
    access_key_id: str,
    secret_access_key: str,
    region: str = None
):
    region = region or os.getenv(
        "AWS_DEFAULT_REGION",
        "ap-south-1"
    )

    return boto3.Session(
        aws_access_key_id=access_key_id,
        aws_secret_access_key=secret_access_key,
        region_name=region
    )


# ==========================================
# 3. VERIFY IAM ROLE CONNECTION
# ==========================================

def verify_aws_connection(
    account_id: str,
    role_arn: str,
    external_id: str
):
    try:
        session = create_assumed_session(
            role_arn,
            external_id
        )

        identity = session.client("sts").get_caller_identity()

        if identity["Account"] != account_id:
            return {
                "success": False,
                "message": "AWS account ID mismatch"
            }

        return {
            "success": True,
            "account_id": identity["Account"],
            "arn": identity["Arn"],
            "message": "AWS IAM Role connected successfully"
        }

    except ProfileNotFound:
        return {
            "success": False,
            "message": "AWS CLI profile not found"
        }

    except ClientError as error:
        error_code = error.response["Error"]["Code"]

        return {
            "success": False,
            "message": f"AWS verification failed: {error_code}"
        }

    except Exception:
        return {
            "success": False,
            "message": "Unexpected AWS verification error"
        }


# ==========================================
# 4. VERIFY ACCESS KEY CONNECTION (NEW)
# ==========================================

def verify_access_key_connection(
    account_id: str,
    access_key_id: str,
    secret_access_key: str,
    region: str = None
):
    try:
        session = create_access_key_session(
            access_key_id=access_key_id,
            secret_access_key=secret_access_key,
            region=region
        )

        identity = session.client("sts").get_caller_identity()

        if identity["Account"] != account_id:
            return {
                "success": False,
                "message": "AWS account ID mismatch"
            }

        return {
            "success": True,
            "account_id": identity["Account"],
            "arn": identity["Arn"],
            "message": "AWS Access Key connected successfully"
        }

    except ClientError as error:
        error_code = error.response["Error"]["Code"]

        return {
            "success": False,
            "message": f"AWS verification failed: {error_code}"
        }

    except Exception:
        return {
            "success": False,
            "message": "Unexpected AWS verification error"
        }
