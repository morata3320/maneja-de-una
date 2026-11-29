import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const base='http://127.0.0.1:8000';
const vehicle='10000000-0000-4000-8000-000000000004',reservation=randomUUID();
const start='2033-01-01T10:00:00Z',end='2033-01-02T10:00:00Z';
const compose=['compose','-f','docker-compose.microservices.yml','--profile','full','exec','-T'];
// Only the disposable integration fixture is reactivated.
execFileSync('docker',[...compose,'postgres-users','psql','-v','ON_ERROR_STOP=1','-U','users','-d','users_db','-c',"UPDATE users SET status='ACTIVE' WHERE email='migration-ci@example.test'"]);
const login=await fetch(base+'/api/v2/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'migration-ci@example.test',password:'Integration123'})});
assert.equal(login.status,200);
const {accessToken}=await login.json();assert.ok(accessToken);
const auth={authorization:'Bearer '+accessToken};
async function graph(query,variables={},authenticated=true){
 const r=await fetch(base+'/graphql',{method:'POST',headers:{'content-type':'application/json',...(authenticated?auth:{})},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(10000)});
 return {status:r.status,body:await r.json()};
}
const query='query Check($v:ID!,$s:String!,$e:String!){intervalCheck(vehicleId:$v,startsAt:$s,endsAt:$e){blocked checkedAt availabilityVerified}}';
const vars={v:vehicle,s:start,e:end};
const pub=await graph('query($id:ID!){vehicle(id:$id){id brand pricePerDay} vehicles(limit:2){total data{id}}}',{id:vehicle},false);
assert.equal(pub.status,200);assert.ok(!pub.body.errors,JSON.stringify(pub.body));assert.equal(pub.body.data.vehicle.id,vehicle);
const privateQuery=await graph('{me{id} myFavorites{id}}');assert.ok(!privateQuery.body.errors,JSON.stringify(privateQuery.body));assert.ok(privateQuery.body.data.me.id);
assert.equal((await graph('{me{id}}',{},false)).body.errors[0].extensions.code,'UNAUTHENTICATED');
assert.equal((await graph('{vehicles(limit:500){data{id}}}')).body.errors[0].extensions.code,'BAD_USER_INPUT');
const wsdl=await fetch(base+'/soap/inventory?wsdl');assert.equal(wsdl.status,200);assert.match(await wsdl.text(),/InventorySoapBinding/);
const xsd=await fetch(base+'/soap/inventory?xsd');assert.equal(xsd.status,200);assert.match(await xsd.text(),/availabilityVerified/);
function envelope(){return '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" xmlns:i="urn:maneja:inventory:v1"><s:Body><i:CheckIntervalRequest><i:vehicleId>'+vehicle+'</i:vehicleId><i:startsAt>'+start+'</i:startsAt><i:endsAt>'+end+'</i:endsAt></i:CheckIntervalRequest></s:Body></s:Envelope>';}
async function soap(xml,authenticated=true){
 const r=await fetch(base+'/soap/inventory',{method:'POST',headers:{'content-type':'text/xml; charset=utf-8',soapaction:'"urn:maneja:inventory:v1:CheckInterval"',...(authenticated?auth:{})},body:xml,signal:AbortSignal.timeout(10000)});return {status:r.status,xml:await r.text()};
}
assert.equal((await soap(envelope(),false)).status,401);
assert.equal((await soap('<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]>'+envelope())).status,500);
function internal(action,body){
 const script=`const r=await fetch('http://localhost:3108/api/internal/availability/'+process.argv[1],{method:'POST',headers:{'content-type':'application/json','x-internal-service-key':process.env.INTERNAL_SERVICE_KEY},body:process.argv[2]});if(!r.ok)throw new Error(await r.text());console.log(await r.text());`;
 return JSON.parse(execFileSync('docker',[...compose,'availability-service','node','--input-type=module','-e',script,action,JSON.stringify(body)],{encoding:'utf8'}));
}
async function compare(blocked){
 const g=await graph(query,vars);assert.equal(g.status,200);assert.ok(!g.body.errors,JSON.stringify(g.body));assert.equal(g.body.data.intervalCheck.blocked,blocked);assert.equal(g.body.data.intervalCheck.availabilityVerified,false);
 const s=await soap(envelope());assert.equal(s.status,200,s.xml);assert.ok(s.xml.includes('<mdu:blocked>'+blocked+'</mdu:blocked>'));assert.match(s.xml,/<mdu:availabilityVerified>false<\/mdu:availabilityVerified>/);
}
await compare(false);
try{
 assert.equal(internal('reserve',{vehicle_id:vehicle,reservation_id:reservation,starts_at:start,ends_at:end}).reserved,true);
 await compare(true);
}finally{internal('release',{reservation_id:reservation});}
await compare(false);
const raw=execFileSync('docker',[...compose,'integration-esb','node','--input-type=module','-e',`import grpc from '@grpc/grpc-js';import loader from '@grpc/proto-loader';const def=grpc.loadPackageDefinition(loader.loadSync('contracts/inventory.v1.proto',{keepCase:true,defaults:true}));const c=new def.maneja.inventory.v1.InventoryService('availability-service:50051',grpc.credentials.createInsecure());const code=await new Promise(resolve=>c.checkInterval(JSON.parse(process.argv[1]),new grpc.Metadata(),{deadline:Date.now()+3000},e=>resolve(e?.code)));c.close();console.log(code);`,JSON.stringify({vehicle_id:vehicle,starts_at:start,ends_at:end})],{encoding:'utf8'});
assert.equal(Number(raw.trim()),16);
console.log('GraphQL, SOAP and gRPC checks against the same persisted interval passed.');
