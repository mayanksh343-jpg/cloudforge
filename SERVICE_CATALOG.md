# AWS service catalog

CloudForge now generates Terraform for ten additional AWS services. The existing EC2-only generation and budget comparison remain available. In Infrastructure, use Manual configuration to select services, or AI service selection to draft a catalog configuration from requirements. AI output is validated; the user reviews and edits it before generation. The original account-bound saved-plan approval/apply workflow is reused. Catalog stacks use main.tf.json (Terraform JSON syntax), old EC2 stacks use main.tf.

| Service | Supported baseline |
| --- | --- |
| S3 | private encrypted versioned bucket |
| RDS | private single-AZ MySQL db.t3.micro, 20–100 GB gp3, AWS-managed master secret, 7-day backups |
| ALB | public HTTP, two AZs, EC2 target or ASG; sample nginx bootstrap, not an application |
| ASG | launch template, CPU target tracking, 1–5 instances across two AZs |
| Lambda | fixed Python demo handler; local zip, restricted execution log role |
| DynamoDB | on-demand, string id partition key, PITR |
| SQS | encrypted standard queue |
| SNS | encrypted standard topic (no subscriptions) |
| ECR | private immutable repository, scan on push |
| CloudWatch Logs | 30-day log group (no agent/ingestion setup) |

No arbitrary application code or service wiring is inferred. Standalone services do not create EC2/VPC unless needed. RDS creates two private subnets; only EC2 security group can reach MySQL when included. ALB needs explicit public HTTP. ASG replaces standalone EC2. Additional subnets are allocated deterministically and validated. IAM role permissions must be extended for selected services, including tightly scoped IAM role creation/pass role for Lambda, and necessary RDS Secrets Manager permissions. Never grant broad AdministratorAccess to fix errors. Service availability and quotas vary by region/account. 

**Cost warning:** The existing budget comparison is limited to one EC2 and its EBS/public IPv4. Multi-service AI planning explicitly does not estimate prices or enforce budget fit yet. Do not assume these resources fit a budget. ALB, RDS, ASG, logs, storage etc. incur charges; use a sandbox account and review cost before apply. No destroy workflow is added here; preserve state and manually clean up test stacks with approved Terraform destroy procedures. RDS final snapshots, S3 objects/versions and ECR images may require separate cleanup.

Test from backend: python -m unittest discover -s tests -v. From frontend: npm run build. For generated catalog stacks run terraform init -backend=false and terraform validate in the generated directory before planning. Unit tests check document structure and dependency rules, not actual AWS deployment. 

## Manual resource editor
New manual stacks start empty. Add a service from the selector; edit its configuration in the resource editor. ALB/ASG automatically include EC2, and EC2 cannot be removed while these dependencies remain. All editable settings are validated and passed to the Terraform generator. Supported options now include RDS class, storage, backup and Multi-AZ, S3 prefix and versioning, ALB timeout, ASG CPU target, Lambda memory/timeout, DynamoDB capacity, SQS retention/visibility/FIFO, SNS FIFO, ECR tag mutability and log retention. Lambda and standalone log groups share the retention setting. Cost estimation for multi-service stacks is still unavailable. No custom Lambda code or additional service integration is implied.
