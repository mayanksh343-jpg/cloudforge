import type { ServiceName } from "../services/api";

export const SERVICES: {id:ServiceName;name:string;category:string;description:string}[] = [
  {id:"s3",name:"Amazon S3",category:"Storage",description:"Private encrypted, versioned object storage."},
  {id:"rds",name:"Amazon RDS",category:"Database",description:"Private single-AZ MySQL, managed password."},
  {id:"alb",name:"Application Load Balancer",category:"Networking",description:"Public HTTP, two AZs, demo web endpoint; requires EC2."},
  {id:"asg",name:"EC2 Auto Scaling",category:"Compute",description:"Two-AZ group, CPU target tracking; replaces standalone EC2."},
  {id:"lambda",name:"AWS Lambda",category:"Compute",description:"Sample Python function, restricted execution role."},
  {id:"dynamodb",name:"Amazon DynamoDB",category:"Database",description:"On-demand key-value table with string id."},
  {id:"sqs",name:"Amazon SQS",category:"Messaging",description:"Encrypted standard message queue."},
  {id:"sns",name:"Amazon SNS",category:"Messaging",description:"Encrypted notification topic."},
  {id:"ecr",name:"Amazon ECR",category:"Containers",description:"Private repository, immutable tags, scan on push."},
  {id:"logs",name:"CloudWatch Logs",category:"Observability",description:"Log group with 30-day retention; no automatic ingestion."},
];
