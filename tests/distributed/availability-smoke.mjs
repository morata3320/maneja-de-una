import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base='http://127.0.0.1:3108/api/internal/availability';
async function call(action,body){
 const r=await fetch(base+'/'+action,{method:'POST',headers:{'content-type':'application/json','x-internal-service-key':process.env.INTERNAL_SERVICE_KEY},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 return {status:r.status,body:await r.json()};
}
const vehicle=randomUUID(), first=randomUUID(), second=randomUUID();
const iso=(h)=>new Date(Date.UTC(2030,0,1,h)).toISOString();
const range=(reservation_id,start,end,vehicle_id=vehicle)=>({reservation_id,vehicle_id,starts_at:iso(start),ends_at:iso(end)});
const results=await Promise.all([call('reserve',range(first,8,10)),call('reserve',range(second,8,10))]);
assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
const winner=results[0].status===201?first:second;
assert.equal((await call('reserve',range(winner,8,10))).body.idempotent,true);
assert.equal((await call('reserve',range(winner,8,11))).status,409);
assert.equal((await call('deliver',{reservation_id:winner,delivered_at:iso(8)})).status,201);
assert.equal((await call('reserve',range(randomUUID(),11,12))).status,409);
assert.equal((await call('release',{reservation_id:winner})).status,409);
assert.equal((await call('release',{reservation_id:winner,returned_at:iso(11)})).body.cooldown_ends_at,iso(13));
assert.equal((await call('reserve',range(randomUUID(),12,13))).status,409);
const next=randomUUID();
assert.equal((await call('reserve',range(next,13,14))).status,201);
assert.equal((await call('reserve',range(randomUUID(),14,15))).status,201);
assert.equal((await call('reserve',range(winner,8,10))).status,409);
console.log('Availability concurrency, delivery and cooldown smoke passed.');

const hv=randomUUID(),hid=randomUUID(),owner='booking-ci';
const h={hold_id:hid,search_id:randomUUID(),vehicle_id:hv,owner_id:owner,starts_at:iso(8),ends_at:iso(10)};
const placed=await call('hold',h);assert.equal(placed.status,201);assert.equal(placed.body.status,'HELD');
assert.equal((await call('hold',h)).body.expires_at,placed.body.expires_at);
assert.equal((await call('reserve',range(randomUUID(),8,10,hv))).status,409);
const holdReservation=randomUUID();
assert.equal((await call('reserve',{...range(holdReservation,8,10,hv),hold_id:hid,owner_id:'other'})).status,409);
assert.equal((await call('reserve',{...range(holdReservation,8,10,hv),hold_id:hid,owner_id:owner})).status,201);
assert.equal((await call('reserve',{...range(holdReservation,8,10,hv),hold_id:hid,owner_id:owner})).body.idempotent,true);
assert.equal((await call('hold',h)).status,409);
assert.equal((await call('release',{reservation_id:holdReservation})).status,201);
assert.equal((await call('reserve',range(randomUUID(),8,10,hv))).status,201);
console.log('Hold creation, ownership, contention and atomic conversion smoke passed.');
