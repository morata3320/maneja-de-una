import assert from 'node:assert/strict';
const root='http://127.0.0.1:8000/autos/v1';
async function post(path,body,affiliate='123',expected=200){
 const r=await fetch(root+path,{method:'POST',headers:{'content-type':'application/json',...(affiliate===null?{}:{'x-affiliate-id':affiliate})},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return {data,cache:r.headers.get('cache-control')};
}
await post('/suppliers',{},null,400);
await post('/details',{maximum_results:'1'},'123',400);
const suppliers=await post('/suppliers',{maximum_results:1});
assert.equal(suppliers.cache,'public, max-age=3600');
assert.ok(suppliers.data.request_id);assert.ok(suppliers.data.data.length>0);
assert.equal(typeof suppliers.data.data[0].supplier_id,'number');
const sid=suppliers.data.data[0].supplier_id;
assert.ok((await post('/suppliers',{suppliers:[sid]})).data.data.every(x=>x.supplier_id===sid));
const branches=await post('/depots',{maximum_results:1});
assert.ok(branches.data.data.length>0);assert.ok(branches.data.data[0].location);
const next=branches.data.metadata.next_page;
if(next){await post('/depots',{maximum_results:1,page:next});await post('/depots',{maximum_results:1,page:next},'456',400);}
await post('/depots',{page:'invalid'},'123',400);
assert.ok(Array.isArray((await post('/depots/reviews/scores',{})).data.data));
const details=await post('/details',{maximum_results:10});assert.ok(details.data.data.some(x=>x.vehicle_id==='10000000-0000-4000-8000-000000000004'));
assert.ok(details.data.data.every(x=>!('licensePlate' in x)));
const constants=await post('/constants',{constants:['transmission','fuel_types']});
assert.deepEqual(constants.data.data.transmission,['MANUAL','AUTOMATIC']);
assert.deepEqual(Object.keys(constants.data.data).sort(),['fuel_types','transmission']);
await post('/constants',{constants:['unknown']},'123',400);
console.log('Autos V1 reference APIs, affiliate validation, filters and signed pagination smoke passed.');
