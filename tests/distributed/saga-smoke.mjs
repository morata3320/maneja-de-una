import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base='http://127.0.0.1:3110/api/internal/reservations';
const key=process.env.INTERNAL_SERVICE_KEY;
assert.ok(key);
async function request(path,method='GET',body,idem,expected=200,auth=true){
 const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(auth?{'x-internal-service-key':key}:{}),...(idem?{'idempotency-key':idem}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 const t=await r.text();assert.equal(r.status,expected,method+' '+path+' '+t);return t?JSON.parse(t):null;
}
async function wait(id,status){
 for(let i=0;i<60;i++){const r=await request('/'+id);if(r.status===status)return r;if(r.status==='REJECTED'&&status!=='REJECTED')assert.fail('Unexpected rejection');await new Promise(r=>setTimeout(r,1000));}
 assert.fail('Saga did not reach '+status+': '+JSON.stringify(await request('/'+id)));
}
const vehicle='10000000-0000-4000-8000-000000000004';
const body={vehicle_id:vehicle,client_id:randomUUID(),pickup_at:'2031-01-01T10:00:00Z',dropoff_at:'2031-01-03T10:00:00Z',correlation_id:'ci-'+randomUUID()};
const idem=randomUUID();
await request('/request','POST',body,idem,401,false);
await request('/request','POST',body,'invalid',400);
const [a,b]=await Promise.all([request('/request','POST',body,idem,201),request('/request','POST',body,idem,201)]);
assert.equal(a.reservation_id,b.reservation_id);
assert.equal([a,b].filter(x=>x.idempotent).length,1);
await request('/request','POST',{...body,dropoff_at:'2031-01-04T10:00:00Z'},idem,409);
const reserved=await wait(a.reservation_id,'PENDING_PAYMENT');
assert.equal(reserved.amount,60);assert.equal(reserved.payment_id,null);
const conflict=await request('/request','POST',{...body,correlation_id:randomUUID()},randomUUID(),201);
await wait(conflict.reservation_id,'REJECTED');
await request('/'+a.reservation_id+'/pay','POST',undefined,undefined,201);
const paid=await wait(a.reservation_id,'CONFIRMED');assert.ok(paid.payment_id);
await request('/'+a.reservation_id+'/pay','POST',undefined,undefined,201);
assert.equal((await request('/'+a.reservation_id)).payment_id,paid.payment_id);
await request('/'+a.reservation_id+'/cancel','POST',undefined,undefined,201);
const cancelled=await wait(a.reservation_id,'CANCELLED');assert.equal(cancelled.saga.state,'COMPENSATED');
await request('/'+a.reservation_id+'/cancel','POST',undefined,undefined,201);
const next=await request('/request','POST',body,randomUUID(),201);
await wait(next.reservation_id,'PENDING_PAYMENT');
await request('/'+next.reservation_id+'/cancel','POST',undefined,undefined,201);
assert.equal((await wait(next.reservation_id,'CANCELLED')).payment_id,null);
console.log('Persistent Saga: explicit payment, idempotency, contention and cancellation compensation passed.');
