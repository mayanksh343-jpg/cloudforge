
import json
import ipaddress
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]
OUTPUT_DIR = BASE_DIR / "generated_infrastructure"


def validate_cidr(vpc_cidr: str, subnet_cidr: str):
    try:
        vpc = ipaddress.ip_network(vpc_cidr, strict=True)
        subnet = ipaddress.ip_network(subnet_cidr, strict=True)

        if subnet.version != vpc.version:
            raise ValueError(
                "VPC and subnet address families must match"
            )

        if not subnet.subnet_of(vpc):
            raise ValueError(
                "Subnet CIDR must belong to the VPC CIDR"
            )

    except ValueError as error:
        raise ValueError(
            f"Invalid network configuration: {error}"
        )


def generate_terraform(config: dict, request_id: str):

    if config.get("services") or not config.get("include_ec2", True):
        from app.services.catalog_terraform import write_catalog
        return write_catalog(config, request_id, OUTPUT_DIR)

    validate_cidr(
        config["vpc_cidr"],
        config["subnet_cidr"]
    )

    project_name = config["project_name"]
    region = config["region"]
    instance_type = config["instance_type"]
    ebs_size = config["ebs_size_gb"]
    allow_http = config["allow_http"]

    # Safely encode values for Terraform
    project_json = json.dumps(project_name)
    region_json = json.dumps(region)
    instance_json = json.dumps(instance_type)
    vpc_json = json.dumps(config["vpc_cidr"])
    subnet_json = json.dumps(config["subnet_cidr"])

    # Encode resource names safely
    vpc_name = json.dumps(f"{project_name}-vpc")
    subnet_name = json.dumps(f"{project_name}-public-subnet")
    igw_name = json.dumps(f"{project_name}-igw")
    route_name = json.dumps(f"{project_name}-public-route-table")
    sg_name = json.dumps(f"{project_name}-security-group")
    ec2_name = json.dumps(f"{project_name}-ec2")

    # Generate IAM Role block only when a Role ARN exists.
    role_arn = config.get("role_arn")
    external_id = config.get("external_id")

    if role_arn:
        assume_role_block = f'''
  assume_role {{
    role_arn    = {json.dumps(role_arn)}
    external_id = {json.dumps(external_id)}
  }}
'''
    else:
        # Access Key authentication does not need assume_role.
        assume_role_block = ""

    project_dir = OUTPUT_DIR / request_id
    project_dir.mkdir(parents=True, exist_ok=False)

    # Optional HTTP ingress rule
    http_rule = ""

    if allow_http:
        http_rule = """
  ingress {
    description = "Allow HTTP traffic"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
"""

    terraform_code = f'''
terraform {{
  required_version = ">= 1.5.0"

  required_providers {{
    aws = {{
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }}
  }}
}}

provider "aws" {{
  region = {region_json}
{assume_role_block}
}}

# Get the latest Amazon Linux 2023 AMI
data "aws_ssm_parameter" "amazon_linux" {{
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}}

# Create VPC
resource "aws_vpc" "main" {{
  cidr_block           = {vpc_json}
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {{
    Name = {vpc_name}
  }}
}}

# Create public subnet
resource "aws_subnet" "public" {{
  vpc_id                  = aws_vpc.main.id
  cidr_block              = {subnet_json}
  map_public_ip_on_launch = true

  tags = {{
    Name = {subnet_name}
  }}
}}

# Internet Gateway
resource "aws_internet_gateway" "main" {{
  vpc_id = aws_vpc.main.id

  tags = {{
    Name = {igw_name}
  }}
}}

# Route table
resource "aws_route_table" "public" {{
  vpc_id = aws_vpc.main.id

  route {{
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }}

  tags = {{
    Name = {route_name}
  }}
}}

# Associate route table with subnet
resource "aws_route_table_association" "public" {{
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}}

# Security group
resource "aws_security_group" "main" {{
  name        = {sg_name}
  description = "CloudForge generated security group"
  vpc_id      = aws_vpc.main.id

{http_rule}
  egress {{
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }}

  tags = {{
    Name = {sg_name}
  }}
}}

# EC2 instance
resource "aws_instance" "main" {{
  ami                    = data.aws_ssm_parameter.amazon_linux.value
  instance_type          = {instance_json}
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.main.id]

  metadata_options {{
    http_endpoint = "enabled"
    http_tokens = "required"
  }}

  root_block_device {{
    volume_size           = {ebs_size}
    volume_type           = "gp3"
    encrypted             = true
    delete_on_termination = true
  }}

  tags = {{
    Name = {ec2_name}
  }}
}}

# Outputs
output "instance_id" {{
  value = aws_instance.main.id
}}

output "instance_public_ip" {{
  value = aws_instance.main.public_ip
}}

output "vpc_id" {{
  value = aws_vpc.main.id
}}
'''

    terraform_file = project_dir / "main.tf"

    terraform_file.write_text(
        terraform_code,
        encoding="utf-8"
    )

    return {
        "project_dir": str(project_dir),
        "terraform_file": str(terraform_file),
        "terraform_code": terraform_code
    }

