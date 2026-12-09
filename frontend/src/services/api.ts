
const API_URL = "http://127.0.0.1:8000";

export async function registerUser(data: {
  name: string;
  email: string;
  password: string;
}) {
  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Registration failed");
  }

  return result;
}

export async function loginUser(data: {
  email: string;
  password: string;
}) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Login failed");
  }

  localStorage.setItem("access_token", result.access_token);
  return result;
}

export async function getProfile() {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_URL}/api/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Authentication failed");
  }

  return response.json();
}

export function logoutUser() {
  localStorage.removeItem("access_token");
}


export interface AWSConnection {
  id: number;
  aws_account_id: string;
  connection_type: "iam_role" | "access_key";
  role_arn?: string | null;
  external_id?: string | null;
  connection_status: string;
}

export async function connectAWS(data: {
  aws_account_id: string;
  role_arn: string;
}): Promise<AWSConnection> {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_URL}/api/aws/connect`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "AWS connection failed");
  }

  return result;
}

export async function getAWSConnection(): Promise<AWSConnection> {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_URL}/api/aws/connection`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "Unable to fetch AWS connection");
  }

  return result;
}


export interface AWSVerificationResponse {
  success: boolean;
  account_id?: string;
  arn?: string;
  message: string;
}

export async function verifyAWSConnection(): Promise<AWSVerificationResponse> {
  const token = localStorage.getItem("access_token");

  const response = await fetch(
    `${API_URL}/api/aws/verify`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "AWS verification failed");
  }

  return result;
}


export interface InfrastructureDetails {
  request_id: string;
  project_name: string;
  region: string;
  config: InfrastructureConfig;
  terraform_code: string;
  plan_output: string | null;
  status: string;
  created_at: string | null;
  updated_at: string | null;
}

