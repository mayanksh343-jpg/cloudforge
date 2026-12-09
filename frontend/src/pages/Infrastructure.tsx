import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Wand2, SlidersHorizontal, Network, Server, HardDrive, ShieldCheck, Globe, Loader2, Terminal, Cloud, CheckCircle2 } from "lucide-react";
import { generateInfrastructure, generateBudgetPlan, type BudgetResult, type BudgetPreference, type BudgetOption, type InfrastructureConfig } from "../services/api";

const defaults: InfrastructureConfig = { project_name:"my-cloud-app", region:"ap-south-1", instance_type:"t3.micro", vpc_cidr:"10.0.0.0/16", subnet_cidr:"10.0.1.0/24", ebs_size_gb:20, allow_http:false };

export default function Infrastructure() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPrompt = typeof location.state?.prompt === "string" ? location.state.prompt.slice(0,2000) : "";
  const [mode,setMode] = useState<"ai"|"manual">(initialPrompt ? "ai" : "manual");
  const [config,setConfig] = useState<InfrastructureConfig>(defaults);
  const [prompt,setPrompt] = useState(initialPrompt);
  const [proposal,setProposal] = useState<BudgetResult|null>(null);
  const [budget,setBudget] = useState("30");
  const [preference,setPreference] = useState<BudgetPreference>("balanced");
  const [selected,setSelected] = useState<BudgetOption|null>(null);
  const [imported,setImported] = useState<BudgetOption|null>(null);
  const budgetValid = Number.isFinite(Number(budget)) && Number(budget) >= 0.01 && Number(budget) <= 100000;
  const usd = (n:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
  function clearProposal(){ setProposal(null);setSelected(null);setAiError(""); }
  const [aiError,setAiError] = useState("");
  const [error,setError] = useState("");
  const [aiLoading,setAiLoading] = useState(false);
  const [loading,setLoading] = useState(false);
  const [usedAI,setUsedAI] = useState(false);

  function update<K extends keyof InfrastructureConfig>(key:K,value:InfrastructureConfig[K]) { setConfig(c=>({...c,[key]:value})); }
  async function handleAI(e:FormEvent) {
    e.preventDefault(); if(aiLoading||loading||prompt.trim().length<3||!budgetValid)return;
    setAiLoading(true);clearProposal();
    try{const result = await generateBudgetPlan(prompt.trim(),Number(budget),preference);setProposal(result);setSelected(result.options.find(o=>o.recommended)||result.options[0]||null);}catch(err){setAiError(err instanceof Error?err.message:"AI planning failed");}finally{setAiLoading(false);}
  }
  async function submit(e:FormEvent) {
    e.preventDefault(); if(loading||aiLoading)return;setLoading(true);setError("");
    try{const result=await generateInfrastructure(config);navigate(`/infrastructure/${result.request_id}`);}catch(err){setError(err instanceof Error?err.message:"Infrastructure generation failed");}finally{setLoading(false);}
  }
  const displayed = mode==="ai"&&selected ? selected.config : config;
  const estimateUnchanged = imported && JSON.stringify(imported.config) === JSON.stringify(config);
  return <div className="studio-page">
    <div className="studio-title"><div><h1>Create infrastructure</h1><p>Design an AWS environment and review the Terraform plan before deployment.</p></div></div>
    <div className="studio-steps"><span className="current"><b>01</b> Configure</span><i/><span><b>02</b> Plan & review</span><i/><span><b>03</b> Deploy</span></div>
    <div className="studio-build-grid">
      <div className="studio-build-main">
        <div className="studio-tabs" aria-label="Configuration method"><button type="button" aria-pressed={mode==="ai"} disabled={loading||aiLoading} className={mode==="ai"?"active":""} onClick={()=>setMode("ai")}><Wand2 size={17}/> AI-assisted configuration</button><button type="button" aria-pressed={mode==="manual"} disabled={loading||aiLoading} className={mode==="manual"?"active":""} onClick={()=>setMode("manual")}><SlidersHorizontal size={17}/> Manual configuration</button></div>
        {mode==="ai"?<section className="studio-panel studio-builder-ai">
          <div className="studio-panel-head"><div className="studio-ai-label"><Wand2 size={18}/> Budget-aware planning</div></div>
          <p>Describe one EC2 environment, set your monthly budget, and compare compatible configurations. Pricing is calculated separately from AI.</p>
          <form onSubmit={handleAI}>
            <div className="studio-prompt"><textarea aria-label="Infrastructure requirements" rows={5} maxLength={2000} disabled={aiLoading} value={prompt} onChange={e=>{setPrompt(e.target.value);clearProposal();}} placeholder="I need an EC2 server in Mumbai with at least 2 GB RAM, 30 GB storage and public HTTP…"/><div className="studio-prompt-foot"><span>{prompt.length}/2000 · Do not enter secrets</span></div></div>
            <div className="studio-form-grid budget-inputs"><label>Monthly budget (USD)<input type="number" min={0.01} max={100000} step="0.01" required value={budget} disabled={aiLoading} onChange={e=>{setBudget(e.target.value);clearProposal();}}/></label><label>Optimization preference<select value={preference} disabled={aiLoading} onChange={e=>{setPreference(e.target.value as BudgetPreference);clearProposal();}}><option value="cost">Lowest estimated cost</option><option value="balanced">AI-preferred size within budget</option><option value="capacity">Maximum RAM within budget</option></select></label></div>
            <button type="submit" className="studio-primary" disabled={aiLoading||loading||!budgetValid||prompt.trim().length<3}>{aiLoading?<Loader2 className="studio-spin" size={16}/>:<Wand2 size={16}/>} {aiLoading?"Analyzing requirements and prices…":"Compare options"}</button>
          </form>
          <div className="studio-examples">{["Create an EC2 server in Mumbai, 20 GB storage, no HTTP.","Create an EC2 server with at least 2 GiB RAM and 30 GB storage in us-east-1.","Use exactly t3.small in us-west-2 with 40 GB storage."].map(e=><button key={e} type="button" disabled={aiLoading} onClick={()=>{setPrompt(e);clearProposal();}}>{e}</button>)}</div>
          {aiError&&<div role="alert" className="studio-error">{aiError}</div>}
          {proposal&&<div className="studio-proposal" aria-live="polite">
            <h3>{proposal.status==="unsupported"?"Unsupported requirements":proposal.status==="over_budget"?"No compatible option within budget":"Compare configurations"}</h3>
            {proposal.status==="over_budget"&&<p className="budget-over">Minimum estimated base cost: {usd(proposal.minimum_estimated_cost_usd??0)}/month. Increase your budget or explicitly revise requirements.</p>}
            {proposal.options.length>0&&<>
              <p className="budget-source">{proposal.pricing_source} · {proposal.monthly_hours} hours/month{proposal.pricing_as_of?(" · Retrieved "+new Date(proposal.pricing_as_of).toLocaleString()):""}</p>
              <div className="budget-table-wrap"><table className="budget-table"><thead><tr><th>Instance</th><th>RAM</th><th>Monthly est.</th><th>Budget</th><th>Preview</th></tr></thead><tbody>{proposal.options.map(o=><tr key={o.config.instance_type} className={selected?.config.instance_type===o.config.instance_type?"budget-selected":""}><td><strong>{o.label}</strong>{o.recommended&&<small>Recommended</small>}</td><td>{o.memory_gib} GiB</td><td>{usd(o.cost.total_usd)}</td><td className={o.within_budget?"budget-ok":"budget-over"}>{o.within_budget?"Within":"Over"} {usd(Math.abs(o.budget_difference_usd))}</td><td><button className="product-secondary" type="button" aria-pressed={selected?.config.instance_type===o.config.instance_type} onClick={()=>setSelected(o)}>View</button></td></tr>)}</tbody></table></div>
              {selected&&<div className="budget-breakdown"><h3>{selected.label} — cost breakdown</h3><dl className="studio-specs"><div><dt>EC2 compute</dt><dd>{usd(selected.cost.compute_usd)}</dd></div><div><dt>gp3 storage ({selected.config.ebs_size_gb} GB)</dt><dd>{usd(selected.cost.storage_usd)}</dd></div><div><dt>Public IPv4</dt><dd>{usd(selected.cost.public_ipv4_usd)}</dd></div><div><dt>Estimated total / month</dt><dd>{usd(selected.cost.total_usd)}</dd></div></dl><button className="studio-primary" type="button" disabled={!selected.within_budget} onClick={()=>{setConfig({...selected.config});setImported(selected);setUsedAI(true);setMode("manual");}}>Review & edit configuration <ArrowRight size={16}/></button>{!selected.within_budget&&<p>Over-budget options are shown for comparison only.</p>}</div>}
            </>}
            <details className="budget-notes" open><summary>Requirements, assumptions & exclusions</summary><ul>{proposal.notes.map((n,i)=><li key={i}>{n}</li>)}</ul></details>
          </div>}
          <div className="studio-security"><ShieldCheck size={17}/> Comparing options never deploys AWS resources.</div>
        </section>:<form className="studio-manual" onSubmit={submit}>
          {usedAI&&<div className="studio-success"><CheckCircle2 size={18}/> AI configuration imported. {estimateUnchanged&&imported ? `Estimated base cost: ${usd(imported.cost.total_usd)}/month. Review every field.` : "Configuration changed; previous estimate no longer applies. Recheck cost before deploying."}</div>}
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Cloud size={19}/><div><h3>Project</h3><p>Deployment name and region</p></div></div></div><div className="studio-form-grid"><label>Project name<input value={config.project_name} onChange={e=>update("project_name",e.target.value)} required minLength={3} maxLength={100} pattern="[a-zA-Z0-9-]+"/></label><label>AWS region<select value={config.region} onChange={e=>update("region",e.target.value as InfrastructureConfig["region"])}><option value="ap-south-1">Mumbai · ap-south-1</option><option value="us-east-1">N. Virginia · us-east-1</option><option value="us-west-2">Oregon · us-west-2</option></select></label></div></section>
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Network size={19}/><div><h3>Network</h3><p>VPC and public subnet</p></div></div></div><div className="studio-form-grid"><label>VPC CIDR<input value={config.vpc_cidr} onChange={e=>update("vpc_cidr",e.target.value)} required/></label><label>Subnet CIDR<input value={config.subnet_cidr} onChange={e=>update("subnet_cidr",e.target.value)} required/></label></div><p className="studio-hint">The subnet must be within the VPC. The instance will receive a public IP.</p></section>
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Server size={19}/><div><h3>Compute & storage</h3><p>Instance sizing and access</p></div></div></div><div className="studio-form-grid"><label>Instance type<select value={config.instance_type} onChange={e=>update("instance_type",e.target.value as InfrastructureConfig["instance_type"])}><option value="t3.micro">t3.micro · 1 GiB</option><option value="t3.small">t3.small · 2 GiB</option><option value="t3.medium">t3.medium · 4 GiB</option></select></label><label>Encrypted gp3 storage (GB)<input type="number" min={8} max={100} step={1} required value={Number.isNaN(config.ebs_size_gb)?"":config.ebs_size_gb} onChange={e=>update("ebs_size_gb",e.target.valueAsNumber)}/></label></div><label className="studio-check"><input type="checkbox" checked={config.allow_http} onChange={e=>update("allow_http",e.target.checked)}/><span><strong>Allow public HTTP</strong><small>Expose TCP port 80 to the internet.</small></span></label></section>
          {error&&<div role="alert" className="studio-error">{error}</div>}<div className="studio-submit"><span><ShieldCheck size={17}/> AWS changes require approval.</span><button type="submit" className="studio-primary" disabled={loading||aiLoading}>{loading?<Loader2 className="studio-spin" size={17}/>:<Terminal size={17}/>} {loading?"Generating…":"Generate Terraform"}<ArrowRight size={16}/></button></div>
        </form>}
      </div>
      <aside className="studio-preview"><section className="studio-panel"><div className="studio-panel-head"><h3>Architecture preview</h3></div><div className="studio-architecture"><div className="studio-internet"><Globe size={17}/> Internet</div><div className="studio-wire"/><div className="studio-vpc"><div><Network size={16}/> VPC <span>{displayed.vpc_cidr}</span></div><div className="studio-subnet"><div>Public subnet <span>{displayed.subnet_cidr}</span></div><div className="studio-node"><Server size={22}/><div><strong>EC2</strong><small>{displayed.instance_type}</small></div></div><div className="studio-wire"/><div className="studio-node"><HardDrive size={20}/><div><strong>Encrypted EBS</strong><small>{displayed.ebs_size_gb} GB · gp3</small></div></div></div></div><p>Conceptual view · not a Terraform plan</p></div><dl className="studio-specs"><div><dt>Project</dt><dd>{displayed.project_name||"Untitled"}</dd></div><div><dt>Region</dt><dd>{displayed.region}</dd></div><div><dt>Public HTTP</dt><dd>{displayed.allow_http?"Enabled":"Disabled"}</dd></div><div><dt>Public IP</dt><dd>Enabled</dd></div></dl></section><div className="studio-preview-note"><ShieldCheck size={19}/><div><strong>Deployment review</strong><p>Review the actual Terraform plan before approving. AWS charges may apply.</p></div></div></aside>
    </div>
  </div>;
}
