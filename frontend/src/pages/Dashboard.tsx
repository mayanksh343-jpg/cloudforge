import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Cloud, Server, Boxes, History, Sparkles, Plus, ShieldCheck, Terminal } from "lucide-react";
import { getAWSConnection, getInfrastructureHistory, type InfrastructureHistoryItem } from "../services/api";

const examples = ["A small web server in Mumbai", "t3.medium with 50 GB storage", "EC2 in Virginia without HTTP"];
const pendingStatuses = ["pending_review", "plan_ready", "approved", "applying"];
const statusText: Record<string,string> = { pending_review: "Pending plan", plan_ready: "Plan ready", approved: "Approved", applying: "Deploying", applied: "Deployed", plan_failed: "Plan failed", apply_failed: "Deploy failed" };

export default function Dashboard() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [connection, setConnection] = useState<"loading"|"verified"|"pending"|"unavailable">("loading");
  const [history, setHistory] = useState<InfrastructureHistoryItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getAWSConnection().then(c => { if (active) setConnection(c.connection_status === "verified" ? "verified" : "pending"); }).catch(() => { if (active) setConnection("unavailable"); });
    getInfrastructureHistory().then(h => { if (active) setHistory(h); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const counts = [
    { label: "Total requests", value: history?.length, icon: History },
    { label: "Deployed", value: history?.filter(h => h.status === "applied").length, icon: Server },
    { label: "In progress", value: history?.filter(h => pendingStatuses.includes(h.status)).length, icon: Terminal },
    { label: "Failed", value: history?.filter(h => ["plan_failed","apply_failed"].includes(h.status)).length, icon: ShieldCheck },
  ];
  const connectionLabel = { loading: "Checking connection", verified: "AWS connected", pending: "Verification required", unavailable: "Check AWS connection" }[connection];
  return <div className="studio-page">
    <div className="studio-title"><div><h1>Overview</h1><p>Manage your infrastructure, deployments and cloud account.</p></div><Link className={`studio-connection ${connection === "verified" ? "verified" : ""}`} to="/connect-aws"><span className="studio-dot"/>{connectionLabel}<ArrowUpRight size={14}/></Link></div>
    <div className="studio-metrics">{counts.map(({label,value,icon:Icon})=><Link to="/history" key={label} className="studio-metric"><div><span>{label}</span><Icon size={16}/></div><strong>{value ?? "—"}</strong></Link>)}</div>
    <div className="studio-dashboard-grid">
      <section className="studio-panel studio-composer"><div className="studio-panel-head"><div className="studio-ai-label"><Sparkles size={17}/> Infrastructure copilot</div><span className="studio-chip">LOCAL AI</span></div><h2>What would you like to build?</h2><p>Describe an EC2 deployment. CloudForge turns your requirements into an editable configuration.</p><form onSubmit={e=>{e.preventDefault();if(prompt.trim().length>=3)navigate("/infrastructure",{state:{prompt:prompt.trim()}});}}><div className="studio-prompt"><textarea aria-label="Infrastructure requirements" maxLength={2000} rows={3} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Deploy a t3.small instance in Mumbai with 30 GB of storage…"/><div className="studio-prompt-foot"><span>Do not enter secrets</span><button className="studio-primary" disabled={prompt.trim().length<3} type="submit">Continue <ArrowRight size={16}/></button></div></div></form><div className="studio-examples">{examples.map(e=><button key={e} type="button" onClick={()=>setPrompt(e)}>{e}</button>)}</div></section>
      <section className="studio-panel studio-launch"><div className="studio-panel-head"><h3>Workspace</h3><span className="studio-chip">AWS</span></div>{[{icon:Plus,title:"New deployment",desc:"Configure infrastructure manually",to:"/infrastructure"},{icon:Cloud,title:"AWS connection",desc:"Manage account access",to:"/connect-aws"},{icon:Boxes,title:"Resource inventory",desc:"Discover existing resources",to:"/resources"}].map(({icon:Icon,title,desc,to})=><Link to={to} key={title} className="studio-launch-link"><span className="studio-icon"><Icon size={18}/></span><div><strong>{title}</strong><small>{desc}</small></div><ArrowUpRight size={16}/></Link>)}<div className="studio-security"><ShieldCheck size={17}/><span>Every deployment requires plan approval.</span></div></section>
    </div>
    <section className="studio-panel studio-activity"><div className="studio-panel-head"><div><h3>Recent deployments</h3><p>Your latest Terraform requests.</p></div><Link className="studio-link" to="/history">View history <ArrowRight size={15}/></Link></div>
      {history?.length ? <div className="studio-table-wrap"><table className="studio-table"><thead><tr><th>Project</th><th>Region</th><th>Status</th><th>Created</th><th aria-label="Open"/></tr></thead><tbody>{[...history].sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||"")).slice(0,6).map(h=><tr key={h.request_id}><td><Link to={`/infrastructure/${h.request_id}`}><Server size={16}/>{h.project_name}</Link></td><td className="studio-mono">{h.region}</td><td><span className={`studio-status status-${h.status}`}><i/>{statusText[h.status]||h.status.replace(/_/g," ")}</span></td><td>{h.created_at?new Date(h.created_at).toLocaleDateString():"—"}</td><td><Link aria-label={`Open ${h.project_name}`} to={`/infrastructure/${h.request_id}`}><ArrowUpRight size={16}/></Link></td></tr>)}</tbody></table></div>:<div className="studio-empty"><History size={24}/><strong>{failed?"Could not load deployments":history===null?"Loading deployments…":"No deployments yet"}</strong><p>{failed?"Open history to retry.":history===null?"":"Create an infrastructure request to see it here."}</p>{history?.length===0&&<Link to="/infrastructure" className="studio-link">Create infrastructure <ArrowRight size={15}/></Link>}</div>}
    </section>
  </div>;
}
