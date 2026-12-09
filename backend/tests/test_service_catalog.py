import unittest
import tempfile
from pathlib import Path
from zipfile import ZipFile
from pydantic import ValidationError
from app.schemas.infrastructure import InfrastructureCreate
from app.services.catalog_terraform import build_catalog, write_catalog
from app.services.catalog_network import allocate_network
from ipaddress import IPv4Network

ID = "a"*32
BASE = dict(project_name="test-app", region="ap-south-1", instance_type="t3.micro",
            vpc_cidr="10.0.0.0/16", subnet_cidr="10.0.1.0/24", ebs_size_gb=20,
            allow_http=True, include_ec2=True)
ALL = ["s3","rds","alb","asg","lambda","dynamodb","sqs","sns","ecr","logs"]

class CatalogTests(unittest.TestCase):
    def test_all_services(self):
        doc=build_catalog({**BASE,"services":ALL},ID)
        res=doc["resource"]
        for kind in ["aws_s3_bucket","aws_db_instance","aws_lb","aws_autoscaling_group",
                     "aws_lambda_function","aws_dynamodb_table","aws_sqs_queue","aws_sns_topic",
                     "aws_ecr_repository","aws_cloudwatch_log_group"]:
            self.assertIn(kind,res)
        self.assertNotIn("aws_instance",res)
        self.assertEqual(len(res["aws_subnet"]),4)
        self.assertFalse(res["aws_db_instance"]["main"]["publicly_accessible"])
        self.assertTrue(res["aws_db_instance"]["main"]["manage_master_user_password"])
        self.assertNotIn("password",res["aws_db_instance"]["main"])

    def test_standalone(self):
        doc=build_catalog({**BASE,"include_ec2":False,"services":["s3","dynamodb"]},ID)
        self.assertNotIn("aws_instance",doc["resource"])
        self.assertNotIn("aws_vpc",doc["resource"])

    def test_alb_dependencies(self):
        doc=build_catalog({**BASE,"services":["alb"]},ID)
        self.assertIn("aws_lb_target_group_attachment",doc["resource"])
        self.assertIn("app_from_alb",doc["resource"]["aws_vpc_security_group_ingress_rule"])

    def test_invalid_combinations(self):
        for changes in [{"services":["alb"],"include_ec2":False},
                        {"services":["alb"],"allow_http":False},
                        {"services":["s3","s3"]},
                        {"services":["asg"],"asg_min":4,"asg_max":2},
                        {"services":["rds"],"vpc_cidr":"10.0.1.0/24"}]:
            with self.subTest(changes=changes), self.assertRaises(ValidationError):
                InfrastructureCreate.model_validate({**BASE,**changes})

    def test_subnet_nonoverlap(self):
        primary=IPv4Network(BASE["subnet_cidr"])
        vpc=IPv4Network(BASE["vpc_cidr"])
        networks=[primary]+[IPv4Network(x) for x in allocate_network(vpc,primary,ALL).values()]
        self.assertEqual(len(networks),4)
        for i,n in enumerate(networks):
            self.assertTrue(n.subnet_of(vpc))
            self.assertFalse(any(n.overlaps(other) for other in networks[i+1:]))

    def test_custom_settings(self):
        res=build_catalog({**BASE,"services":ALL,"s3_prefix":"demo-storage","s3_versioning":False,
            "rds_instance_class":"db.t3.small","rds_backup_days":14,"rds_multi_az":True,
            "alb_idle_timeout":120,"asg_target_cpu":65,"lambda_memory_mb":256,"lambda_timeout_seconds":30,
            "dynamodb_billing":"PROVISIONED","dynamodb_read_capacity":8,"dynamodb_write_capacity":3,
            "sqs_fifo":True,"sqs_retention_days":7,"sqs_visibility_seconds":60,"sns_fifo":True,
            "ecr_tag_mutability":"MUTABLE","logs_retention_days":14},ID)["resource"]
        self.assertTrue(res["aws_s3_bucket"]["main"]["bucket"].startswith("demo-storage-"))
        self.assertNotIn("aws_s3_bucket_versioning",res)
        self.assertTrue(res["aws_db_instance"]["main"]["multi_az"])
        self.assertEqual(res["aws_db_instance"]["main"]["instance_class"],"db.t3.small")
        self.assertEqual(res["aws_db_instance"]["main"]["backup_retention_period"],14)
        self.assertEqual(res["aws_lb"]["main"]["idle_timeout"],120)
        self.assertEqual(res["aws_autoscaling_policy"]["cpu"]["target_tracking_configuration"][0]["target_value"],65)
        self.assertEqual(res["aws_lambda_function"]["main"]["memory_size"],256)
        self.assertEqual(res["aws_lambda_function"]["main"]["timeout"],30)
        self.assertEqual(res["aws_dynamodb_table"]["main"]["read_capacity"],8)
        self.assertEqual(res["aws_sqs_queue"]["main"]["message_retention_seconds"],604800)
        self.assertTrue(res["aws_sqs_queue"]["main"]["name"].endswith(".fifo"))
        self.assertTrue(res["aws_sns_topic"]["main"]["name"].endswith(".fifo"))
        self.assertEqual(res["aws_ecr_repository"]["main"]["image_tag_mutability"],"MUTABLE")
        self.assertEqual(res["aws_cloudwatch_log_group"]["main"]["retention_in_days"],14)

    def test_lambda_artifact(self):
        with tempfile.TemporaryDirectory() as tmp:
            result=write_catalog({**BASE,"include_ec2":False,"services":["lambda"]},ID,Path(tmp))
            self.assertTrue(Path(result["terraform_file"]).is_file())
            with ZipFile(Path(result["project_dir"])/"lambda.zip") as z:
                self.assertIn("handler.py",z.namelist())

if __name__=="__main__":
    unittest.main()
