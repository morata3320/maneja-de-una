import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const root = 'http://127.0.0.1:8000';
const apiKey = 'change-this-development-key-at-least-32-characters';
const broker = 'http://127.0.0.1:15672/api';
const vhost = '%2Fcustomers';
const rabbitHeaders = {authorization:'Basic '+Buffer.from('platform:platform').toString('base64'),'content-type':'application/json'};
async function request(path, method='GET', body, token, status=200, extra={}) {
  const r=await fetch(root+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
  const t=await r.text();
  assert.equal(r.status,status,method+' '+path+' '+t);
  return t?JSON.parse(t):null;
}
async function rabbit(path,method='GET',body,status=200){
  const r=await fetch(broker+path,{method,headers:rabbitHeaders,...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
  const t=await r.text();
  assert.equal(r.status,status,method+' '+path+' '+t);
  return t?JSON.parse(t):null;
}
function sql(service,user,statement){
  return execFileSync('docker',['compose','-f','docker-compose.microservices.yml','--profile','full','exec','-T',service,'psql','-v','ON_ERROR_STOP=1','-U',user,'-d',user+'_db','-c',statement],{encoding:'utf8'});
}
// All data below is synthetic and inserted only in the ephemeral CI databases.
await rabbit('/queues/'+vhost+'/integration-smoke','PUT',{durable:false,auto_delete:false,arguments:{}},201);
for(const routing_key of ['branch.changed.v1','supplier.changed.v1','client.upserted.v1']) await rabbit('/bindings/'+vhost+'/e/maneja.domain.events/q/integration-smoke','POST',{routing_key,arguments:{}},201);
await request('/api/v3/clientes?email=ci%40example.test','GET',undefined,undefined,401);
const customer=await request('/api/v3/clientes','POST',{nombre:'Cliente CI',email:'ci@example.test',identificacion:'CI-1234',telefono:'0000000000',licencia:'CI-LICENSE'},undefined,201,{'x-api-key':apiKey});
assert.ok(customer.client_id);
assert.equal((await request('/api/v3/clientes?email=ci%40example.test','GET',undefined,undefined,200,{'x-api-key':apiKey})).client_id,customer.client_id);
const prefix='171234567';
const sum=prefix.split('').reduce((n,d,i)=>{const x=Number(d)*(i%2===0?2:1);return n+(x>9?x-9:x)},0);
const credentials={email:'migration-ci@example.test',password:'Integration123'};
const user=await request('/api/v2/auth/register','POST',{...credentials,firstName:'Usuario',lastName:'Prueba',cedula:prefix+((10-sum%10)%10),phone:'0990000000'},undefined,201);
assert.equal(user.role,'USER');
const login=await request('/api/v2/auth/login','POST',credentials);
assert.ok(login.accessToken);
const token=login.accessToken;
await request('/api/v2/favorites','GET',undefined,undefined,401);
await request('/api/v2/favorites','GET',undefined,'invalid-token',401);
await request('/api/v2/locations','POST',{name:'Prueba',city:'Quito',province:'Pichincha'},undefined,401);
await request('/api/v2/locations','POST',{name:'Prueba',city:'Quito',province:'Pichincha'},token,403);
sql('postgres-users','users',"UPDATE users SET role='ADMIN' WHERE email='migration-ci@example.test'");
const supplier=await request('/api/v2/suppliers','POST',{name:'Proveedor CI'},token,201);
const location=await request('/api/v2/locations','POST',{name:'Sucursal CI',city:'Quito',province:'Pichincha'},token,201);
const depot=await request('/api/v2/depots','POST',{supplierId:supplier.id,locationId:location.id,name:'Depósito CI'},token,201);
assert.equal((await request('/api/v2/depots/'+depot.id)).locationId,location.id);
const locations=await request('/api/v2/locations?page=1&limit=20');
assert.equal(locations.total,1);
await request('/api/v2/locations/'+location.id,'PATCH',{name:'Sucursal actualizada'},token);
const brand='10000000-0000-4000-8000-000000000001',model='10000000-0000-4000-8000-000000000002',category='10000000-0000-4000-8000-000000000003',vehicle='10000000-0000-4000-8000-000000000004';
sql('postgres-catalog','catalog',`INSERT INTO brands(id,name) VALUES('${brand}','Marca CI');INSERT INTO vehicle_models(id,brand_id,name) VALUES('${model}','${brand}','Modelo CI');INSERT INTO categories(id,name) VALUES('${category}','Categoría CI');INSERT INTO vehicles(id,brand_id,model_id,category_id,year,color,license_plate,transmission,fuel_type,seats,doors,price_per_day) VALUES('${vehicle}','${brand}','${model}','${category}',2025,'Blanco','CI-0001','MANUAL','GASOLINE',5,4,30);`);
assert.equal((await request('/api/v1/favorites/'+vehicle,'POST',undefined,token,201)).vehicleId,vehicle);
assert.equal((await request('/api/v1/favorites/'+vehicle,'POST',undefined,token,201)).vehicleId,vehicle);
assert.equal((await request('/api/v2/favorites','GET',undefined,token))[0].id,vehicle);
await request('/api/v2/favorites/'+vehicle,'POST',undefined,token,409);
await request('/api/v2/favorites/'+vehicle,'DELETE',undefined,token,204);
await request('/api/v2/favorites/'+vehicle,'DELETE',undefined,token,404);
await request('/api/v1/favorites/'+vehicle,'DELETE',undefined,token,204);
const seen=new Set();
for(let i=0;i<30;i++){
  const messages=await rabbit('/queues/'+vhost+'/integration-smoke/get','POST',{count:30,ackmode:'ack_requeue_false',encoding:'auto',truncate:100000});
  for(const item of messages){const event=JSON.parse(item.payload);assert.ok(event.event_id);seen.add(event.event_type);}
  if(['branch.changed.v1','supplier.changed.v1','client.upserted.v1'].every(e=>seen.has(e)))break;
  await new Promise(r=>setTimeout(r,1000));
}
for(const event of ['branch.changed.v1','supplier.changed.v1','client.upserted.v1'])assert.ok(seen.has(event),'Missing RabbitMQ event '+event);

// Real producer/consumer test: update metadata through the owning runtime.
const metadata=execFileSync('docker',['compose','-f','docker-compose.microservices.yml','--profile','full','exec','-T','catalog-service','node','--input-type=module','-e',`const r=await fetch('http://127.0.0.1:3106/api/v2/internal/vehicle-metadata/'+process.argv[1],{method:'PATCH',headers:{authorization:'Bearer '+process.argv[2],'content-type':'application/json'},body:JSON.stringify({description:'Vehiculo CI publicado'})});if(!r.ok)throw new Error(await r.text());console.log(await r.text());`,vehicle,token],{encoding:'utf8'});
assert.equal(JSON.parse(metadata).id,vehicle);
const listing=await request('/api/v2/listings','POST',{vehicle_id:vehicle,published_price:42.5},token,201);
async function waitProjection(predicate){
 for(let i=0;i<30;i++){
  const result=await request('/api/v2/search/listings?search=Vehiculo%20CI');
  if(predicate(result))return result;
  await new Promise(r=>setTimeout(r,1000));
 }
 assert.fail('Projection not updated');
}
const projected=await waitProjection(r=>r.data.some(v=>v.id===vehicle&&v.pricePerDay===42.5));
assert.equal(projected.availabilityVerified,false);
await request('/api/v2/listings/'+listing.id,'PATCH',{published_price:50},token);
await waitProjection(r=>r.data.some(v=>v.id===vehicle&&v.pricePerDay===50));
await request('/api/v2/listings/'+listing.id+'/visibility','PATCH',{visible:false},token);
await waitProjection(r=>!r.data.some(v=>v.id===vehicle));
const before=sql('postgres-search','search',"SELECT count(*) FROM search_inbox;");
assert.ok(Number(before.split('\n').map(s=>s.trim()).find(s=>/^\d+$/.test(s)))>=3);

sql('postgres-users','users',"UPDATE users SET status='SUSPENDED' WHERE email='migration-ci@example.test'");
await request('/api/v2/favorites','GET',undefined,token,401);
console.log('Distributed domain smoke passed (test consumer only).');
