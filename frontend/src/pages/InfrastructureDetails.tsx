
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Cloud,
  Server,
  Network,
  ShieldCheck,
  HardDrive,
  RefreshCw,
  Play,
  CheckCircle2,
  Clock3,
  AlertCircle,
  FileCode2,
  Terminal,
  Loader2,
  Rocket,
  ClipboardCheck,
} from "lucide-react";

import {
  getInfrastructureDetails,
  createInfrastructurePlan,
  approveInfrastructure,
  applyInfrastructure,
  type InfrastructureDetails,
} from "../services/api";

export default function InfrastructureDetailsPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const navigate = useNavigate();

  const [details, setDetails] =
    useState<InfrastructureDetails | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");

  const loadDetails = useCallback(async () => {
    if (!requestId) {
      setError("Infrastructure request ID is missing.");
      setLoading(false);
      return;
    }

    try {
      setError("");
      const result = await getInfrastructureDetails(requestId);
      setDetails(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load infrastructure details."
      );
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  async function handlePlan() {
    if (!requestId) return;

    try {
      setActionLoading("plan");
      setError("");

      await createInfrastructurePlan(requestId);
      await loadDetails();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terraform plan failed."
      );
      await loadDetails();
    } finally {
      setActionLoading("");
    }
  }

  
async function handleApprove() {
  if (!requestId || !details) {
    setError("Infrastructure request details are missing.");
    return;
  }

  if (details.status?.toLowerCase() !== "plan_ready") {
    setError(
      `Cannot approve this request. Current status: ${details.status}`
    );
    return;
  }

  try {
    setActionLoading("approve");
    setError("");

    const result = await approveInfrastructure(requestId);

    console.log("Approval API response:", result);

    await loadDetails();
  } catch (err) {
    console.error("Approval failed:", err);

    setError(
      err instanceof Error
        ? err.message
        : "Approval request failed. Check the backend."
    );

    await loadDetails();
  } finally {
    setActionLoading("");
  }
}


  async function handleApply() {
    if (!requestId) return;

    const confirmed = window.confirm(
      "Are you sure you want to deploy these resources into your AWS account? This may create billable AWS resources."
    );

    if (!confirmed) return;

    try {
      setActionLoading("apply");
      setError("");

      await applyInfrastructure(requestId);
      await loadDetails();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Infrastructure deployment failed."
      );
      await loadDetails();
    } finally {
      setActionLoading("");
    }
  }

  if (loading) {
    return (
      <div className="id-loading">
        <Loader2 className="id-spinner" size={28} />
        <p>Loading infrastructure details...</p>
      </div>
    );
  }

  if (!details) {
    return (
      <div className="id-loading">
        <AlertCircle size={30} />
        <h2>Unable to load request</h2>
        <p>{error || "Infrastructure request not found."}</p>
        <button onClick={() => navigate("/infrastructure")}>
          Back to infrastructure
        </button>
      </div>
    );
  }

  const status = details.status?.toLowerCase() || "unknown";

  const statusInfo: Record<
    string,
    { label: string; className: string }
  > = {
    pending_review: { label: "Pending plan", className: "pending" },
    plan_ready: { label: "Plan ready", className: "ready" },
    plan_failed: { label: "Plan failed", className: "failed" },
    approved: { label: "Approved", className: "approved" },
    applying: { label: "Deploying", className: "running" },
    applied: { label: "Deployed", className: "success" },
    apply_failed: { label: "Deployment failed", className: "failed" },
  };

  const currentStatus = statusInfo[status] || {
    label: details.status,
    className: "pending",
  };

  const isBusy = Boolean(actionLoading);

  return (
    <div className="id-page">
      <aside className="id-sidebar">
        <div className="id-brand">
          <div className="id-brand-icon">
            <Cloud size={23} />
          </div>
          <div>
            <strong>CloudForge</strong>
            <small>Cloud infrastructure</small>
          </div>
        </div>

        <span className="id-nav-label">WORKSPACE</span>

        <button
          className="id-nav-item"
          onClick={() => navigate("/dashboard")}
        >
          <ClipboardCheck size={18} />
          Dashboard
        </button>

        <button
          className="id-nav-item"
          onClick={() => navigate("/connect-aws")}
        >
          <Cloud size={18} />
          AWS Connection
        </button>

        <button
          className="id-nav-item active"
          onClick={() => navigate("/infrastructure")}
        >
          <Server size={18} />
          Infrastructure
        </button>

        <div className="id-sidebar-bottom">
          <ShieldCheck size={21} />
          <strong>Approval protected</strong>
          <p>Resources are not deployed until you approve the Terraform plan.</p>
        </div>
      </aside>

      <main className="id-main">
        <header className="id-topbar">
          <Link to="/infrastructure" className="id-back-link">
            <ArrowLeft size={16} />
            All infrastructure
          </Link>

          <div className="id-topbar-right">
            <span className="id-online-dot" />
            CloudForge workspace
            <span className="id-avatar">CF</span>
          </div>
        </header>

        <div className="id-content">
          <div className="id-heading">
            <div>
              <div className="id-eyebrow">DEPLOYMENT WORKSPACE</div>
              <h1>{details.project_name}</h1>
              <p>
                Review your generated infrastructure and manage its
                deployment lifecycle.
              </p>
            </div>

            <span className={`id-status ${currentStatus.className}`}>
              <span />
              {currentStatus.label}
            </span>
          </div>

          <div className="id-meta-grid">
            <div className="id-meta-card">
              <span>REQUEST ID</span>
              <strong>{details.request_id}</strong>
            </div>
            <div className="id-meta-card">
              <span>AWS REGION</span>
              <strong>{details.region}</strong>
            </div>
            <div className="id-meta-card">
              <span>CREATED</span>
              <strong>
                {details.created_at
                  ? new Date(details.created_at).toLocaleString()
                  : "Not available"}
              </strong>
            </div>
          </div>

          <section className="id-workflow-card">
            <div className="id-card-heading">
              <div>
                <h2>Deployment workflow</h2>
                <p>Follow each stage before deploying to AWS.</p>
              </div>
              <RefreshCw
                size={17}
                className="id-refresh"
                onClick={loadDetails}
              />
            </div>

            <div className="id-workflow">
              <div className="id-workflow-step completed">
                <div className="id-workflow-icon">
                  <CheckCircle2 size={19} />
                </div>
                <div>
                  <strong>Configuration generated</strong>
                  <small>Terraform files created</small>
                </div>
              </div>

              <div className={`id-workflow-step ${
                ["plan_ready", "approved", "applying", "applied"].includes(status)
                  ? "completed"
                  : status === "plan_failed"
                    ? "failed"
                    : "current"
              }`}>
                <div className="id-workflow-icon">
                  {status === "plan_failed" ? (
                    <AlertCircle size={19} />
                  ) : ["plan_ready", "approved", "applying", "applied"].includes(status) ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <Clock3 size={19} />
                  )}
                </div>
                <div>
                  <strong>Terraform plan</strong>
                  <small>Preview proposed AWS changes</small>
                </div>
              </div>

              <div className={`id-workflow-step ${
                ["approved", "applying", "applied"].includes(status)
                  ? "completed"
                  : "current"
              }`}>
                <div className="id-workflow-icon">
                  {["approved", "applying", "applied"].includes(status) ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <ClipboardCheck size={19} />
                  )}
                </div>
                <div>
                  <strong>Approval</strong>
                  <small>Review and authorize the plan</small>
                </div>
              </div>

              <div className={`id-workflow-step ${
                status === "applied"
                  ? "completed"
                  : status === "applying"
                    ? "current"
                    : ""
              }`}>
                <div className="id-workflow-icon">
                  {status === "applied" ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <Rocket size={19} />
                  )}
                </div>
                <div>
                  <strong>Apply infrastructure</strong>
                  <small>Create resources in your AWS account</small>
                </div>
              </div>
            </div>
          </section>

          <div className="id-details-grid">
            <div className="id-left-column">
              <section className="id-panel">
                <div className="id-panel-heading">
                  <div className="id-panel-icon">
                    <Server size={18} />
                  </div>
                  <div>
                    <h2>Resource configuration</h2>
                    <p>Selected infrastructure specifications</p>
                  </div>
                </div>

                {(details.config.services?.length??0)>0&&<div className="catalog-summary"><strong>Additional AWS services</strong><ul>{details.config.services?.map(s=><li key={s}>{s.toUpperCase()}</li>)}</ul></div>}
                <div className="id-resource-grid">
                  <div className="id-resource-item">
                    <Network size={18} />
                    <span>VPC CIDR</span>
                    <strong>{details.config.vpc_cidr}</strong>
                  </div>

                  <div className="id-resource-item">
                    <Network size={18} />
                    <span>Subnet CIDR</span>
                    <strong>{details.config.subnet_cidr}</strong>
                  </div>

                  <div className="id-resource-item">
                    <Server size={18} />
                    <span>EC2 compute</span>
                    <strong>{details.config.include_ec2===false?"Not selected":details.config.services?.includes("asg")?"Auto Scaling · "+details.config.instance_type:details.config.instance_type}</strong>
                  </div>

                  <div className="id-resource-item">
                    <HardDrive size={18} />
                    <span>EBS storage</span>
                    <strong>{details.config.include_ec2===false?"Not applicable":details.config.ebs_size_gb+" GB · gp3"}</strong>
                  </div>

                  <div className="id-resource-item">
                    <ShieldCheck size={18} />
                    <span>HTTP access</span>
                    <strong>
                      {details.config.include_ec2===false?"Not applicable":details.config.allow_http ? "Enabled" : "Disabled"}
                    </strong>
                  </div>
                </div>
              </section>

              <section className="id-panel">
                <div className="id-panel-heading">
                  <div className="id-panel-icon">
                    <FileCode2 size={18} />
                  </div>
                  <div>
                    <h2>Generated Terraform</h2>
                    <p>Infrastructure as Code generated by CloudForge</p>
                  </div>
                </div>

                <pre className="id-code">
                  <code>{details.terraform_code}</code>
                </pre>
              </section>

              <section className="id-panel">
                <div className="id-panel-heading">
                  <div className="id-panel-icon terminal">
                    <Terminal size={18} />
                  </div>
                  <div>
                    <h2>Terraform plan output</h2>
                    <p>Execution logs from Terraform</p>
                  </div>
                </div>

                <pre className="id-terminal">
                  {details.plan_output ||
                    "No Terraform plan has been generated yet.\n\nRun Terraform Plan to preview the proposed AWS changes."}
                </pre>
              </section>
            </div>

            <aside className="id-right-column">
              <section className="id-action-card">
                <span className="id-action-eyebrow">ACTIONS</span>
                <h2>Manage deployment</h2>
                <p>
                  Execute each action in order. Review the plan carefully
                  before approving or deploying.
                </p>

                <button
                  className="id-action-button primary"
                  onClick={handlePlan}
                  disabled={isBusy || !["pending_review", "plan_failed"].includes(status)}
                >
                  {actionLoading === "plan" ? (
                    <Loader2 size={17} className="id-spinner" />
                  ) : (
                    <Play size={17} />
                  )}
                  {actionLoading === "plan" ? "Running plan..." : "Run Terraform Plan"}
                </button>

               
