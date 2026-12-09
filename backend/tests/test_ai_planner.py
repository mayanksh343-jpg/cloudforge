import json
import unittest
from unittest.mock import patch, MagicMock
from urllib.error import URLError

from pydantic import ValidationError
from app.schemas.ai import AIProposal
from app.services.ai_service import propose_infrastructure, PlannerUnavailable, InvalidProposal


def sample():
    return {
        "status": "ready",
        "config": {
            "project_name": "web-app", "region": "ap-south-1",
            "instance_type": "t3.small", "vpc_cidr": "10.0.0.0/16",
            "subnet_cidr": "10.0.1.0/24", "ebs_size_gb": 30,
            "allow_http": False,
        },
        "notes": ["Public IP; AWS charges may apply."],
    }


class PlannerTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(AIProposal.model_validate(sample()).config.ebs_size_gb, 30)

    def test_unsupported(self):
        proposal = AIProposal.model_validate({"status": "unsupported", "config": None, "notes": ["RDS unsupported"]})
        self.assertIsNone(proposal.config)

    def test_rejects_invalid_configurations(self):
        for field, value in [
            ("region", "invalid"), ("instance_type", "m5.large"),
            ("ebs_size_gb", 500), ("allow_http", "false"),
            ("subnet_cidr", "192.168.1.0/24"), ("vpc_cidr", "10.0.0.0/8"),
            ("vpc_cidr", "2001:db8::/32"), ("terraform_code", "anything"),
        ]:
            with self.subTest(field=field):
                data = sample()
                data["config"][field] = value
                with self.assertRaises(ValidationError):
                    AIProposal.model_validate(data)

    def test_rejects_inconsistent_status(self):
        data = sample()
        data["status"] = "unsupported"
        with self.assertRaises(ValidationError):
            AIProposal.model_validate(data)

    @patch("app.services.ai_service.build_opener")
    def test_ollama_request_and_response(self, opener):
        response = MagicMock()
        response.read.return_value = json.dumps({"message": {"content": json.dumps(sample())}}).encode()
        opener.return_value.open.return_value.__enter__.return_value = response
        result = propose_infrastructure("Create a small EC2 instance")
        self.assertEqual(result.status, "ready")
        request = opener.return_value.open.call_args.args[0]
        self.assertEqual(request.full_url, "http://127.0.0.1:11434/api/chat")
        payload = json.loads(request.data)
        self.assertFalse(payload["stream"])
        self.assertEqual(payload["messages"][1]["content"], "Create a small EC2 instance")

    @patch("app.services.ai_service.build_opener")
    def test_unavailable(self, opener):
        opener.return_value.open.side_effect = URLError("offline")
        with self.assertRaises(PlannerUnavailable):
            propose_infrastructure("Create EC2")

    @patch("app.services.ai_service.build_opener")
    def test_invalid_response(self, opener):
        opener.return_value.open.return_value.__enter__.return_value.read.return_value = b"not json"
        with self.assertRaises(InvalidProposal):
            propose_infrastructure("Create EC2")


if __name__ == "__main__":
    unittest.main()
