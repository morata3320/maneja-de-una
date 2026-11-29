import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const base='http://127.0.0.1:8000';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,seconds=90){
 for(let i=0;i<seconds;i++){
  try{const v=await fn();if(v)return v;}catch{/* wait for asynchronous export */}
  await delay(1000);
 }
 assert.fail('Timed out: '+label);
}
async function req(path,body,token,traceparent,expected=200){
 const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),...(traceparent?{traceparent}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
 const t=await r.text();assert.equal(r.status,expected,t);return JSON.parse(t);
}
const prefix='171234567',sum=prefix.split('').reduce((n,d,i)=>{const x=Number(d)*(i%2===0?2:1);return n+(x>9?x-9:x)},0);
const email='telemetry-ci@example.test',password='Telemetry123';
await req('/api/v2/auth/register',{email,password,firstName:'Trace',lastName:'Prueba',cedula:prefix+((10-sum%10)%10),phone:'0990000000'},undefined,undefined,201);
execFileSync('docker',['compose','exec','-T','postgres-users','psql','-v','ON_ERROR_STOP=1','-U','users','-d','users_db','-c',"UPDATE users SET role='ADMIN' WHERE email='telemetry-ci@example.test'"]);
const {accessToken}=await req('/api/v2/auth/login',{email,password});
assert.ok(accessToken);
const traceId=randomBytes(16).toString('hex'),parent='00-'+traceId+'-'+randomBytes(8).toString('hex')+'-01';
const brand=await req('/api/v2/brands',{name:'Observability CI'},accessToken,parent,201);
assert.ok(brand.id);
const traceData=await until(async()=>{
 const r=await fetch('http://127.0.0.1:16686/api/traces/'+traceId,{signal:AbortSignal.timeout(3000)});
 if(!r.ok)return false;
 const t=(await r.json()).data?.[0];if(!t)return false;
 const names=new Set(Object.values(t.processes).map(p=>p.serviceName));
 return names.has('catalog-service')&&names.has('search-service')&&t.spans.some(s=>s.operationName==='catalog.reference-changed.v1 publish')&&t.spans.some(s=>s.operationName==='catalog.reference-changed.v1 process')?t:false;
},'HTTP -> persisted outbox -> RabbitMQ -> Search trace');
assert.ok(traceData.spans.length>=3);
const metric=await until(async()=>{
 const q=new URLSearchParams({query:'maneja_http_requests_total{service_name="catalog-service"}'});
 const r=await fetch('http://127.0.0.1:9090/api/v1/query?'+q,{signal:AbortSignal.timeout(3000)});
 return (await r.json()).data?.result?.some(x=>Number(x.value[1])>0);
},'Prometheus request counter');
assert.ok(metric);
const log=await until(async()=>{
 const r=await fetch('http://127.0.0.1:9200/maneja-logs-*/_search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:{bool:{filter:[{term:{'trace_id.keyword':traceId}},{term:{'service.keyword':'catalog-service'}}]}}}),signal:AbortSignal.timeout(3000)});
 if(!r.ok)return false;
 return (await r.json()).hits?.hits?.[0]?._source;
},'Logstash -> Elasticsearch correlated log');
assert.equal(log.trace_id,traceId);assert.equal(log.kind,'http_access');assert.ok(!('authorization' in log));assert.ok(!('body' in log));
console.log('Observability smoke passed: one trace, persisted AMQP propagation, metric and correlated log.');
