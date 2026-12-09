import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles, SlidersHorizontal, Network, Server, HardDrive, ShieldCheck, Globe, Loader2, Terminal, Cloud, CheckCircle2 } from "lucide-react";
import { generateInfrastructure, generateAIProposal, type AIProposal, type InfrastructureConfig } from "../services/api";

const examples = ["Create a t3.small instance in Mumbai with 30 GB and public HTTP.", "Create a t3.medium instance in us-east-1 with 50 GB and no HTTP.", "Use VPC 10.10.0.0/16 and subnet 10.10.1.0/24."];
const defaults: InfrastructureConfig = { project_name:"my-cloud-app", region:"ap-south-1", instance_type:"t3.micro", vpc_cidr:"10.0.0.0/16", subnet_cidr:"10.0.1.0/24", ebs_size_gb:20, allow_http:false };

export default function Infrastructure() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialPrompt = typeof location.state?.prompt === "string" ? location.state.prompt.slice(0,2000) : "";
  const [mode,setMode] = useState<"ai"|"manual">("ai");
  const [config,setConfig] = useState<InfrastructureConfig>(defaults);
  const [prompt,setPrompt] = useState(initialPrompt);
  const [proposal,setProposal] = useState<AIProposal|null>(null);
  const [aiError,setAiError] = useState("");
  const [error,setError] = useState("");
  const [aiLoading,setAiLoading] = useState(false);
  const [loading,setLoading] = useState(false);
  const [usedAI,setUsedAI] = useState(false);

  function update<K extends keyof InfrastructureConfig>(key:K,value:InfrastructureConfig[K]) { setConfig(c=>({...c,[key]:value})); }
  async function handleAI(e:FormEvent) {
    e.preventDefault(); if(aiLoading||loading||prompt.trim().length<3)return;
    setAiLoading(true);setAiError("");setProposal(null);
    try{setProposal(await generateAIProposal(prompt.trim()));}catch(err){setAiError(err instanceof Error?err.message:"AI planning failed");}finally{setAiLoading(false);}
  }
  async function submit(e:FormEvent) {
    e.preventDefault(); if(loading||aiLoading)return;setLoading(true);setError("");
    try{const result=await generateInfrastructure(config);navigate(`/infrastructure/${result.request_id}`);}catch(err){setError(err instanceof Error?err.message:"Infrastructure generation failed");}finally{setLoading(false);}
  }
  const displayed = mode==="ai"&&proposal?.config ? proposal.config : config;
  return <div className="studio-page">
    <div className="studio-title"><div><div className="studio-eyebrow">PROVISIONING / NEW REQUEST</div><h1>Create infrastructure</h1><p>Design an AWS environment and review the Terraform plan before deployment.</p></div></div>
    <div className="studio-steps"><span className="current"><b>01</b> Configure</span><i/><span><b>02</b> Plan & review</span><i/><span><b>03</b> Deploy</span></div>
    <div className="studio-build-grid">
      <div className="studio-build-main">
        <div className="studio-tabs" aria-label="Configuration method"><button type="button" aria-pressed={mode==="ai"} disabled={loading||aiLoading} className={mode==="ai"?"active":""} onClick={()=>setMode("ai")}><Sparkles size={17}/> AI copilot</button><button type="button" aria-pressed={mode==="manual"} disabled={loading||aiLoading} className={mode==="manual"?"active":""} onClick={()=>setMode("manual")}><SlidersHorizontal size={17}/> Manual configuration</button></div>
        {mode==="ai"?<section className="studio-panel studio-builder-ai"><div className="studio-panel-head"><div className="studio-ai-label"><Sparkles size={18}/> Describe your infrastructure</div><span className="studio-chip">OLLAMA</span></div><p>Start with plain English. Supported: one EC2 instance, VPC, public subnet, encrypted storage and optional HTTP.</p><form onSubmit={handleAI}><div className="studio-prompt"><textarea aria-label="Infrastructure requirements" rows={6} maxLength={2000} disabled={aiLoading} value={prompt} onChange={e=>{setPrompt(e.target.value);setProposal(null);setAiError("");}} placeholder="I need a web server in Mumbai with 30 GB storage…"/><div className="studio-prompt-foot"><span>{prompt.length}/2000 · Do not enter secrets</span><button type="submit" className="studio-primary" disabled={aiLoading||loading||prompt.trim().length<3}>{aiLoading?<Loader2 className="studio-spin" size={16}/>:<Sparkles size={16}/>} {aiLoading?"Generating…":"Generate configuration"}</button></div></div></form><div className="studio-examples">{examples.map(e=><button key={e} type="button" disabled={aiLoading} onClick={()=>{setPrompt(e);setProposal(null);setAiError("");}}>{e}</button>)}</div>{aiError&&<div role="alert" className="studio-error">{aiError}</div>}{proposal&&<div className="studio-proposal" aria-live="polite"><h3>{proposal.status==="ready"?"Suggested configuration":"Unsupported request"}</h3>{proposal.notes.map((n,i)=><p key={i}>{n}</p>)}{proposal.config&&<><pre>{JSON.stringify(proposal.config,null,2)}</pre><button className="studio-primary" type="button" onClick={()=>{if(proposal.config){setConfig(proposal.config);setUsedAI(true);setMode("manual");}}}>Review & edit configuration <ArrowRight size={16}/></button></>}</div>}<div className="studio-security"><ShieldCheck size={17}/> Suggestions never deploy AWS resources.</div></section>:<form className="studio-manual" onSubmit={submit}>
          {usedAI&&<div className="studio-success"><CheckCircle2 size={18}/> AI configuration imported. Review every field before continuing.</div>}
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Cloud size={19}/><div><h3>Project</h3><p>Deployment name and region</p></div></div><span className="studio-chip">01</span></div><div className="studio-form-grid"><label>Project name<input value={config.project_name} onChange={e=>update("project_name",e.target.value)} required minLength={3} maxLength={100} pattern="[a-zA-Z0-9-]+"/></label><label>AWS region<select value={config.region} onChange={e=>update("region",e.target.value as InfrastructureConfig["region"])}><option value="ap-south-1">Mumbai · ap-south-1</option><option value="us-east-1">N. Virginia · us-east-1</option><option value="us-west-2">Oregon · us-west-2</option></select></label></div></section>
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Network size={19}/><div><h3>Network</h3><p>VPC and public subnet</p></div></div><span className="studio-chip">02</span></div><div className="studio-form-grid"><label>VPC CIDR<input value={config.vpc_cidr} onChange={e=>update("vpc_cidr",e.target.value)} required/></label><label>Subnet CIDR<input value={config.subnet_cidr} onChange={e=>update("subnet_cidr",e.target.value)} required/></label></div><p className="studio-hint">The subnet must be within the VPC. The instance will receive a public IP.</p></section>
          <section className="studio-panel studio-form-section"><div className="studio-panel-head"><div className="studio-form-heading"><Server size={19}/><div><h3>Compute & storage</h3><p>Instance sizing and access</p></div></div><span className="studio-chip">03</span></div><div className="studio-form-grid"><label>Instance type<select value={config.instance_type} onChange={e=>update("instance_type",e.target.value as InfrastructureConfig["instance_type"])}><option value="t3.micro">t3.micro · 1 GiB</option><option value="t3.small">t3.small · 2 GiB</option><option value="t3.medium">t3.medium · 4 GiB</option></select></label><label>Encrypted gp3 storage (GB)<input type="number" min={8} max={100} step={1} required value={Number.isNaN(config.ebs_size_gb)?"":config.ebs_size_gb} onChange={e=>update("ebs_size_gb",e.target.valueAsNumber)}/></label></div><label className="studio-check"><input type="checkbox" checked={config.allow_http} onChange={e=>update("allow_http",e.target.checked)}/><span><strong>Allow public HTTP</strong><small>Expose TCP port 80 to the internet.</small></span></label></section>
          {error&&<div role="alert" className="studio-error">{error}</div>}<div className="studio-submit"><span><ShieldCheck size={17}/> AWS changes require approval.</span><button type="submit" className="studio-primary" disabled={loading||aiLoading}>{loading?<Loader2 className="studio-spin" size={17}/>:<Terminal size={17}/>} {loading?"Generating…":"Generate Terraform"}<ArrowRight size={16}/></button></div>
        </form>}
      </div>
      <aside className="studio-preview"><section className="studio-panel"><div className="studio-panel-head"><h3>Architecture preview</h3><span className="studio-chip">DRAFT</span></div><div className="studio-architecture"><div className="studio-internet"><Globe size={17}/> Internet</div><div className="studio-wire"/><div className="studio-vpc"><div><Network size={16}/> VPC <span>{displayed.vpc_cidr}</span></div><div className="studio-subnet"><div>Public subnet <span>{displayed.subnet_cidr}</span></div><div className="studio-node"><Server size={22}/><div><strong>EC2</strong><small>{displayed.instance_type}</small></div></div><div className="studio-wire"/><div className="studio-node"><HardDrive size={20}/><div><strong>Encrypted EBS</strong><small>{displayed.ebs_size_gb} GB · gp3</small></div></div></div></div><p>Conceptual view · not a Terraform plan</p></div><dl className="studio-specs"><div><dt>Project</dt><dd>{displayed.project_name||"Untitled"}</dd></div><div><dt>Region</dt><dd>{displayed.region}</dd></div><div><dt>Public HTTP</dt><dd>{displayed.allow_http?"Enabled":"Disabled"}</dd></div><div><dt>Public IP</dt><dd>Enabled</dd></div></dl></section><div className="studio-preview-note"><ShieldCheck size={19}/><div><strong>You're in control</strong><p>Review the actual Terraform plan before approving. AWS charges may apply.</p></div></div></aside>
    </div>
  </div>;
}
