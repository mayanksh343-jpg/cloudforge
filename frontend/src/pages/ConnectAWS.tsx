

import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  LockKeyhole,
  RefreshCw,
  Server,
  ShieldCheck,
  ShieldCheckIcon,
  Wallet,
  Eye,
  EyeOff,
} from "lucide-react";

import {
  connectAWS,
  connectAWSAccessKey,
  getAWSConnection,
  verifyAWSConnection,
  disconnectAWS,
  type AWSConnection,
  logoutUser,
} from "../services/api";

type ConnectionMethod = "iam_role" | "access_key";

export default function ConnectAWS() {
  const navigate = useNavigate();

  const [method, setMethod] = useState<ConnectionMethod>("iam_role");

  const [accountId, setAccountId] = useState("");
  const [roleArn, setRoleArn] = useState("");

  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [region, setRegion] = useState("ap-south-1");

  const [showSecret, setShowSecret] = useState(false);

  const [connection, setConnection] = useState<AWSConnection | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [error, setError] = useState("");
  const [verificationMessage, setVerificationMessage] = useState("");
  const [verifiedArn, setVerifiedArn] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getAWSConnection()
      .then((result) => {
        setConnection(result);
        setAccountId(result.aws_account_id);
        setRoleArn(result.role_arn || "");

        setMethod(
          result.connection_type === "access_key"
            ? "access_key"
            : "iam_role"
        );
      })
      .catch((err) => {
        if (err.message !== "No AWS account connected") {
          setError(err.message);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function resetFeedback() {
    setError("");
    setVerificationMessage("");
    setVerifiedArn("");
  }

  async function handleConnectRole(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    resetFeedback();
    setSaving(true);

    try {
      const result = await connectAWS({
        aws_account_id: accountId,
        role_arn: roleArn,
      });

      setConnection(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleConnectAccessKey(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    resetFeedback();
    setSaving(true);

    try {
      const result = await connectAWSAccessKey({
        aws_account_id: accountId,
        access_key_id: accessKeyId.trim(),
        secret_access_key: secretAccessKey,
        region,
      });

      setConnection(result);

      // Clear secrets from the form after successful submission.
      setAccessKeyId("");
      setSecretAccessKey("");
      setVerificationMessage("AWS Access Key connected and verified successfully!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Access Key connection failed"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify() {
    resetFeedback();
    setVerifying(true);

    try {
      const result = await verifyAWSConnection();

      if (!result.success) {
        setVerificationMessage(result.message);
        return;
      }

      setVerificationMessage("AWS account connected and verified successfully!");
      setVerifiedArn(result.arn || "");

      setConnection((previous) =>
        previous
          ? { ...previous, connection_status: "verified" }
          : previous
      );

      navigate("/infrastructure");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "AWS verification failed"
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleCopy() {
    if (!connection?.external_id) return;

    try {
      await navigator.clipboard.writeText(connection.external_id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy External ID. Please copy it manually.");
    }
  }

  function handleLogout() {
    logoutUser();
    navigate("/login");
  }

  async function handleDisconnect() {
  const confirmed = window.confirm(
    "Are you sure you want to disconnect your AWS account?"
  );

  if (!confirmed) return;

  resetFeedback();
  setSaving(true);

  try {
    await disconnectAWS();

    setConnection(null);
    setAccountId("");
    setRoleArn("");
    setAccessKeyId("");
    setSecretAccessKey("");
    setVerifiedArn("");
    setShowSecret(false);

  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to disconnect AWS account"
    );
  } finally {
    setSaving(false);
  }
}

  const navigation = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "AWS Connection", path: "/connect-aws", icon: Cloud },
    { label: "Create Infrastructure", path: "/infrastructure", icon: Server },
    { label: "AWS Resource Inventory", path: "/resources", icon: Boxes },
    { label: "Deployment History", path: "/history", icon: History },
  ];

  if (loading) {
    return <div className="cf-loading">Loading AWS connection...</div>;
  }

  const isVerified = connection?.connection_status === "verified";
  const isAccessKey = connection?.connection_type === "access_key";

  return (
    <div className="cf-dashboard">
      <aside className="cf-sidebar">
        <div className="cf-brand">
          <div className="cf-brand-icon">
            <Cloud size={28} />
          </div>
          <div>
            <h2>CloudForge</h2>
            <span>Cloud infrastructure</span>
          </div>
        </div>

        <div className="cf-nav-heading">WORKSPACE</div>

        <nav className="cf-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/dashboard"}
                className={({ isActive }) =>
                  `cf-nav-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="cf-sidebar-bottom">
          <div className="cf-user-card">
            <div className="cf-avatar">C</div>
            <div className="cf-user-info">
              <strong>CloudForge User</strong>
              <span>AWS Workspace</span>
            </div>
          </div>

          <button className="cf-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="cf-main">
        <header className="cf-topbar">
          <div className="cf-breadcrumb">
            <Cloud size={17} />
            <span>AWS Connection</span>
          </div>

          <div className="cf-workspace">
            <span className="cf-online-dot" />
            <span>CloudForge Workspace</span>
          </div>
        </header>

        <div className="cf-content aws-content">
          <section className="aws-heading">
            <div>
              <div className="cf-eyebrow">
                <ShieldCheck size={15} />
                SECURE CLOUD INTEGRATION
              </div>

              <h1>Connect Your AWS Account</h1>

              <p>
                Connect your AWS account using IAM Role authentication
                or AWS Access Keys.
              </p>
            </div>

            <div className="aws-heading-icon">
              <Cloud size={52} />
            </div>
          </section>

          <section className="aws-steps">
            <div className="aws-step active">
              <div className="aws-step-number">
                <Check size={16} />
              </div>
              <span>Account Details</span>
            </div>

            <div className="aws-step-line" />

            <div className={`aws-step ${connection ? "active" : ""}`}>
              <div className="aws-step-number">2</div>
              <span>Connect Account</span>
            </div>

            <div className="aws-step-line" />

            <div className={`aws-step ${isVerified ? "active" : ""}`}>
              <div className="aws-step-number">3</div>
              <span>Verify Access</span>
            </div>
          </section>

          <div className="aws-layout">
            <section className="aws-main-card">
              <div className="aws-card-heading">
                <div className="aws-card-heading-icon">
                  <KeyRound size={21} />
                </div>

                <div>
                  <h2>AWS Account Configuration</h2>
                  <p>Choose how CloudForge should access your AWS account.</p>
                </div>
              </div>

              {connection ? (
                <div className="aws-connected-content">
                  <div className="aws-connected-banner">
                    <div className="aws-connected-icon">
                      <CheckCircle2 size={23} />
                    </div>

                    <div>
                      <strong>AWS Account Connected</strong>
                      <span>
                        Your account details have been saved successfully.
                      </span>
                    </div>

                    <span className={`aws-status ${isVerified ? "verified" : "pending"}`}>
                      {isVerified ? "Verified" : "Pending Verification"}
                    </span>
                  </div>

                  <div className="aws-field">
                    <label>AWS Account ID</label>
                    <div className="aws-readonly-field">
                      <Wallet size={17} />
                      <span>{connection.aws_account_id}</span>
                    </div>
                  </div>

                  <div className="aws-field">
                    <label>Authentication Method</label>
                    <div className="aws-readonly-field">
                      {isAccessKey ? <KeyRound size={17} /> : <ShieldCheckIcon size={17} />}
                      <span>{isAccessKey ? "AWS Access Key" : "IAM Role"}</span>
                    </div>
                  </div>

                  {isAccessKey ? (
                    <div className="aws-security-note">
                      <LockKeyhole size={19} />
                      <div>
                        <strong>Encrypted AWS credentials</strong>
                        <p>
                          Your Access Key credentials are encrypted before
                          storage. Secret credentials are never returned
                          to the frontend.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="aws-field">
                        <label>IAM Role ARN</label>
                        <div className="aws-readonly-field">
                          <ShieldCheckIcon size={17} />
                          <span className="aws-arn">{connection.role_arn}</span>
                        </div>
                      </div>

                      <div className="aws-field">
                        <label>External ID</label>
                        <div className="aws-external-field">
                          <code>{connection.external_id}</code>
                          <button type="button" onClick={handleCopy}>
                            {copied ? <Check size={16} /> : <Copy size={16} />}
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                        <small>
                          Use this External ID in your AWS IAM role trust
                          relationship.
                        </small>
                      </div>

                      <div className="aws-security-note">
                        <LockKeyhole size={19} />
                        <div>
                          <strong>Secure cross-account access</strong>
                          <p>
                            CloudForge uses AWS STS AssumeRole to obtain
                            temporary credentials.
                          </p>
                        </div>
                      </div>
                    </>
                  )}

                  {verificationMessage && (
                    <div className="aws-feedback">{verificationMessage}</div>
                  )}

                  {verifiedArn && (
                    <div className="aws-verified-identity">
                      <strong>Verified AWS Identity</strong>
                      <code>{verifiedArn}</code>
                    </div>
                  )}

                  {error && <div className="aws-error">{error}</div>}

                  {!isVerified ? (
                    <button
                      className="aws-primary-button"
                      onClick={handleVerify}
                      disabled={verifying}
                    >
                      {verifying ? (
                        <>
                          <RefreshCw size={17} className="aws-spin" />
                          Verifying AWS Account...
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={18} />
                          Verify AWS Connection
                          <ArrowRight size={17} />
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      className="aws-primary-button"
                      onClick={() => navigate("/infrastructure")}
                    >
                      Continue to Infrastructure
                      <ArrowRight size={17} />
                    </button>
                  )}

                  <button
  type="button"
  className="aws-secondary-button"
  onClick={handleDisconnect}
  disabled={saving}
>
  {saving ? "Disconnecting..." : "Disconnect AWS Account"}
</button>
                </div>
              ) : (
                <>
                  <div className="aws-method-selector">
                    <button
                      type="button"
                      className={`aws-method-option ${method === "iam_role" ? "selected" : ""}`}
                      onClick={() => {
                        setMethod("iam_role");
                        resetFeedback();
                      }}
                    >
                      <ShieldCheck size={22} />
                      <span>
                        <strong>IAM Role</strong>
                        <small>Recommended authentication</small>
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`aws-method-option ${method === "access_key" ? "selected" : ""}`}
                      onClick={() => {
                        setMethod("access_key");
                        resetFeedback();
                      }}
                    >
                      <KeyRound size={22} />
                      <span>
                        <strong>Access Keys</strong>
                        <small>Connect using AWS credentials</small>
                      </span>
                    </button>
                  </div>

                  {method === "iam_role" ? (
                    <form onSubmit={handleConnectRole} className="aws-form">
                      <div className="aws-field">
                        <label htmlFor="aws-account">AWS Account ID</label>
                        <input
                          id="aws-account"
                          value={accountId}
                          onChange={(e) => setAccountId(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter your 12-digit AWS Account ID"
                          maxLength={12}
                          pattern="[0-9]{12}"
                          inputMode="numeric"
                          required
                        />
                        <small>Find your account ID in the AWS Management Console.</small>
                      </div>

                      <div className="aws-field">
                        <label htmlFor="aws-role">IAM Role ARN</label>
                        <input
                          id="aws-role"
                          value={roleArn}
                          onChange={(e) => setRoleArn(e.target.value)}
                          placeholder="arn:aws:iam::123456789012:role/CloudForgeRole"
                          required
                        />
                        <small>Enter the ARN of the IAM role created for CloudForge.</small>
                      </div>

                      {error && <div className="aws-error">{error}</div>}

                      <div className="aws-security-note">
                        <LockKeyhole size={19} />
                        <div>
                          <strong>Secure role-based access</strong>
                          <p>
                            CloudForge uses an External ID and AWS STS
                            AssumeRole. Long-term AWS credentials are not
                            stored.
                          </p>
                        </div>
                      </div>

                      <button type="submit" className="aws-primary-button" disabled={saving}>
                        {saving ? (
                          <>
                            <RefreshCw size={17} className="aws-spin" />
                            Connecting...
                          </>
                        ) : (
                          <>
                            <Cloud size={18} />
                            Connect Using IAM Role
                            <ArrowRight size={17} />
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleConnectAccessKey} className="aws-form">
                      <div className="aws-field">
                        <label htmlFor="access-account">AWS Account ID</label>
                        <input
                          id="access-account"
                          value={accountId}
                          onChange={(e) => setAccountId(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter your 12-digit AWS Account ID"
                          maxLength={12}
                          pattern="[0-9]{12}"
                          inputMode="numeric"
                          required
                        />
                      </div>

                      <div className="aws-field">
                        <label htmlFor="access-key">Access Key ID</label>
                        <input
                          id="access-key"
                          value={accessKeyId}
                          onChange={(e) => setAccessKeyId(e.target.value.trim())}
                          placeholder="Enter AWS Access Key ID"
                          autoComplete="off"
                          required
                        />
                      </div>

                      <div className="aws-field">
                        <label htmlFor="secret-key">Secret Access Key</label>
                        <div className="aws-secret-input">
                          <input
                            id="secret-key"
                            type={showSecret ? "text" : "password"}
                            value={secretAccessKey}
                            onChange={(e) => setSecretAccessKey(e.target.value)}
                            placeholder="Enter AWS Secret Access Key"
                            autoComplete="new-password"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecret(!showSecret)}
                            aria-label={showSecret ? "Hide secret" : "Show secret"}
                          >
                            {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                      </div>

                      <div className="aws-field">
                        <label htmlFor="aws-region">AWS Region</label>
                        <select
                          id="aws-region"
                          value={region}
                          onChange={(e) => setRegion(e.target.value)}
                          required
                        >
                          <option value="ap-south-1">Asia Pacific (Mumbai) - ap-south-1</option>
                          <option value="us-east-1">US East (N. Virginia) - us-east-1</option>
                          <option value="us-west-2">US West (Oregon) - us-west-2</option>
                          <option value="eu-west-1">Europe (Ireland) - eu-west-1</option>
                        </select>
                      </div>

                      {error && <div className="aws-error">{error}</div>}

                      <div className="aws-security-note">
                        <LockKeyhole size={19} />
                        <div>
                          <strong>Encrypted credential storage</strong>
                          <p>
                            Credentials are sent to your backend over the
                            connection and encrypted before being stored.
                            Never use your AWS root account credentials.
                          </p>
                        </div>
                      </div>

                      <button type="submit" className="aws-primary-button" disabled={saving}>
                        {saving ? (
                          <>
                            <RefreshCw size={17} className="aws-spin" />
                            Verifying and Connecting...
                          </>
                        ) : (
                          <>
                            <KeyRound size={18} />
                            Connect Using Access Keys
                            <ArrowRight size={17} />
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>

            <aside className="aws-info-column">
              <div className="aws-info-card">
                <div className="aws-info-icon">
                  <ShieldCheck size={23} />
                </div>
                <h3>Secure by Design</h3>
                <p>
                  IAM Role authentication uses temporary credentials.
                  Access Key credentials are encrypted before storage.
                </p>
              </div>

              <div className="aws-info-card">
                <div className="aws-info-icon blue">
                  <Activity size={23} />
                </div>
                <h3>Verify Before Deploying</h3>
                <p>
                  CloudForge verifies AWS identity before allowing you
                  to create infrastructure requests.
                </p>
              </div>

              <div className="aws-help-card">
                <h3>Connection workflow</h3>

                <div className="aws-help-step">
                  <span>01</span>
                  <p>Choose IAM Role or Access Key authentication.</p>
                </div>

                <div className="aws-help-step">
                  <span>02</span>
                  <p>Provide your AWS account connection details.</p>
                </div>

                <div className="aws-help-step">
                  <span>03</span>
                  <p>CloudForge verifies access using AWS STS.</p>
                </div>
              </div>
            </aside>
          </div>

          <footer className="cf-footer">
            CloudForge · AWS Infrastructure Management Platform
          </footer>
        </div>
      </main>
    </div>
  );
}
