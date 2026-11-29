import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const base='https://localhost:8443';
const prefix='171234567',sum=prefix.split('').reduce((n,d,i)=>{const x=Number(d)*(i%2===0?2:1);return n+(x>9?x-9:x)},0);
const email='transport-ci@example.test',password='Transport123';
async function call(path,body,status=200){
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});const t=await r.text();assert.equal(r.status,status,t);return JSON.parse(t);
}
await call('/api/v2/auth/register',{email,password,firstName:'TLS',lastName:'Prueba',cedula:prefix+((10-sum%10)%10),phone:'0990000000'},201);
const {accessToken}=await call('/api/v2/auth/login',{email,password});
const id=randomUUID(),start='2033-01-01T10:00:00Z',end='2033-01-02T10:00:00Z';
const xml='<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" xmlns:i="urn:maneja:inventory:v1"><s:Body><i:CheckIntervalRequest><i:vehicleId>'+id+'</i:vehicleId><i:startsAt>'+start+'</i:startsAt><i:endsAt>'+end+'</i:endsAt></i:CheckIntervalRequest></s:Body></s:Envelope>';
const response=await fetch(base+'/soap/inventory',{method:'POST',headers:{'content-type':'text/xml',authorization:'Bearer '+accessToken},body:xml,signal:AbortSignal.timeout(10000)});
const soap=await response.text();assert.equal(response.status,200,soap);assert.match(soap,/<mdu:blocked>false<\/mdu:blocked>/);
const script=`import grpc from '@grpc/grpc-js';import loader from '@grpc/proto-loader';import {readFileSync} from 'node:fs';const d=grpc.loadPackageDefinition(loader.loadSync('contracts/inventory.v1.proto',{keepCase:true,defaults:true}));const target='availability-service:50051';const args=JSON.parse(process.argv[1]);const metadata=new grpc.Metadata();metadata.set('x-internal-service-key',process.env.INTERNAL_SERVICE_KEY);for(const cred of [grpc.credentials.createInsecure(),grpc.credentials.createSsl(readFileSync('/certs/ca.crt'))]){const c=new d.maneja.inventory.v1.InventoryService(target,cred);const code=await new Promise(r=>c.checkInterval(args,metadata,{deadline:Date.now()+2500},e=>r(e?.code??0)));c.close();if(code===0)throw Error('gRPC accepted missing client certificate');}console.log('mTLS negative tests passed');`;
execFileSync('docker',['compose','exec','-T','integration-esb','node','--input-type=module','-e',script,JSON.stringify({vehicle_id:id,starts_at:start,ends_at:end})],{stdio:'inherit'});
const headers={authorization:'Basic '+Buffer.from('platform:platform').toString('base64')};
let connections=[];
for(let i=0;i<40;i++){
 const r=await fetch('http://127.0.0.1:15672/api/connections',{headers,signal:AbortSignal.timeout(5000)});assert.ok(r.ok);
 connections=await r.json();if(connections.length>0&&connections.every(c=>c.ssl===true))break;
 await new Promise(r=>setTimeout(r,1000));
}
assert.ok(connections.length>0,'No AMQP client connections');assert.ok(connections.every(c=>c.ssl===true),'AMQP cleartext connection detected');
console.log('Trusted HTTPS, SOAP over authenticated mTLS gRPC, and AMQPS connections smoke passed.');
