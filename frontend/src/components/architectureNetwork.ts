// Mirror backend/app/services/catalog_network.py. These are proposed CIDRs,
// not discovered AWS resources. AWS assigns the actual AZ names at plan time.
type Range = { start:number; end:number; prefix:number };
function parse(cidr:string):Range {
  const match=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(cidr);
  if(!match)throw new Error("Enter a valid IPv4 CIDR.");
  const octets=match.slice(1,5).map(Number);
  const prefix=Number(match[5]);
  if(octets.some(n=>n>255)||prefix<16||prefix>28)throw new Error("IPv4 prefix must be /16 through /28.");
  const start=octets.reduce((n,x)=>n*256+x,0);
  const size=2**(32-prefix);
  if(start%size!==0)throw new Error("CIDR must use its network address.");
  return {start,end:start+size-1,prefix};
}
function format(n:Range):string {
  return [24,16,8,0].map(s=>Math.floor(n.start/2**s)%256).join(".")+"/"+n.prefix;
}
export function proposedSubnets(vpcCidr:string,primaryCidr:string,alb:boolean,asg:boolean,rds:boolean){
  const vpc=parse(vpcCidr),primary=parse(primaryCidr);
  if(primary.start<vpc.start||primary.end>vpc.end)throw new Error("Subnet must belong to VPC.");
  if(alb&&primary.prefix>27)throw new Error("ALB requires a /27 or larger public subnet.");
  const used=[primary];
  function take(maxPrefix:number){
    for(let prefix=Math.max(vpc.prefix,24);prefix<=maxPrefix;prefix++){
      const size=2**(32-prefix);
      for(let start=vpc.start;start+size-1<=vpc.end;start+=size){
        const candidate={start,end:start+size-1,prefix};
        if(!used.some(n=>candidate.start<=n.end&&candidate.end>=n.start)){
          used.push(candidate);return format(candidate);
        }
      }
    }
    throw new Error("Not enough non-overlapping subnet space.");
  }
  const publicB=alb||asg?take(alb?27:28):null;
  const dbA=rds?take(28):null;
  const dbB=rds?take(28):null;
  return {publicA:format(primary),publicB,dbA,dbB};
}
