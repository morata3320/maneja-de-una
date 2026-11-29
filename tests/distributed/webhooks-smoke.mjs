import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {createServer} from 'node:http';
import {SignJWT} from 'jose';
const owner='ci-webhook-'+randomUUID(),other='ci-other-'+randomUUID(),secret='ci-test-signing-secret';
const token=async(sub,scope)=>new SignJWT({scope}).setProtectedHeader({alg:'HS256'}).setIssuer(process.env.AUTH_ISSUER).setAudience(process.env.AUTH_AUDIENCE).setSubject(sub).setIssuedAt().setExpirationTime('10m').sign(new TextEncoder().encode(process.env.AUTOS_LOCAL_JWT_SECRET));
const ownerToken=await token(owner,'autos:webhooks'),otherToken=await token(other,'autos:webhooks'),badToken=await token(owner,'autos:read');
const received=[];
const server=createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;received.push({payload:JSON.parse(body),signature:req.headers['x-webhook-signature'],body});res.writeHead(200);res.end('ok');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/callback',id=randomUUID(),otherId=randomUUID();
async function request(path,method='GET',body,auth,status=200){const r=await fetch('http://127.0.0.1:3113/autos/v1/webhooks'+path,{method,headers:{'content-type':'application/json',...(auth?{authorization:'Bearer '+auth}:{})},...(body?{body:JSON.stringify(body)}:{})});const t=await r.text();assert.equal(r.status,status,t);return t?JSON.parse(t):null;}
async function saga(path,method='GET',body,idem){const r=await fetch('http://reservations-service:3110/api/internal/reservations'+path,{method,headers:{'content-type':'application/json','x-internal-service-key':'integration-only-internal-service-key-change-before-production',...(idem?{'idempotency-key':idem}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw new Error(await r.text());return r.json();}
async function wait(fn){for(let i=0;i<60;i++){if(await fn())return;await new Promise(r=>setTimeout(r,1000));}assert.fail('Webhook/saga timeout');}
try{
 await request('','GET',undefined,undefined,401);await request('','GET',undefined,badToken,403);
 const sub={id,url,events:['CAR_ORDER_CONFIRMED','CAR_ORDER_CANCELLED'],secret};
 const created=await request('','POST',sub,ownerToken,201);assert.ok(!('secret' in created));
 await request('','POST',{...sub,id:otherId},otherToken,201);
 assert.deepEqual((await request('','GET',undefined,ownerToken)).map(x=>x.id),[id]);
 await request('/'+id,'DELETE',undefined,otherToken,204);
 assert.equal((await request('','GET',undefined,ownerToken)).length,1);
 const order=await saga('/request','POST',{vehicle_id:'10000000-0000-4000-8000-000000000004',client_id:randomUUID(),owner_id:owner,correlation_id:randomUUID(),pickup_at:'2032-01-01T10:00:00Z',dropoff_at:'2032-01-02T10:00:00Z'},randomUUID());
 await wait(async()=> (await saga('/'+order.reservation_id)).status==='PENDING_PAYMENT');
 await saga('/'+order.reservation_id+'/pay','POST');
 await wait(()=>received.some(x=>x.payload.eventType==='CAR_ORDER_CONFIRMED'));
 await saga('/'+order.reservation_id+'/cancel','POST');
 await wait(()=>received.some(x=>x.payload.eventType==='CAR_ORDER_CANCELLED'));
 await new Promise(r=>setTimeout(r,2500));
 assert.equal(received.length,2);
 for(const item of received){assert.equal(item.payload.resourceId,order.reservation_id);assert.equal(item.signature,createHmac('sha256',secret).update(item.body).digest('hex'));assert.ok(!('client_id' in item.payload.data));}
 await request('/'+id,'DELETE',undefined,ownerToken,204);assert.equal((await request('','GET',undefined,ownerToken)).length,0);
 console.log('Scoped subscriptions, signed delivery and real saga events passed.');
}finally{await new Promise(resolve=>server.close(resolve));}
