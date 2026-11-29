import assert from 'node:assert/strict';
const base='http://127.0.0.1:8000/api/v2/vehicles';
const id='10000000-0000-4000-8000-000000000004';
async function get(path,accept){const r=await fetch(base+path,{headers:{accept},signal:AbortSignal.timeout(10000)});assert.equal(r.status,200,await r.clone().text());assert.match(r.headers.get('vary')??'',/Accept/i);return {type:r.headers.get('content-type'),data:await r.json()};}
const normal=await get('/'+id,'application/json');
assert.match(normal.type,/application\/json/);assert.equal(normal.data.id,id);
const hal=await get('/'+id,'application/hal+json');
assert.match(hal.type,/application\/hal\+json/);assert.equal(hal.data.id,id);assert.equal(hal.data._links.self.href,'/api/v2/vehicles/'+id);
const ld=await get('/'+id,'application/ld+json');
assert.match(ld.type,/application\/ld\+json/);assert.equal(ld.data['@type'],'Vehicle');assert.equal(ld.data.identifier,id);assert.equal(ld.data['@id'],'urn:maneja:vehicle:'+id);assert.equal(ld.data.availabilityVerified,false);
assert.ok(!('licensePlate' in hal.data));assert.ok(!('licensePlate' in ld.data));
const list=await get('?page=1&limit=5','application/json');assert.ok(Array.isArray(list.data.data));
const listHal=await get('?page=1&limit=5','application/hal+json');assert.ok(Array.isArray(listHal.data._embedded.vehicles));assert.equal(listHal.data.total,list.data.total);
const listLd=await get('?page=1&limit=5','application/ld+json');assert.equal(listLd.data['@type'],'ItemList');assert.equal(listLd.data.total,list.data.total);
assert.match((await get('/'+id,'application/json;q=0.5, application/ld+json;q=0.9')).type,/application\/ld\+json/);
console.log('JSON compatibility, HAL navigation and JSON-LD semantic projection smoke passed.');
