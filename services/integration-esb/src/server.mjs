import http from 'node:http';
import {readFileSync} from 'node:fs';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import grpc from '@grpc/grpc-js';
import loader from '@grpc/proto-loader';
import {parseSoap,soapResult,soapFault} from './soap.mjs';
const secret=process.env.INTERNAL_SERVICE_KEY;
if(!secret||secret.length<32)throw new Error('INTERNAL_SERVICE_KEY required');
const definition=grpc.loadPackageDefinition(loader.loadSync('contracts/inventory.v1.proto',{keepCase:true,defaults:true}));
const credentials=process.env.GRPC_TLS==='true'?grpc.credentials.createSsl(readFileSync(process.env.GRPC_CA_FILE),readFileSync(process.env.GRPC_KEY_FILE),readFileSync(process.env.GRPC_CERT_FILE)):grpc.credentials.createInsecure();
if(process.env.NODE_ENV==='production'&&process.env.GRPC_TLS!=='true')throw new Error('gRPC mTLS required');
const client=new definition.maneja.inventory.v1.InventoryService(process.env.AVAILABILITY_GRPC_TARGET??'availability-service:50051',credentials,{'grpc.max_receive_message_length':16384,'grpc.max_send_message_length':16384});
const wsdl=readFileSync('contracts/inventory.v1.wsdl','utf8'),xsd=readFileSync('contracts/inventory.v1.xsd','utf8');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
class Failure extends Error{constructor(status,message){super(message);this.status=status;}}
function internal(req){const v=req.headers['x-internal-service-key'];if(typeof v!=='string')return false;const a=Buffer.from(v),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b);}
function correlation(req){const v=req.headers['x-correlation-id'];return typeof v==='string'&&/^[a-zA-Z0-9._:-]{1,128}$/.test(v)?v:randomUUID();}
function tracing(req){const t=req.headers.traceparent;return typeof t==='string'&&/^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/.test(t)?t:undefined;}
async function read(req){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384)throw new Failure(413,'Request too large');chunks.push(chunk);}return Buffer.concat(chunks).toString('utf8');}
function send(res,status,body,type='application/json'){res.writeHead(status,{'content-type':type+'; charset=utf-8','cache-control':'no-store'});res.end(type==='application/json'?JSON.stringify(body):body);}
async function user(req){
 const a=req.headers.authorization;if(typeof a!=='string'||!/^Bearer [^\s]+$/i.test(a))throw new Failure(401,'Authentication required');
 const base=process.env.USERS_SERVICE_URL;if(!base)throw new Failure(503,'Identity service unavailable');
 let r;try{r=await fetch(new URL('/api/v2/auth/identity',base),{headers:{authorization:a,'x-correlation-id':correlation(req),...(tracing(req)?{traceparent:tracing(req)}:{})},signal:AbortSignal.timeout(3000),redirect:'error'});}catch{throw new Failure(503,'Identity service unavailable');}
 if(r.status===401||r.status===403)throw new Failure(r.status,'Access denied');if(!r.ok)throw new Failure(503,'Identity service unavailable');
 const identity=await r.json();if(identity?.status!=='ACTIVE'||typeof identity?.id!=='string')throw new Failure(401,'Invalid identity');
}
function validate(b){
 if(!b||typeof b.vehicle_id!=='string'||!uuid.test(b.vehicle_id)||typeof b.starts_at!=='string'||typeof b.ends_at!=='string'||![b.starts_at,b.ends_at].every(x=>x.length<=50&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(x)&&Number.isFinite(Date.parse(x)))||Date.parse(b.starts_at)>=Date.parse(b.ends_at))throw new Failure(400,'Invalid interval');
 return {vehicle_id:b.vehicle_id,starts_at:new Date(b.starts_at).toISOString(),ends_at:new Date(b.ends_at).toISOString()};
}
async function check(b,req){
 const input=validate(b),metadata=new grpc.Metadata();metadata.set('x-internal-service-key',secret);metadata.set('x-correlation-id',correlation(req));if(tracing(req))metadata.set('traceparent',tracing(req));
 const result=await new Promise((resolve,reject)=>client.checkInterval(input,metadata,{deadline:Date.now()+3000},(e,r)=>e?reject(new Failure(e.code===grpc.status.INVALID_ARGUMENT?400:503,'Inventory check failed')):resolve(r)));
 if(typeof result?.blocked!=='boolean'||!Number.isFinite(Date.parse(result.checked_at)))throw new Failure(503,'Invalid inventory response');
 return {...result,availability_verified:false};
}
const server=http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost');const soap=path.pathname==='/soap/inventory';res.setHeader('x-correlation-id',correlation(req));
 try{
  if(req.method==='GET'&&path.pathname==='/health/live')return send(res,200,{status:'ok'});
  if(req.method==='GET'&&soap&&path.searchParams.has('wsdl'))return send(res,200,wsdl,'text/xml');
  if(req.method==='GET'&&soap&&path.searchParams.has('xsd'))return send(res,200,xsd,'text/xml');
  if(req.method==='POST'&&path.pathname==='/internal/inventory/check'){
   if(!internal(req))throw new Failure(401,'Invalid service identity');
   let body;try{body=JSON.parse(await read(req));}catch(e){if(e instanceof Failure)throw e;throw new Failure(400,'Invalid JSON');}
   return send(res,200,await check(body,req));
  }
  if(req.method==='POST'&&soap){
   await user(req);
   if(!/^text\/xml(?:;|$)/i.test(req.headers['content-type']??''))throw new Failure(415,'SOAP 1.1 requires text/xml');
   const action=req.headers.soapaction;if(action!==undefined&&String(action).replace(/^"|"$/g,'')!=='urn:maneja:inventory:v1:CheckInterval')throw new Failure(400,'Invalid SOAPAction');
   const xml=await read(req);let body;try{body=parseSoap(xml);}catch{throw new Failure(400,'Invalid SOAP request');}
   return send(res,200,soapResult(await check(body,req)),'text/xml');
  }
  return send(res,404,{error:'Not found'});
 }catch(e){const status=e instanceof Failure?e.status:500;const message=e instanceof Failure?e.message:'Internal failure';if(!res.headersSent)send(res,soap?status===400?500:status:status,soap?soapFault(status<500?'Client':'Server',message):{error:message},soap?'text/xml':'application/json');}
});
server.requestTimeout=10000;server.headersTimeout=5000;server.listen(Number(process.env.PORT??3120),'0.0.0.0');
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{client.close();server.close();});