function getAuthHeaders() {
  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function getInfrastructureDetails(
  requestId: string
): Promise<InfrastructureDetails> {
  const response = await fetch(
    `${API_URL}/api/infrastructure/${requestId}`,
    {
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Could not fetch infrastructure details");
  }

  return data;
}

export async function createInfrastructurePlan(requestId: string) {
  const response = await fetch(
    `${API_URL}/api/infrastructure/${requestId}/plan`,
    {
      method: "POST",
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Terraform plan failed");
  }

  return data;
}

export async function approveInfrastructure(requestId: string) {
  const response = await fetch(
    `${API_URL}/api/infrastructure/${requestId}/approve`,
    {
      method: "POST",
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Approval failed");
  }

  return data;
}

export async function applyInfrastructure(requestId: string) {
  const response = await fetch(
    `${API_URL}/api/infrastructure/${requestId}/apply`,
    {
      method: "POST",
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Infrastructure deployment failed");
  }

  return data;
}


export type ServiceName = "s3" | "rds" | "alb" | "asg" | "lambda" | "dynamodb" | "sqs" | "sns" | "ecr" | "logs";

export interface InfrastructureConfig {
  project_name: string;
  region: "ap-south-1" | "us-east-1" | "us-west-2";
  instance_type: "t3.micro" | "t3.small" | "t3.medium";
  vpc_cidr: string;
  subnet_cidr: string;
  ebs_size_gb: number;
  allow_http: boolean;
  include_ec2?: boolean;
  services?: ServiceName[];
  rds_storage_gb?: number;
  asg_min?: number;
  asg_max?: number;
  asg_target_cpu?: number;
  alb_idle_timeout?: number;
  rds_instance_class?: "db.t3.micro" | "db.t3.small" | "db.t3.medium";
  rds_backup_days?: number;
  rds_multi_az?: boolean;
  s3_prefix?: string;
  s3_versioning?: boolean;
  lambda_memory_mb?: number;
  lambda_timeout_seconds?: number;
  dynamodb_billing?: "PAY_PER_REQUEST" | "PROVISIONED";
  dynamodb_read_capacity?: number;
  dynamodb_write_capacity?: number;
  sqs_retention_days?: number;
  sqs_visibility_seconds?: number;
  sqs_fifo?: boolean;
  sns_fifo?: boolean;
  ecr_tag_mutability?: "IMMUTABLE" | "MUTABLE";
  logs_retention_days?: number;
}

export interface InfrastructureResponse {
  request_id: string;
  project_name: string;
  region: string;
  status: string;
  terraform_code: string;
}

export async function generateInfrastructure(
  config: InfrastructureConfig
): Promise<InfrastructureResponse> {
  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  const response = await fetch(
    `${API_URL}/api/infrastructure/generate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(config),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string" ? data.detail : Array.isArray(data.detail) ? data.detail.map((item: {msg?:string})=>item.msg||"Invalid configuration").join("; ") : "Infrastructure generation failed"
    );
  }

  return data;
}


export interface InfrastructureHistoryItem {
  request_id: string;
  project_name: string;
  region: string;
  status: string;
  created_at: string | null;
}

export async function getInfrastructureHistory(): Promise<InfrastructureHistoryItem[]> {
  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new Error("Please log in again.");
  }

  const response = await fetch(
    `${API_URL}/api/infrastructure/history`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Failed to fetch deployment history");
  }

  return data;
}


// ===============================
// AWS RESOURCE INVENTORY
// ===============================

export interface AWSResource {
  service: string;
  resource_type: string;
  name: string;
  resource_id: string;
  region: string;
  status: string;
}

export interface AWSResourceInventory {
  success: boolean;
  message: string;
  account_id: string;
  region_scanned: string;
  total_resources: number;
  resources: AWSResource[];
}

export async function getAWSResources(
  region: string = "ap-south-1"
): Promise<AWSResourceInventory> {

  const response = await fetch(
    `${API_URL}/api/aws/resources?region=${encodeURIComponent(region)}`,
    {
      method: "GET",
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || "Failed to scan AWS resources"
    );
  }

  return data;
}

export interface AWSConnection {
  id: number;
  aws_account_id: string;
  connection_type: "iam_role" | "access_key";
  role_arn?: string | null;
  external_id?: string | null;
  connection_status: string;
}

export async function connectAWSAccessKey(data: {
  aws_account_id: string;
  access_key_id: string;
  secret_access_key: string;
  region: string;
}): Promise<AWSConnection> {
  const response = await fetch(`${API_URL}/api/aws/connect-access-key`, {
    method: "POST",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || "AWS Access Key connection failed");
  }

  return result;
}

export async function disconnectAWS(): Promise<{ 
  success: boolean;
  message: string;
}> {
  const response = await fetch(
    `${API_URL}/api/aws/disconnect`,
    {
      method: "DELETE",
      headers: getAuthHeaders(),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "AWS disconnection failed");
  }

  return data;
}

export interface AWSAutomaticSetupResponse {
  success: boolean;
  message: string;
  connection: AWSConnection;
  setup_url: string;
}

export async function connectAWSAutomatic(data: {
  aws_account_id: string;
  region: string;
}): Promise<AWSAutomaticSetupResponse> {
  const response = await fetch(
    `${API_URL}/api/aws/connect-automatic`,
    {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.detail || "Automatic AWS setup failed"
    );
  }

  return result;
}

export interface AIProposal {
  status: "ready" | "unsupported";
  config: InfrastructureConfig | null;
  notes: string[];
}

export async function generateAIProposal(prompt: string): Promise<AIProposal> {
  const response = await fetch(`${API_URL}/api/ai/generate`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ prompt }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "AI planning failed");
  }
  return data;
}


export type BudgetPreference = "cost" | "balanced" | "capacity";
export interface BudgetOption {
  label: string;
  config: InfrastructureConfig;
  vcpu: number;
  memory_gib: number;
  cost: { compute_usd: number; storage_usd: number; public_ipv4_usd: number; total_usd: number };
  within_budget: boolean;
  budget_difference_usd: number;
  recommended: boolean;
}
export interface BudgetResult {
  status: "ready" | "over_budget" | "unsupported";
  monthly_budget_usd: number;
  preference: BudgetPreference;
  pricing_source: string | null;
  pricing_as_of: string | null;
  monthly_hours: number;
  minimum_estimated_cost_usd: number | null;
  notes: string[];
  options: BudgetOption[];
}
export async function generateBudgetPlan(prompt: string, monthly_budget_usd: number, preference: BudgetPreference): Promise<BudgetResult> {
  const response = await fetch(`${API_URL}/api/ai/budget-plan`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ prompt, monthly_budget_usd, preference }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Budget planning failed");
  return data;
}


export interface CatalogProposal {
  status: "ready" | "unsupported";
  config: InfrastructureConfig | null;
  notes: string[];
}
export async function generateServicePlan(prompt: string): Promise<CatalogProposal> {
  const response = await fetch(`${API_URL}/api/ai/service-plan`, {
    method: "POST", headers: getAuthHeaders(), body: JSON.stringify({prompt}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Service planning failed");
  return data;
}