<button
  className="id-action-button secondary"
  onClick={handleApprove}
  disabled={
    isBusy ||
    details.status?.toLowerCase() !== "plan_ready"
  }
>
  {actionLoading === "approve" ? (
    <Loader2 size={17} className="id-spinner" />
  ) : (
    <ShieldCheck size={17} />
  )}

  {actionLoading === "approve"
    ? "Approving..."
    : details.status?.toLowerCase() === "approved"
      ? "Plan Approved"
      : "Approve Plan"}
</button>


                <button
                  className="id-action-button deploy"
                  onClick={handleApply}
                  disabled={isBusy || status !== "approved"}
                >
                  {actionLoading === "apply" ? (
                    <Loader2 size={17} className="id-spinner" />
                  ) : (
                    <Rocket size={17} />
                  )}
                  {actionLoading === "apply" ? "Deploying..." : "Apply Infrastructure"}
                </button>

                <div className="id-action-warning">
                  <AlertCircle size={17} />
                  <p>
                    Applying creates real AWS resources and may incur
                    charges. Check your plan before proceeding.
                  </p>
                </div>
              </section>

              <section className="id-info-card">
                <ShieldCheck size={21} />
                <strong>Approval gate</strong>
                <p>
                  Apply is enabled only after a successful plan and
                  explicit approval.
                </p>
              </section>

              {status === "applied" && (
                <section className="id-success-card">
                  <CheckCircle2 size={22} />
                  <strong>Deployment completed</strong>
                  <p>
                    Terraform reports that the infrastructure has been
                    applied successfully.
                  </p>
                </section>
              )}
            </aside>
          </div>

          {error && (
            <div className="id-error">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
