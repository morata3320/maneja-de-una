import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root='http://127.0.0.1:8000/autos/v1';
const vehicle='10000000-0000-4000-8000-000000000004';
const compose=['compose','-f','docker-compose.microservices.yml','--profile','full','exec','-T'];
function token(scope){
 return execFileSync('docker',[...compose,'search-service','node','--input-type=module','-e',`import {SignJWT} from 'jose';console.log(await new SignJWT({scope:process.argv[1]}).setProtectedHeader({alg:'HS256'}).setIssuer(process.env.AUTH_ISSUER).setAudience(process.env.AUTH_AUDIENCE).setSubject('booking-search-ci').setIssuedAt().setExpirationTime('5m').sign(new TextEncoder().encode(process.env.AUTOS_LOCAL_JWT_SECRET)));`,scope],{encoding:'utf8'}).trim();
}
async function post(path,body,{affiliate='123',auth,status=200}={}){
 const r=await fetch(root+path,{method:'POST',headers:{'content-type':'application/json','x-affiliate-id':affiliate,...(auth?{authorization:'Bearer '+auth}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const json=await r.json();assert.equal(r.status,status,JSON.stringify(json));return json;
}
const searchBody={booker:{country:'ec'},currency:'USD',driver:{age:30},route:{pickup:{datetime:'2035-01-05T10:00:00-05:00',location:{}},dropoff:{datetime:'2035-01-07T10:00:00-05:00',location:{}}},maximum_results:10};
await post('/search',{...searchBody,driver:{age:17}},{status:400});
await post('/search',{...searchBody,currency:'EUR'},{status:400});
const first=await post('/search',searchBody);
const item=first.data.find(x=>x.vehicle_id===vehicle);assert.ok(item,'fixture vehicle missing');assert.equal(item.price,60);assert.ok(first.search_token);
const hold={vehicle_id:vehicle,search_token:first.search_token};
const book=token('autos:book');
await post('/orders/hold',hold,{status:401});
await post('/orders/hold',hold,{auth:token('autos:read'),status:403});
await post('/orders/hold',{...hold,search_token:randomUUID()},{auth:book,status:409});
const h=await post('/orders/hold',hold,{auth:book});assert.equal(h.status,'HELD');assert.ok(h.hold_id);assert.ok(Date.parse(h.expires_at)>Date.now());
await post('/orders/hold',hold,{auth:book,status:409});
assert.ok(!(await post('/search',searchBody)).data.some(x=>x.vehicle_id===vehicle));
const later={...searchBody,route:{pickup:{datetime:'2035-01-07T10:00:00-05:00',location:{}},dropoff:{datetime:'2035-01-09T10:00:00-05:00',location:{}}}};
assert.ok((await post('/search',later)).data.some(x=>x.vehicle_id===vehicle));
console.log('Autos V1 search, scopes, token and hold contention smoke passed.');
