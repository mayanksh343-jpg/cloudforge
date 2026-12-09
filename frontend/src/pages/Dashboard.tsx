import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Cloud, Plus, RefreshCw, Search, Server } from "lucide-react";
import { getAWSConnection, getInfrastructureHistory, type AWSConnection, type InfrastructureHistoryItem } from "../services/api";

const pending = ["pending_review","plan_ready","approved","applying"];
const failedStatuses = ["plan_failed","apply_failed"];
const labels: Record<string,string> = { pending_review:"Pending plan",plan_ready:"Plan ready",approved:"Approved",applying:"Deploying",applied:"Deployed",plan_failed:"Plan failed",apply_failed:"Deploy failed" };

export default function Dashboard() {
  const [account,setAccount] = useState<AWSConnection|null>(null);
  const [accountState,setAccountState] = useState<"loading"|"ready"|"unavailable">("loading");
  const [history,setHistory] = useState<InfrastructureHistoryItem[]|null>(null);
  const [error,setError] = useState(false);
  const [busy,setBusy] = useState(false);
  const [revision,setRevision] = useState(0);
  const [search,setSearch] = useState("");
  const [filter,setFilter] = useState<"all"|"applied"|"pending"|"failed">("all");

  useEffect(()=>{
    let active=true;
    getAWSConnection().then(c=>{if(active){setAccount(c);setAccountState("ready");}}).catch(()=>{if(active){setAccount(null);setAccountState("unavailable");}});
    setBusy(true);setError(false);
    getInfrastructureHistory().then(h=>{if(active)setHistory(h);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setBusy(false);});
    return()=>{active=false;};
  },[revision]);
  const verified=account?.connection_status==="verified";
  const counts=[{key:"all" as const,label:"All deployments",value:history?.length},{key:"applied" as const,label:"Deployed",value:history?.filter(h=>h.status==="applied").length},{key:"pending" as const,label:"In progress",value:history?.filter(h=>pending.includes(h.status)).length},{key:"failed" as const,label:"Failed",value:history?.filter(h=>failedStatuses.includes(h.status)).length}];
  const visible=[...(history||[])].filter(h=>(filter==="all"||(filter==="applied"&&h.status==="applied")||(filter==="pending"&&pending.includes(h.status))||(filter==="failed"&&failedStatuses.includes(h.status)))&&[h.project_name,h.region,h.status,h.request_id].some(v=>v.toLowerCase().includes(search.trim().toLowerCase()))).sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""));
  const accountLabel=accountState==="loading"?"Checking account":verified?"Connected":accountState==="unavailable"?"Connection unavailable":"Verification required";
  return <div className="product-page product-overview">
    <div className="product-page-title"><div><h1>Overview</h1><p>Monitor and manage your AWS infrastructure.</p></div><button type="button" className="product-secondary" disabled={busy} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={16} className={busy?"studio-spin":""}/> Refresh</button></div>
    <div className="product-overview-grid">
      <div className="product-deployment-section">
        <h2>Deployments</h2>
        <div className="product-counts">{counts.map(({key,label,value})=><button key={key} type="button" className={filter===key?"selected":""} aria-pressed={filter===key} onClick={()=>setFilter(key)}><span>{label}</span><strong>{value??"—"}</strong></button>)}</div>
        <div className="product-table-panel">
          <div className="product-table-toolbar"><label className="product-search"><Search size={17}/><input aria-label="Search deployments" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search deployments"/></label><span>{history===null?"":`${visible.length} deployment${visible.length===1?"":"s"}`}</span></div>
          {error&&<p className="product-alert" role="alert">Could not refresh deployments. {history!==null?"Showing previously loaded results.":""} <button type="button" onClick={()=>setRevision(v=>v+1)}>Retry</button></p>}
          <div className="product-table-scroll"><table className="product-table"><thead><tr><th>Project</th><th>Region</th><th>Status</th><th>Created</th><th aria-label="Open project"/></tr></thead><tbody>{visible.slice(0,12).map(h=><tr key={h.request_id}><td><Link className="product-project" to={`/infrastructure/${h.request_id}`}><Server size={17}/><span>{h.project_name}<small>{h.request_id.slice(0,8)}</small></span></Link></td><td className="product-mono">{h.region}</td><td><span className={`product-status status-${h.status}`}><i/>{labels[h.status]||h.status.replace(/_/g," ")}</span></td><td>{h.created_at?new Date(h.created_at).toLocaleDateString():"—"}</td><td><Link className="product-row-link" aria-label={`Open ${h.project_name}`} to={`/infrastructure/${h.request_id}`}><ChevronRight size={18}/></Link></td></tr>)}</tbody></table></div>
          {visible.length===0&&<div className="product-empty"><strong>{history===null?(error?"Deployments unavailable":"Loading deployments…"):history.length?"No matching deployments":"No deployments yet"}</strong><p>{history===null?"":history.length?"Try another search or status filter.":"Create an infrastructure request to get started."}</p>{history?.length===0&&<Link to="/infrastructure" className="product-primary"><Plus size={15}/> Create infrastructure</Link>}</div>}
          <div className="product-table-footer"><span>{visible.length>12?`Showing 12 of ${visible.length}`:history!==null?`Showing ${visible.length} of ${history.length}`:"Deployment history"}</span><Link to="/history">View full history <ArrowRight size={15}/></Link></div>
        </div>
      </div>
      <aside className="product-side">
        <h2>AWS account</h2>
        <section className="product-account"><div className="product-account-title"><Cloud size={22}/><div><strong>Amazon Web Services</strong><span className={`product-status ${verified?"status-applied":"status-pending_review"}`}><i/>{accountLabel}</span></div></div><dl><div><dt>Account ID</dt><dd className="product-mono">{account?.aws_account_id||"—"}</dd></div><div><dt>Authentication</dt><dd>{account?.connection_type==="iam_role"?"IAM role":account?.connection_type==="access_key"?"Access key":"—"}</dd></div></dl><Link to="/connect-aws" className="product-secondary">Manage account <ArrowRight size={15}/></Link></section>
        <section className="product-side-section"><h2>Resources</h2><p>Inspect the infrastructure currently in your connected AWS account.</p><Link to="/resources">Open resource inventory <ArrowRight size={15}/></Link></section>
        <section className="product-side-section"><h2>New deployment</h2><p>Configure a new EC2 environment and review the Terraform plan before applying it.</p><Link to="/infrastructure">Configure infrastructure <ArrowRight size={15}/></Link></section>
      </aside>
    </div>
  </div>;
}
