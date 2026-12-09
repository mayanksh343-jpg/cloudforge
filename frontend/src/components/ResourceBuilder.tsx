import { useState } from "react";
import { Plus, X, Server, Database, HardDrive, Network, Zap, Layers, List, Bell, Box, Activity } from "lucide-react";
import type { InfrastructureConfig, ServiceName } from "../services/api";
import { SERVICES } from "./serviceCatalog";

type ResourceId = "ec2" | ServiceName;
type Props = { config: InfrastructureConfig; onChange: (config: InfrastructureConfig) => void; disabled: boolean };
const icons = {ec2:Server,s3:HardDrive,rds:Database,alb:Network,asg:Layers,lambda:Zap,dynamodb:Database,sqs:List,sns:Bell,ecr:Box,logs:Activity};
const resources = [{id:"ec2" as ResourceId,name:"EC2 instance",category:"Compute",description:"Linux virtual machine and encrypted EBS"},...SERVICES];
const names = Object.fromEntries(resources.map(r=>[r.id,r.name])) as Record<ResourceId,string>;

export default function ResourceBuilder({config:c,onChange,disabled}:Props) {
  const [toAdd,setToAdd] = useState<ResourceId|"">("");
  const [active,setActive] = useState<ResourceId|null>(null);
  const services = c.services??[];
  const ids:ResourceId[] = [...(c.include_ec2!==false?["ec2" as const]:[]),...services];
  const current=active&&ids.includes(active)?active:ids[0]??null;
  function change<K extends keyof InfrastructureConfig>(key:K,value:InfrastructureConfig[K]) {
    onChange({...c,[key]:value});
  }
  function add() {
    if(!toAdd||ids.includes(toAdd))return;
    if(toAdd==="ec2")onChange({...c,include_ec2:true});
    else onChange({...c,include_ec2:toAdd==="alb"||toAdd==="asg"?true:c.include_ec2,services:[...services,toAdd]});
    setActive(toAdd);setToAdd("");
  }
  function remove(id:ResourceId) {
    if(id==="ec2"&&(services.includes("alb")||services.includes("asg")))return;
    const next = {...c};
    const fields:Record<ResourceId,(keyof InfrastructureConfig)[]> = {
      ec2:["instance_type","ebs_size_gb","allow_http"],s3:["s3_prefix","s3_versioning"],
      rds:["rds_instance_class","rds_storage_gb","rds_backup_days","rds_multi_az"],
      alb:["alb_idle_timeout"],asg:["asg_min","asg_max","asg_target_cpu"],
      lambda:["lambda_memory_mb","lambda_timeout_seconds"],dynamodb:["dynamodb_billing","dynamodb_read_capacity","dynamodb_write_capacity"],
      sqs:["sqs_retention_days","sqs_visibility_seconds","sqs_fifo"],sns:["sns_fifo"],ecr:["ecr_tag_mutability"],logs:[]
    };
    if(id==="ec2") { next.include_ec2=false;next.instance_type="t3.micro";next.ebs_size_gb=20;next.allow_http=false; }
    else {
      next.services=services.filter(s=>s!==id);
      for(const key of fields[id]) Reflect.deleteProperty(next,key);
      if((id==="logs"||id==="lambda")&&!next.services.includes("logs")&&!next.services.includes("lambda")) delete next.logs_retention_days;
    }
    onChange(next);
    if(active===id)setActive(null);
  }
  function number(label:string,key:keyof InfrastructureConfig,def:number,min:number,max:number) {
    const val=c[key] as number|undefined;
    return <label>{label}<input type="number" min={min} max={max} step={1} required value={val===undefined?def:Number.isNaN(val)?"":val} onChange={e=>change(key,e.target.valueAsNumber)}/></label>;
  }
  function choice(label:string,key:keyof InfrastructureConfig,def:string,options:{value:string;label:string}[]) {
    return <label>{label}<select value={String(c[key]??def)} onChange={e=>change(key,e.target.value)}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
  }
  function yesno(label:string,key:keyof InfrastructureConfig,def:boolean,yes="Enabled",no="Disabled") {
    return <label>{label}<select value={String(c[key]??def)} onChange={e=>change(key,e.target.value==="true")}><option value="true">{yes}</option><option value="false">{no}</option></select></label>;
  }
  const notes:Record<ResourceId,string> = {
    ec2:"Amazon Linux 2023, encrypted gp3 storage and IMDSv2. When Auto Scaling is selected, this becomes its instance template.",
    s3:"The bucket name includes a unique deployment suffix. Public access stays blocked; server-side encryption stays enabled.",
    rds:"MySQL with private subnets, encrypted storage and an AWS-managed master password. Multi-AZ increases cost.",
    alb:"Internet-facing HTTP listener on port 80, with an EC2 target and demo nginx page. HTTPS is not supported yet.",
    asg:"Uses the EC2 configuration above. Instances span two public subnets; initial desired capacity equals minimum.",
    lambda:"Deploys a fixed Python sample handler with a restricted logging role. No custom application code.",
    dynamodb:"String partition key: id. Encryption and point-in-time recovery stay enabled.",
    sqs:"Server-side encryption is enabled. FIFO queues use content-based deduplication.",
    sns:"Encrypted topic; subscriptions are not created automatically. FIFO uses content-based deduplication.",
    ecr:"Private repository with image scan on push and AES-256 encryption.",
    logs:"Creates a log group. Does not automatically install a log agent or ingest application logs."
  };
  return <fieldset disabled={disabled} className="resource-builder">
    <legend className="resource-builder-legend">Resources <span>{ids.length} selected</span></legend>
    <div className="resource-add"><label>Add AWS service<select aria-label="AWS service to add" value={toAdd} onChange={e=>setToAdd(e.target.value as ResourceId|"")}><option value="">Choose a service…</option>{resources.filter(r=>!ids.includes(r.id)).map(r=><option key={r.id} value={r.id}>{r.category} — {r.name}</option>)}</select></label><button type="button" className="studio-primary" disabled={!toAdd} onClick={add}><Plus size={16}/> Add service</button></div>
    {ids.length===0?<div className="resource-empty"><Layers size={25}/><strong>Build your infrastructure</strong><p>Choose an AWS service above. Configure a standalone resource or combine multiple services.</p></div>:<div className="resource-editor">
      <nav className="resource-list" aria-label="Selected services">{ids.map(id=>{const Icon=icons[id];return <div key={id} className={"resource-list-row "+(current===id?"active":"")}><button type="button" className="resource-tab" aria-pressed={current===id} onClick={()=>setActive(id)}><Icon size={17}/><span>{names[id]}</span></button><button type="button" className="resource-remove" aria-label={"Remove "+names[id]} title={id==="ec2"&&(services.includes("alb")||services.includes("asg"))?"Remove dependent ALB/Auto Scaling first":"Remove service"} disabled={id==="ec2"&&(services.includes("alb")||services.includes("asg"))} onClick={()=>remove(id)}><X size={15}/></button></div>})}</nav>
      {ids.map(id=><section className="resource-settings" key={id} hidden={current!==id} onInvalidCapture={()=>setActive(id)}><h3>{names[id]}</h3><p className="resource-note">{notes[id]}</p><div className="studio-form-grid">
        {id==="ec2"&&<>{choice("Instance type","instance_type","t3.micro",[{value:"t3.micro",label:"t3.micro · 1 GiB RAM"},{value:"t3.small",label:"t3.small · 2 GiB RAM"},{value:"t3.medium",label:"t3.medium · 4 GiB RAM"}])}{number("EBS storage (GB)","ebs_size_gb",20,8,100)}{yesno("Public HTTP access","allow_http",false,"Allow port 80","Block inbound HTTP")}</>}
        {id==="s3"&&<><label>Bucket name prefix<input required minLength={3} maxLength={30} pattern="[a-z0-9][a-z0-9\-]*[a-z0-9]" value={c.s3_prefix??"cloudforge"} onChange={e=>change("s3_prefix",e.target.value)}/></label>{yesno("Object versioning","s3_versioning",true)}</>}
        {id==="rds"&&<>{choice("Database instance class","rds_instance_class","db.t3.micro",["db.t3.micro","db.t3.small","db.t3.medium"].map(v=>({value:v,label:v})))}{number("gp3 storage (GB)","rds_storage_gb",20,20,100)}{number("Backup retention (days)","rds_backup_days",7,1,35)}{yesno("Availability","rds_multi_az",false,"Multi-AZ standby","Single-AZ")}</>}
        {id==="alb"&&<>{number("Idle timeout (seconds)","alb_idle_timeout",60,1,4000)}{yesno("Authorize public HTTP","allow_http",false,"Allow public HTTP","Do not allow")}</>}
        {id==="asg"&&<>{number("Minimum instances","asg_min",1,1,5)}{number("Maximum instances","asg_max",3,c.asg_min??1,5)}{number("Target CPU (%)","asg_target_cpu",50,20,80)}</>}
        {id==="lambda"&&<>{number("Memory (MB)","lambda_memory_mb",128,128,10240)}{number("Timeout (seconds)","lambda_timeout_seconds",10,1,900)}</>}
        {id==="dynamodb"&&<>{choice("Billing mode","dynamodb_billing","PAY_PER_REQUEST",[{value:"PAY_PER_REQUEST",label:"On-demand"},{value:"PROVISIONED",label:"Provisioned"}])}{c.dynamodb_billing==="PROVISIONED"&&<>{number("Read capacity units","dynamodb_read_capacity",5,1,100)}{number("Write capacity units","dynamodb_write_capacity",5,1,100)}</>}</>}
        {id==="sqs"&&<>{yesno("Queue type","sqs_fifo",false,"FIFO","Standard")}{number("Message retention (days)","sqs_retention_days",4,1,14)}{number("Visibility timeout (seconds)","sqs_visibility_seconds",30,0,43200)}</>}
        {id==="sns"&&yesno("Topic type","sns_fifo",false,"FIFO","Standard")}
        {id==="ecr"&&choice("Image tags","ecr_tag_mutability","IMMUTABLE",[{value:"IMMUTABLE",label:"Immutable — prevent overwrites"},{value:"MUTABLE",label:"Mutable — allow overwrites"}])}
        {id==="logs"&&<label>Retention (days)<select value={c.logs_retention_days??30} onChange={e=>change("logs_retention_days",Number(e.target.value))}>{[1,3,5,7,14,30,60,90,120,150,180,365].map(v=><option key={v} value={v}>{v} days</option>)}</select></label>}
      </div>{id==="lambda"&&<label className="resource-extra">Function log retention (days)<select value={c.logs_retention_days??30} onChange={e=>change("logs_retention_days",Number(e.target.value))}>{[1,3,5,7,14,30,60,90,120,150,180,365].map(v=><option key={v} value={v}>{v} days</option>)}</select></label>}</section>)}
      </div>}
    {services.includes("alb")&&!c.allow_http&&<p className="budget-over">Authorize public HTTP in the Load Balancer settings before continuing.</p>}
    {services.length>0&&<p className="resource-note">Multi-service pricing is not yet estimated. Review AWS charges before approval.</p>}
  </fieldset>;
}
