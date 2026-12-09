
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  Boxes,
  Server,
  Network,
  ShieldCheck,
  HardDrive,
  Globe,
  CheckCircle2,
  Loader2,
  Layers3,
} from "lucide-react";

import {
  generateInfrastructure,
  generateAIProposal,
  type AIProposal,
  type InfrastructureConfig,
} from "../services/api";

import { History } from "lucide-react";
export default function Infrastructure() {
  const navigate = useNavigate();

  const [config, setConfig] = useState<InfrastructureConfig>({
    project_name: "my-cloud-app",
    region: "ap-south-1",
    instance_type: "t3.micro",
    vpc_cidr: "10.0.0.0/16",
    subnet_cidr: "10.0.1.0/24",
    ebs_size_gb: 20,
    allow_http: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [proposal, setProposal] = useState<AIProposal | null>(null);

  async function handleAI() {
    if (aiLoading || loading || prompt.trim().length < 3) return;
    setAiLoading(true);
    setAiError("");
    setProposal(null);
    try {
      setProposal(await generateAIProposal(prompt.trim()));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI planning failed");
    } finally {
      setAiLoading(false);
    }
  }

  function updateField<K extends keyof InfrastructureConfig>(
    field: K,
    value: InfrastructureConfig[K]
  ) {
    setConfig((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await generateInfrastructure(config);
      navigate(`/infrastructure/${result.request_id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not generate infrastructure"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cf-page">
      <aside className="cf-sidebar">
        <div className="cf-brand">
          <div className="cf-brand-icon">
            <Cloud size={23} />
          </div>
          <div>
            <h2>CloudForge</h2>
            <span>Cloud infrastructure</span>
          </div>
        </div>

        <div className="cf-sidebar-label">WORKSPACE</div>

        <nav className="cf-nav">
          <button
            type="button"
            className="cf-nav-item"
            onClick={() => navigate("/dashboard")}
          >
            <Layers3 size={18} />
            Dashboard
          </button>
           
           <button
  type="button"
  className="cf-nav-item"
  onClick={() => navigate("/resources")}
>
  <Boxes size={18} />
  AWS Resource Inventory
</button>
          <button
            type="button"
            className="cf-nav-item"
            onClick={() => navigate("/connect-aws")}
          >
            <Cloud size={18} />
            AWS Connection
          </button>

          <button type="button" className="cf-nav-item active">
            <Server size={18} />
            Create Infrastructure
          </button>
        </nav>

        <div className="cf-sidebar-bottom">
          <div className="cf-secure-icon">
            <ShieldCheck size={19} />
          </div>
          <strong>Secure provisioning</strong>
          <p>
            Your infrastructure is deployed into your own AWS account
            after approval.
          </p>
        </div>
      </aside>

      <main className="cf-main">
        <header className="cf-topbar">
          <button
            type="button"
            className="cf-back-button"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={17} />
            Dashboard
          </button>

          <div className="cf-topbar-right">
            <span className="cf-connection-dot" />
            AWS workspace
            <span className="cf-avatar">CF</span>
          </div>
        </header>

        <div className="cf-content">
          <div className="cf-page-heading">
            <div>
              <div className="cf-eyebrow">
                <span>INFRASTRUCTURE</span>
                <span className="cf-eyebrow-line" />
                <span>NEW DEPLOYMENT</span>
              </div>

              <h1>Create infrastructure</h1>
              <p>
                Configure your AWS resources. CloudForge will generate
                Terraform code for your review.
              </p>
            </div>

            <div className="cf-step-indicator">
              <span className="cf-step-number">01</span>
              <div>
                <strong>Configuration</strong>
                <small>Step 1 of 3</small>
              </div>
            </div>
          </div>

          <div className="cf-progress">
            <div className="cf-progress-active" />
            <div />
            <div />
          </div>

          <section className="cf-section" style={{ marginBottom: 20 }}>
            <div className="cf-section-heading">
              <div className="cf-section-icon purple"><Layers3 size={19} /></div>
              <div>
                <h2>AI infrastructure planner</h2>
                <p>Describe a single EC2 deployment. Review the suggested settings before generating Terraform.</p>
              </div>
            </div>
            <div className="cf-field">
              <label htmlFor="ai-prompt">Your requirements</label>
              <textarea
                id="ai-prompt"
                rows={4}
                maxLength={2000}
                value={prompt}
                disabled={aiLoading}
                onChange={(e) => { setPrompt(e.target.value); setProposal(null); setAiError(""); }}
                placeholder="Create a t3.small EC2 instance in Mumbai with 30 GB storage and public HTTP."
                style={{ width: "100%", padding: 12, borderRadius: 8, font: "inherit", color: "inherit", background: "transparent", resize: "vertical" }}
              />
              <small>Do not enter credentials. One public-subnet EC2 instance only; AWS charges may apply.</small>
            </div>
            <button type="button" className="cf-back-button" disabled={aiLoading || loading || prompt.trim().length < 3} onClick={handleAI}>
              {aiLoading ? "Generating suggestion..." : "Generate AI suggestion"}
            </button>
            {aiError && <p role="alert" className="cf-error">{aiError}</p>}
            {proposal && (
              <div aria-live="polite" style={{ marginTop: 16 }}>
                <strong>{proposal.status === "ready" ? "Suggested configuration" : "Request not supported"}</strong>
                {proposal.notes.map((note, i) => <p key={i}>{note}</p>)}
                {proposal.config && (
                  <>
                    <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify(proposal.config, null, 2)}</pre>
                    <button type="button" className="cf-back-button" disabled={loading} onClick={() => {
                      if (proposal.config) {
                        setConfig(proposal.config);
                        setProposal(null);
                      }
                    }}>Use these settings</button>
                  </>
                )}
              </div>
            )}
          </section>

          <form onSubmit={handleSubmit}>
            <div className="cf-workspace-grid">
              <div className="cf-form-column">
                <section className="cf-section">
                  <div className="cf-section-heading">
                    <div className="cf-section-icon purple">
                      <Layers3 size={19} />
                    </div>
                    <div>
                      <h2>Project configuration</h2>
                      <p>Give your infrastructure deployment an identity.</p>
                    </div>
                  </div>

                  <div className="cf-field">
                    <label htmlFor="project_name">Project name</label>
                    <input
                      id="project_name"
                      value={config.project_name}
                      onChange={(e) =>
                        updateField("project_name", e.target.value)
                      }
                      placeholder="my-cloud-app"
                      pattern="[a-zA-Z0-9-]+"
                      minLength={3}
                      maxLength={100}
                      required
                    />
                    <small>
                      Use letters, numbers and hyphens only.
                    </small>
                  </div>

                  <div className="cf-field">
                    <label htmlFor="region">AWS region</label>
                    <select
                      id="region"
                      value={config.region}
                      onChange={(e) =>
                        updateField(
                          "region",
                          e.target.value as InfrastructureConfig["region"]
                        )
                      }
                    >
                      <option value="ap-south-1">
                        Asia Pacific (Mumbai) — ap-south-1
                      </option>
                      <option value="us-east-1">
                        US East (N. Virginia) — us-east-1
                      </option>
                      <option value="us-west-2">
                        US West (Oregon) — us-west-2
                      </option>
                    </select>
                    <small>
                      Select the AWS region where resources will be created.
                    </small>
                  </div>
                </section>

                <section className="cf-section">
                  <div className="cf-section-heading">
                    <div className="cf-section-icon blue">
                      <Network size={19} />
                    </div>
                    <div>
                      <h2>Network configuration</h2>
                      <p>Define your virtual private cloud and subnet.</p>
                    </div>
                  </div>

                  <div className="cf-two-columns">
                    <div className="cf-field">
                      <label htmlFor="vpc_cidr">VPC CIDR block</label>
                      <input
                        id="vpc_cidr"
                        value={config.vpc_cidr}
                        onChange={(e) =>
                          updateField("vpc_cidr", e.target.value)
                        }
                        placeholder="10.0.0.0/16"
                        required
                      />
                      <small>Example: 10.0.0.0/16</small>
                    </div>

                    <div className="cf-field">
                      <label htmlFor="subnet_cidr">Subnet CIDR block</label>
                      <input
                        id="subnet_cidr"
                        value={config.subnet_cidr}
                        onChange={(e) =>
                          updateField("subnet_cidr", e.target.value)
                        }
                        placeholder="10.0.1.0/24"
                        required
                      />
                      <small>Must belong to your VPC.</small>
                    </div>
                  </div>

                  <div className="cf-network-note">
                    <ShieldCheck size={17} />
                    <span>
                      CloudForge validates that your subnet belongs to
                      the selected VPC network.
                    </span>
                  </div>
                </section>

                <section className="cf-section">
                  <div className="cf-section-heading">
                    <div className="cf-section-icon orange">
                      <Server size={19} />
                    </div>
                    <div>
                      <h2>Compute configuration</h2>
                      <p>Choose the EC2 instance and storage settings.</p>
                    </div>
                  </div>

                  <div className="cf-field">
                    <label htmlFor="instance_type">EC2 instance type</label>
                    <select
                      id="instance_type"
                      value={config.instance_type}
                      onChange={(e) =>
                        updateField(
                          "instance_type",
                          e.target.value as InfrastructureConfig["instance_type"]
                        )
                      }
                    >
                      <option value="t3.micro">t3.micro — 2 vCPU, 1 GiB RAM</option>
                      <option value="t3.small">t3.small — 2 vCPU, 2 GiB RAM</option>
                      <option value="t3.medium">t3.medium — 2 vCPU, 4 GiB RAM</option>
                    </select>
                  </div>

                  <div className="cf-field">
                    <div className="cf-label-row">
                      <label htmlFor="ebs_size_gb">EBS storage size</label>
                      <span className="cf-value-pill">
                        {config.ebs_size_gb} GB
                      </span>
                    </div>

                    <input
                      id="ebs_size_gb"
                      className="cf-range"
                      type="range"
                      min={8}
                      max={100}
                      step={1}
                      value={config.ebs_size_gb}
                      onChange={(e) =>
                        updateField("ebs_size_gb", Number(e.target.value))
                      }
                    />

                    <div className="cf-range-labels">
                      <span>8 GB</span>
                      <span>100 GB</span>
                    </div>
                    <small>
                      Encrypted gp3 storage will be attached to your EC2 instance.
                    </small>
                  </div>

                  <div className="cf-toggle-row">
                    <div className="cf-toggle-icon">
                      <Globe size={19} />
                    </div>
                    <div className="cf-toggle-copy">
                      <strong>Allow HTTP traffic</strong>
                      <p>
                        Open inbound port 80 to allow public HTTP traffic.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config.allow_http}
                      className={`cf-switch ${config.allow_http ? "on" : ""}`}
                      onClick={() =>
                        updateField("allow_http", !config.allow_http)
                      }
                    >
                      <span />
                    </button>
                  </div>
                </section>

                {error && (
                  <div className="cf-error">
                    <strong>Generation failed</strong>
                    <p>{error}</p>
                  </div>
                )}

                <div className="cf-form-footer">
                  <span>
                    <ShieldCheck size={16} />
                    Review required before deployment
                  </span>

                  <button
                    type="submit"
                    className="cf-generate-button"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 size={18} className="cf-spinner" />
                        Generating...
                      </>
                    ) : (
                      <>
                        Generate infrastructure
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>
              </div>

              <aside className="cf-summary-column">
                <div className="cf-summary-card">
                  <div className="cf-summary-top">
                    <div>
                      <span className="cf-summary-eyebrow">
                        DEPLOYMENT PREVIEW
                      </span>
                      <h2>Resource summary</h2>
                    </div>
                    <span className="cf-preview-icon">
                      <Cloud size={21} />
                    </span>
                  </div>

                  <div className="cf-summary-project">
                    <span>PROJECT</span>
                    <strong>{config.project_name || "Untitled project"}</strong>
                    <small>{config.region}</small>
                  </div>

                  <div className="cf-resource-list">
                    <div className="cf-resource">
                      <div className="cf-resource-icon">
                        <Network size={17} />
                      </div>
                      <div>
                        <strong>Virtual Private Cloud</strong>
                        <small>{config.vpc_cidr}</small>
                      </div>
                      <CheckCircle2 size={16} />
                    </div>

                    <div className="cf-resource">
                      <div className="cf-resource-icon">
                        <Layers3 size={17} />
                      </div>
                      <div>
                        <strong>Public subnet</strong>
                        <small>{config.subnet_cidr}</small>
                      </div>
                      <CheckCircle2 size={16} />
                    </div>

                    <div className="cf-resource">
                      <div className="cf-resource-icon">
                        <Server size={17} />
                      </div>
                      <div>
                        <strong>EC2 instance</strong>
                        <small>{config.instance_type}</small>
                      </div>
                      <CheckCircle2 size={16} />
                    </div>

                    <div className="cf-resource">
                      <div className="cf-resource-icon">
                        <HardDrive size={17} />
                      </div>
                      <div>
                        <strong>Encrypted EBS volume</strong>
                        <small>{config.ebs_size_gb} GB · gp3</small>
                      </div>
                      <CheckCircle2 size={16} />
                    </div>

                    <div className="cf-resource">
                      <div className="cf-resource-icon">
                        <ShieldCheck size={17} />
                      </div>
                      <div>
                        <strong>Security group</strong>
                        <small>
                          {config.allow_http
                            ? "HTTP port 80 enabled"
                            : "No inbound HTTP rule"}
                        </small>
                      </div>
                      <CheckCircle2 size={16} />
                    </div>
                  </div>

                  <div className="cf-summary-total">
                    <span>Resources to configure</span>
                    <strong>5</strong>
                  </div>

                  <div className="cf-summary-notice">
                    <ShieldCheck size={18} />
                    <p>
                      <strong>Safe deployment workflow</strong>
                      Terraform plan will be generated first. You can
                      review and approve it before anything is deployed.
                    </p>
                  </div>
                </div>

                <div className="cf-help-card">
                  <div className="cf-help-icon">
                    <HardDrive size={19} />
                  </div>
                  <div>
                    <strong>Need help with configuration?</strong>
                    <p>
                      Start with the default values if you're testing
                      CloudForge for the first time.
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
