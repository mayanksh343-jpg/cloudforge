import type { ReactNode } from "react";
import { Activity, ArrowDown, Bell, Box, Database, Globe, HardDrive, Layers, List, Network, Server, ShieldCheck, Zap } from "lucide-react";
import type { InfrastructureConfig } from "../services/api";
import { proposedSubnets } from "./architectureNetwork";

type Props={config:InfrastructureConfig|null;heading?:boolean};
const regions={"ap-south-1":"Mumbai","us-east-1":"N. Virginia","us-west-2":"Oregon"};
function Node({icon:Icon,title,detail,tone="compute"}:{icon:typeof Server;title:string;detail:string;tone?:string}){
  return <div className={"arch-node arch-"+tone}><span className="arch-node-icon"><Icon size={20}/></span><div><strong>{title}</strong><small>{detail}</small></div></div>;
}
function LinkDown({children}:{children:ReactNode}){
  return <div className="arch-link"><ArrowDown size={15}/><span>{children}</span></div>;
}
function Subnet({title,cidr,children}:{title:string;cidr:string;children?:ReactNode}){
  return <div className="arch-subnet"><div className="arch-subnet-title">{title}<code>{cidr}</code></div>{children}</div>;
}
function number(n:number|undefined,fallback:number){return n===undefined?fallback:Number.isFinite(n)?n:"—";}
export default function ArchitecturePreview({config:c,heading=true}:Props){
  const services=c?.services??[];
  const ec2=!!c&&c.include_ec2!==false;
  const alb=services.includes("alb"),asg=services.includes("asg"),rds=services.includes("rds");
  const hasNetwork=ec2||rds;
  let subnets:ReturnType<typeof proposedSubnets>|null=null;
  let invalid="";
  if(c&&hasNetwork){
    try{subnets=proposedSubnets(c.vpc_cidr,c.subnet_cidr,alb,asg,rds);}
    catch(e){invalid=e instanceof Error?e.message:"Invalid network.";}
  }
  return <div className="arch-preview">
    {heading&&<div className="studio-panel-head"><h3>Architecture preview</h3><span className="arch-caption">Live configuration</span></div>}
    {!c||(!ec2&&!services.length)?<div className="arch-empty"><Layers size={28}/><strong>No architecture selected</strong><p>Add a service or select an AI proposal to see its topology.</p></div>:<>
      <div className="arch-region">
        <div className="arch-region-title"><span>AWS Region</span><strong>{regions[c.region]} · {c.region}</strong></div>
        {hasNetwork&&<div className="arch-vpc">
          <div className="arch-group-title"><Network size={15}/><strong>Virtual private cloud</strong><code>{c.vpc_cidr}</code></div>
          {invalid&&<p className="arch-warning" role="status">{invalid} Correct the network to preview its subnets.</p>}
          {subnets&&<>
            {ec2&&<>
              <Node icon={Globe} title="Internet gateway" detail={c.allow_http?"Public HTTP allowed":"Outbound internet; inbound HTTP blocked"} tone="network"/>
              {alb&&<><LinkDown>{c.allow_http?"HTTP :80":"HTTP not authorized"}</LinkDown><Node icon={Network} title="Application Load Balancer" detail={`2 public subnets · ${number(c.alb_idle_timeout,60)}s idle timeout`} tone="network"/></>}
              <LinkDown>{alb?"Target group · port 80":c.allow_http?"Public IP · HTTP :80":"Public IP · egress only"}</LinkDown>
              {asg&&<div className="arch-asg"><div className="arch-group-title"><Layers size={15}/><strong>Auto Scaling group</strong></div><p>{number(c.asg_min,1)}–{number(c.asg_max,3)} instances · target CPU {number(c.asg_target_cpu,50)}%</p></div>}
              <div className={"arch-subnets "+(subnets.publicB?"arch-two":"")}>
                <Subnet title={subnets.publicB?"Public subnet · AZ A":"Public subnet"} cidr={subnets.publicA}>
                  <Node icon={Server} title={asg?"EC2 placement":"EC2 instance"} detail={c.instance_type}/>
                  <Node icon={HardDrive} title="Encrypted EBS" detail={`${number(c.ebs_size_gb,20)} GB gp3`} tone="storage"/>
                </Subnet>
                {subnets.publicB&&<Subnet title="Public subnet · AZ B" cidr={subnets.publicB}>{asg?<><Node icon={Server} title="EC2 placement" detail={c.instance_type}/><Node icon={HardDrive} title="Encrypted EBS" detail={`${number(c.ebs_size_gb,20)} GB gp3`} tone="storage"/></>:<p className="arch-caption">ALB subnet · no extra EC2</p>}</Subnet>}
              </div>
              {asg&&<p className="arch-caption">Eligible placements across AZs; actual instance count starts at minimum and scales.</p>}
            </>}
            {rds&&<>
              {ec2&&<LinkDown>App security group → MySQL :3306</LinkDown>}
              <div className="arch-db-group">
                <div className="arch-group-title"><ShieldCheck size={15}/><strong>Private database subnet group</strong></div>
                <div className="arch-subnets arch-two"><Subnet title="Private · AZ A" cidr={subnets.dbA??""}/><Subnet title="Private · AZ B" cidr={subnets.dbB??""}/></div>
                <Node icon={Database} title="Amazon RDS · MySQL" detail={`${c.rds_instance_class??"db.t3.micro"} · ${number(c.rds_storage_gb,20)} GB gp3`} tone="database"/>
                <p className="arch-caption">{c.rds_multi_az?"Multi-AZ primary + standby":"Single-AZ instance; two eligible subnets"} · {number(c.rds_backup_days,7)}-day backups · private access{!ec2?"; no app security group configured":""}</p>
              </div>
            </>}
          </>}
        </div>}
        {services.some(s=>!["rds","alb","asg"].includes(s))&&<div className="arch-regional">
          <div className="arch-group-title"><strong>Regional services</strong></div>
          <p className="arch-caption">Outside this VPC; no application connections are created automatically.</p>
          <div className="arch-regional-grid">
            {services.includes("s3")&&<Node icon={HardDrive} title="Amazon S3" detail={`${c.s3_prefix??"cloudforge"}-… · versioning ${c.s3_versioning===false?"off":"on"}`} tone="storage"/>}
            {services.includes("dynamodb")&&<Node icon={Database} title="DynamoDB" detail={c.dynamodb_billing==="PROVISIONED"?`${number(c.dynamodb_read_capacity,5)} RCU / ${number(c.dynamodb_write_capacity,5)} WCU`:"On-demand · id key"} tone="database"/>}
            {services.includes("sqs")&&<Node icon={List} title="Amazon SQS" detail={`${c.sqs_fifo?"FIFO":"Standard"} · ${number(c.sqs_retention_days,4)}-day retention`} tone="messaging"/>}
            {services.includes("sns")&&<Node icon={Bell} title="Amazon SNS" detail={c.sns_fifo?"FIFO topic":"Standard topic"} tone="messaging"/>}
            {services.includes("ecr")&&<Node icon={Box} title="Amazon ECR" detail={`Private · ${c.ecr_tag_mutability==="MUTABLE"?"mutable":"immutable"} tags`} tone="storage"/>}
            {services.includes("logs")&&<Node icon={Activity} title="CloudWatch Logs" detail={`${number(c.logs_retention_days,30)}-day retention · standalone`} tone="monitoring"/>}
            {services.includes("lambda")&&<div className="arch-lambda"><Node icon={Zap} title="AWS Lambda" detail={`Python demo · ${number(c.lambda_memory_mb,128)} MB · ${number(c.lambda_timeout_seconds,10)}s`}/><LinkDown>Restricted execution role · log writes</LinkDown><Node icon={Activity} title="Lambda log group" detail={`${number(c.logs_retention_days,30)}-day retention`} tone="monitoring"/></div>}
          </div>
        </div>}
      </div>
      <dl className="studio-specs"><div><dt>Project</dt><dd>{c.project_name||"Untitled"}</dd></div><div><dt>Selected services</dt><dd>{services.length+Number(ec2)}</dd></div><div><dt>Public HTTP</dt><dd>{ec2?(c.allow_http?"Enabled":"Blocked"):"Not applicable"}</dd></div></dl>
      <p className="arch-caption arch-disclaimer">Proposed topology based on configuration, not live AWS inventory. Actual AZ names and resources are resolved during Terraform plan.</p>
    </>}
  </div>;
}
