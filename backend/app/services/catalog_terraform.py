"""Trusted Terraform JSON templates for the supported AWS service catalog.

All names/expressions originate from code or validated configuration. No LLM
generated HCL, executable code, or arbitrary provider arguments are accepted.
"""
import json
import re
from pathlib import Path
from ipaddress import IPv4Network
from zipfile import ZipFile, ZIP_DEFLATED
from base64 import b64encode

from app.schemas.infrastructure import InfrastructureCreate
from app.services.catalog_network import allocate_network

LAMBDA_SOURCE = 'def handler(event, context):\n    return {"statusCode": 200, "body": "CloudForge Lambda ready"}\n'
DEMO_HTTP = """#!/bin/bash
set -eu
dnf install -y nginx
echo 'CloudForge demo endpoint' > /usr/share/nginx/html/index.html
systemctl enable --now nginx
"""


def ref(resource, name, attr="id"):
    return "${" + resource + "." + name + "." + attr + "}"


def build_catalog(config, request_id):
    if not re.fullmatch(r"[a-f0-9]{32}", request_id):
        raise ValueError("Invalid request ID")
    # Ignore only the connection metadata outside the service config.
    fields = InfrastructureCreate.model_fields
    cfg = InfrastructureCreate.model_validate({k:v for k,v in config.items() if k in fields})
    selected = set(cfg.services)
    name = "cf-" + request_id[:20]
    tags = {"Project": cfg.project_name, "ManagedBy": "CloudForge", "RequestId": request_id}
    provider = {"region": cfg.region, "default_tags": [{"tags": tags}]}
    if config.get("role_arn"):
        provider["assume_role"] = [{"role_arn": config["role_arn"], "external_id": config["external_id"]}]
    doc = {"terraform": {"required_version": ">= 1.5.0",
                         "required_providers": {"aws": {"source": "hashicorp/aws", "version": "~> 6.0"}}},
           "provider": {"aws": provider}, "resource": {}, "output": {}}
    resources = doc["resource"]

    def add(kind, label, **attrs):
        resources.setdefault(kind, {})[label] = attrs
        return ref(kind, label)

    def output(label, value):
        doc["output"][label] = {"value": value}

    compute = cfg.include_ec2
    network = compute or "rds" in selected
    public_ids = []
    if network:
        extra = allocate_network(IPv4Network(cfg.vpc_cidr), IPv4Network(cfg.subnet_cidr), selected)
        doc["data"] = {"aws_availability_zones": {"available": {"state": "available"}}}
        vpc = add("aws_vpc", "main", cidr_block=cfg.vpc_cidr, enable_dns_support=True, enable_dns_hostnames=True)
        def subnet(label, cidr, az, public):
            return add("aws_subnet", label, vpc_id=vpc, cidr_block=cidr,
                       availability_zone="${data.aws_availability_zones.available.names[" + str(az) + "]}",
                       map_public_ip_on_launch=public)
        if compute:
            public_ids.append(subnet("public_a", cfg.subnet_cidr, 0, True))
            if "public_b" in extra:
                public_ids.append(subnet("public_b", extra["public_b"], 1, True))
            gateway = add("aws_internet_gateway", "main", vpc_id=vpc)
            rt = add("aws_route_table", "public", vpc_id=vpc, route=[{"cidr_block":"0.0.0.0/0", "gateway_id":gateway}])
            for i, sid in enumerate(public_ids):
                add("aws_route_table_association", "public_" + str(i), subnet_id=sid, route_table_id=rt)
        output("vpc_id", vpc)
    if compute:
        doc["data"]["aws_ssm_parameter"] = {"ami": {"name":"/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"}}
        app_sg = add("aws_security_group", "app", name=name+"-app", description="CloudForge EC2", vpc_id=vpc)
        add("aws_vpc_security_group_egress_rule","app_out",security_group_id=app_sg,cidr_ipv4="0.0.0.0/0",ip_protocol="-1")
        target_arns = []
        if "alb" in selected:
            alb_sg = add("aws_security_group", "alb", name=name+"-alb", description="Public HTTP load balancer", vpc_id=vpc,
                         ingress=[{"from_port":80,"to_port":80,"protocol":"tcp","cidr_blocks":["0.0.0.0/0"]}],
                         egress=[{"from_port":0,"to_port":0,"protocol":"-1","cidr_blocks":["0.0.0.0/0"]}])
            add("aws_vpc_security_group_ingress_rule", "app_from_alb", security_group_id=app_sg,
                referenced_security_group_id=alb_sg, ip_protocol="tcp", from_port=80, to_port=80)
            add("aws_lb","main",name=name+"-lb",internal=False,load_balancer_type="application",
                security_groups=[alb_sg],subnets=public_ids,idle_timeout=cfg.alb_idle_timeout)
            add("aws_lb_target_group","app",name=name+"-tg",port=80,protocol="HTTP",vpc_id=vpc,target_type="instance",
                health_check=[{"path":"/","protocol":"HTTP","matcher":"200-399"}])
            target_arns.append(ref("aws_lb_target_group","app","arn"))
            add("aws_lb_listener","http",load_balancer_arn=ref("aws_lb","main","arn"),port=80,protocol="HTTP",
                default_action=[{"type":"forward","target_group_arn":target_arns[0]}])
            output("load_balancer_dns",ref("aws_lb","main","dns_name"))
        elif cfg.allow_http:
            add("aws_vpc_security_group_ingress_rule","app_http",security_group_id=app_sg,
                cidr_ipv4="0.0.0.0/0",ip_protocol="tcp",from_port=80,to_port=80)
        root={"volume_size":cfg.ebs_size_gb,"volume_type":"gp3","encrypted":True,"delete_on_termination":True}
        ami=ref("data.aws_ssm_parameter","ami","value")
        if "asg" in selected:
            attrs={"name_prefix":name+"-","image_id":ami,"instance_type":cfg.instance_type,
                   "network_interfaces":[{"associate_public_ip_address":True,"security_groups":[app_sg]}],
                   "block_device_mappings":[{"device_name":"/dev/xvda","ebs":[root]}],
                   "metadata_options":[{"http_tokens":"required","http_endpoint":"enabled"}],
                   "tag_specifications":[{"resource_type":"instance","tags":tags},{"resource_type":"volume","tags":tags}]}
            if "alb" in selected:
                attrs["user_data"]=b64encode(DEMO_HTTP.encode()).decode()
            lt=add("aws_launch_template","app",**attrs)
            asg=add("aws_autoscaling_group","app",name=name+"-asg",min_size=cfg.asg_min,max_size=cfg.asg_max,
                    desired_capacity=cfg.asg_min,vpc_zone_identifier=public_ids,target_group_arns=target_arns,
                    health_check_type="ELB" if target_arns else "EC2",health_check_grace_period=300,
                    launch_template=[{"id":lt,"version":ref("aws_launch_template","app","latest_version")}],
                    tag=[{"key":k,"value":v,"propagate_at_launch":True} for k,v in tags.items()],
                    depends_on=["aws_route_table_association.public_"+str(i) for i in range(len(public_ids))])
            add("aws_autoscaling_policy","cpu",name=name+"-cpu",autoscaling_group_name=asg,policy_type="TargetTrackingScaling",
                target_tracking_configuration=[{"predefined_metric_specification":[{"predefined_metric_type":"ASGAverageCPUUtilization"}],"target_value":float(cfg.asg_target_cpu)}])
            output("autoscaling_group",asg)
        else:
            attrs={"ami":ami,"instance_type":cfg.instance_type,"subnet_id":public_ids[0],
                   "associate_public_ip_address":True,"vpc_security_group_ids":[app_sg],
                   "root_block_device":[root],"metadata_options":[{"http_tokens":"required","http_endpoint":"enabled"}],
                   "depends_on":["aws_route_table_association.public_0"]}
            if "alb" in selected:
                attrs["user_data"]=DEMO_HTTP
            instance=add("aws_instance","app",**attrs)
            if target_arns:
                add("aws_lb_target_group_attachment","app",target_group_arn=target_arns[0],target_id=instance,port=80)
            output("instance_id",instance)
            output("instance_public_ip",ref("aws_instance","app","public_ip"))
    if "rds" in selected:
        db_subnets=[subnet("db_a",extra["db_a"],0,False),subnet("db_b",extra["db_b"],1,False)]
        group=add("aws_db_subnet_group","main",name=name+"-db",subnet_ids=db_subnets)
        db_sg=add("aws_security_group","db",name=name+"-db",description="Private RDS",vpc_id=vpc)
        if compute:
            add("aws_vpc_security_group_ingress_rule","db_from_app",security_group_id=db_sg,
                referenced_security_group_id=app_sg,ip_protocol="tcp",from_port=3306,to_port=3306)
        add("aws_db_instance","main",identifier=name+"-db",engine="mysql",instance_class=cfg.rds_instance_class,
            allocated_storage=cfg.rds_storage_gb,storage_type="gp3",storage_encrypted=True,
            username="cfadmin",manage_master_user_password=True,db_subnet_group_name=group,
            vpc_security_group_ids=[db_sg],publicly_accessible=False,multi_az=cfg.rds_multi_az,backup_retention_period=cfg.rds_backup_days,
            auto_minor_version_upgrade=True,skip_final_snapshot=False,final_snapshot_identifier=name+"-final")
        output("database_endpoint",ref("aws_db_instance","main","endpoint"))
    if "s3" in selected:
        bucket=add("aws_s3_bucket","main",bucket=cfg.s3_prefix+"-"+request_id,force_destroy=False)
        add("aws_s3_bucket_public_access_block","main",bucket=bucket,block_public_acls=True,block_public_policy=True,
            ignore_public_acls=True,restrict_public_buckets=True)
        add("aws_s3_bucket_server_side_encryption_configuration","main",bucket=bucket,
            rule=[{"apply_server_side_encryption_by_default":[{"sse_algorithm":"AES256"}]}])
        if cfg.s3_versioning:
            add("aws_s3_bucket_versioning","main",bucket=bucket,versioning_configuration=[{"status":"Enabled"}])
        output("bucket_name",bucket)
    if "dynamodb" in selected:
        capacity = ({"read_capacity":cfg.dynamodb_read_capacity,"write_capacity":cfg.dynamodb_write_capacity}
                    if cfg.dynamodb_billing=="PROVISIONED" else {})
        table=add("aws_dynamodb_table","main",name=name+"-table",billing_mode=cfg.dynamodb_billing,hash_key="id",
                  attribute=[{"name":"id","type":"S"}],point_in_time_recovery=[{"enabled":True}],
                  server_side_encryption=[{"enabled":True}],**capacity)
        output("dynamodb_table",table)
    if "sqs" in selected:
        queue=add("aws_sqs_queue","main",name=name+"-queue"+(".fifo" if cfg.sqs_fifo else ""),sqs_managed_sse_enabled=True,
                  fifo_queue=cfg.sqs_fifo,message_retention_seconds=cfg.sqs_retention_days*86400,
                  visibility_timeout_seconds=cfg.sqs_visibility_seconds,**({"content_based_deduplication":True} if cfg.sqs_fifo else {}))
        output("queue_url",queue)
    if "sns" in selected:
        add("aws_sns_topic","main",name=name+"-topic"+(".fifo" if cfg.sns_fifo else ""),kms_master_key_id="alias/aws/sns",
            fifo_topic=cfg.sns_fifo,**({"content_based_deduplication":True} if cfg.sns_fifo else {}))
        output("topic_arn",ref("aws_sns_topic","main","arn"))
    if "ecr" in selected:
        add("aws_ecr_repository","main",name=name,image_tag_mutability=cfg.ecr_tag_mutability,force_delete=False,
            image_scanning_configuration=[{"scan_on_push":True}],encryption_configuration=[{"encryption_type":"AES256"}])
        output("repository_url",ref("aws_ecr_repository","main","repository_url"))
    if "logs" in selected:
        log=add("aws_cloudwatch_log_group","main",name="/cloudforge/"+name,retention_in_days=cfg.logs_retention_days)
        output("log_group",log)
    if "lambda" in selected:
        fn=name+"-function"
        add("aws_cloudwatch_log_group","lambda",name="/aws/lambda/"+fn,retention_in_days=cfg.logs_retention_days)
        add("aws_iam_role","lambda",name=name+"-lambda",assume_role_policy=json.dumps(
            {"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}))
        add("aws_iam_role_policy","lambda_logs",name="write-function-logs",role=ref("aws_iam_role","lambda"),
            policy="${jsonencode({Version=\"2012-10-17\",Statement=[{Effect=\"Allow\",Action=[\"logs:CreateLogStream\",\"logs:PutLogEvents\"],Resource=\"${aws_cloudwatch_log_group.lambda.arn}:*\"}]})}")
        add("aws_lambda_function","main",function_name=fn,runtime="python3.12",handler="handler.handler",
            filename="${path.module}/lambda.zip",source_code_hash="${filebase64sha256(\"${path.module}/lambda.zip\")}",
            role=ref("aws_iam_role","lambda","arn"),memory_size=cfg.lambda_memory_mb,timeout=cfg.lambda_timeout_seconds,
            depends_on=["aws_iam_role_policy.lambda_logs","aws_cloudwatch_log_group.lambda"])
        output("lambda_name",ref("aws_lambda_function","main","function_name"))
    return doc


def write_catalog(config, request_id, output_dir: Path):
    doc=build_catalog(config,request_id)
    project_dir=output_dir/request_id
    project_dir.mkdir(parents=True,exist_ok=False)
    if "lambda" in config.get("services",[]):
        with ZipFile(project_dir/"lambda.zip","w",ZIP_DEFLATED) as z:
            z.writestr("handler.py",LAMBDA_SOURCE)
    content=json.dumps(doc,indent=2)
    file=project_dir/"main.tf.json"
    file.write_text(content,encoding="utf-8")
    return {"project_dir":str(project_dir),"terraform_file":str(file),"terraform_code":content}
