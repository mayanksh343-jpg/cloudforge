import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Cloud, Server, Boxes, History, ShieldCheck, Sparkles, Layers, CheckCircle2 } from "lucide-react";
import { getAWSConnection, getInfrastructureHistory, getProfile, type InfrastructureHistoryItem } from "../services/api";

export default function Dashboard() {
  const [name, setName] = useState("");
  const [connection, setConnection] = useState<"loading" | "verified" | "pending" | "unavailable">("loading");
  const [history, setHistory] = useState<InfrastructureHistoryItem[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getProfile().then((p) => { if (active) setName(p.name); }).catch(() => {});
    getAWSConnection().then((c) => { if (active) setConnection(c.connection_status === "verified" ? "verified" : "pending"); }).catch(() => { if (active) setConnection("unavailable"); });
    getInfrastructureHistory().then((h) => { if (active) setHistory(h); }).catch(() => { if (active) setHistoryFailed(true); });
    return () => { active = false; };
  }, []);

  const applied = history?.filter((h) => h.status === "applied").length;
  const pending = history?.filter((h) => ["pending_review", "plan_ready", "approved", "applying"].includes(h.status)).length;
  const statusLabel = { loading: "Checking", verified: "Verified", pending: "Pending verification", unavailable: "Check connection" }[connection];
  const actions = [
    { icon: Cloud, title: "Connect AWS", copy: "Manage your account and authentication.", to: "/connect-aws" },
    { icon: Server, title: "Build infrastructure", copy: "Configure EC2, networks and storage.", to: "/infrastructure" },
    { icon: Boxes, title: "Explore resources", copy: "Inspect your AWS resource inventory.", to: "/resources" },
    { icon: History, title: "Deployment history", copy: "Track plans and deployment outcomes.", to: "/history" },
  ];
  return (
    <div className="forge-dashboard">
      <div className="forge-page-intro"><div><div className="forge-kicker">CLOUD OPERATIONS / OVERVIEW</div><h1>{name ? `Welcome back, ${name.split(" ")[0]}` : "Workspace overview"}</h1><p>Manage your cloud infrastructure from a single workspace.</p></div><Link className="forge-outline" to="/history">View deployments <ArrowUpRight size={16} /></Link></div>
      <section className="forge-hero">
        <div className="forge-hero-copy"><span className="forge-hero-tag"><Sparkles size={15} /> AI INFRASTRUCTURE PLANNER</span><h2>From an idea to<br />infrastructure.</h2><p>Describe your AWS requirements in plain language, review the suggested configuration and generate Terraform with confidence.</p><Link to="/infrastructure" className="forge-hero-action">Start building <ArrowRight size={18} /></Link></div>
        <div className="forge-hero-art" aria-hidden="true"><div className="forge-orbit orbit-one" /><div className="forge-orbit orbit-two" /><div className="forge-art-node art-cloud"><Cloud size={38} /></div><div className="forge-art-node art-server"><Server size={24} /></div><div className="forge-art-node art-shield"><ShieldCheck size={24} /></div><div className="forge-art-node art-layers"><Layers size={24} /></div><span className="forge-art-label">DESCRIBE → PLAN → APPROVE</span></div>
      </section>
      <section className="forge-metrics" aria-label="Workspace metrics">
        <Link to="/connect-aws" className="forge-metric"><Cloud size={20} /><span>AWS connection</span><strong className="forge-metric-status">{statusLabel}</strong><small>Account authentication</small></Link>
        <Link to="/history" className="forge-metric"><Layers size={20} /><span>Total requests</span><strong>{history?.length ?? "—"}</strong><small>Infrastructure requests</small></Link>
        <Link to="/history" className="forge-metric"><CheckCircle2 size={20} /><span>Applied</span><strong>{applied ?? "—"}</strong><small>Successful deployments</small></Link>
        <Link to="/history" className="forge-metric"><History size={20} /><span>In progress</span><strong>{pending ?? "—"}</strong><small>Awaiting or undergoing deployment</small></Link>
      </section>
      {historyFailed && <p className="forge-muted" role="status">Deployment history is unavailable. Open History to retry.</p>}
      <section className="forge-section"><div className="forge-section-title"><div><h2>Quick actions</h2><p>Everything you need to manage your cloud.</p></div></div><div className="forge-actions-grid">{actions.map(({ icon: Icon, title, copy, to }) => <Link key={to} to={to} className="forge-action-card"><span className="forge-action-icon"><Icon size={22} /></span><ArrowUpRight className="forge-action-arrow" size={17} /><h3>{title}</h3><p>{copy}</p></Link>)}</div></section>
      <section className="forge-section forge-recent"><div className="forge-section-title"><div><h2>Recent deployments</h2><p>Your latest infrastructure requests.</p></div><Link to="/history" className="forge-text-link">View all <ArrowRight size={15} /></Link></div>
        {history === null ? <p className="forge-empty">{historyFailed ? "Unable to load requests." : "Loading requests…"}</p> : history.length === 0 ? <p className="forge-empty">No deployments yet. Create your first infrastructure request to get started.</p> : <div className="forge-recent-list">{[...history].sort((a,b) => (b.created_at || "").localeCompare(a.created_at || "")).slice(0,5).map((h) => <Link key={h.request_id} to={`/infrastructure/${h.request_id}`} className="forge-recent-row"><span className="forge-action-icon"><Server size={18} /></span><div><strong>{h.project_name}</strong><small>{h.region}</small></div><span className={`forge-status forge-status-${h.status}`}>{h.status.replace(/_/g, " ")}</span><ArrowUpRight size={16} /></Link>)}</div>}
      </section>
    </div>
  );
}
