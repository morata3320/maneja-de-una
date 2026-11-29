import assert from 'node:assert/strict';
import {createPublicKey,verify,randomUUID} from 'node:crypto';
const base=process.env.SECURITY_GATEWAY_URL??'http://127.0.0.1:8000';
async function call(path,{body,token,method=body===undefined?'GET':'POST',status=200}={}){
 const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
 const text=await r.text();assert.equal(r.status,status,path+' '+text);return text?JSON.parse(text):null;
}
const {accessToken}=await call('/api/v2/auth/login',{body:{email:'migration-ci@example.test',password:'Integration123'}});
const [h,p,s]=accessToken.split('.');
const header=JSON.parse(Buffer.from(h,'base64url')),payload=JSON.parse(Buffer.from(p,'base64url'));
assert.equal(header.alg,'RS256');assert.equal(payload.iss,'urn:maneja:internal');assert.equal(payload.aud,'maneja-web');
const {keys}=await call('/api/v2/auth/jwks');
const key=keys.find(k=>k.kid===header.kid);assert.ok(key);assert.equal(key.kty,'RSA');assert.ok(!('d' in key));assert.ok(!('p' in key));assert.equal(verify('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key,format:'jwk'}),Buffer.from(s,'base64url')),true);
const identity=await call('/api/v2/auth/identity',{token:accessToken});assert.deepEqual(Object.keys(identity).sort(),['id','role','status']);assert.equal(identity.status,'ACTIVE');
const forgedPayload=Buffer.from(JSON.stringify({...payload,role:'ADMIN',sub:randomUUID()})).toString('base64url');
await call('/api/v2/auth/me',{token:h+'.'+forgedPayload+'.'+s,status:401});
const prefix='171234568';const sum=prefix.split('').reduce((n,d,i)=>{const x=Number(d)*(i%2===0?2:1);return n+(x>9?x-9:x)},0);
const b={email:'security-other@example.test',password:'Security123'};
await call('/api/v2/auth/register',{body:{...b,firstName:'Seguridad',lastName:'Prueba',cedula:prefix+((10-sum%10)%10),phone:'0990000001'},status:201});
const other=(await call('/api/v2/auth/login',{body:b})).accessToken;
await call('/api/v2/brands',{body:{name:'Unauthorized CI'},token:other,status:403});
const vehicle='10000000-0000-4000-8000-000000000004';
await call('/api/v1/favorites/'+vehicle,{method:'POST',token:accessToken,status:201});
assert.ok((await call('/api/v1/favorites',{token:accessToken})).some(x=>x.vehicleId===vehicle));
assert.ok(!(await call('/api/v1/favorites',{token:other})).some(x=>x.vehicleId===vehicle));
await call('/api/v2/favorites/'+vehicle,{method:'DELETE',token:other,status:404});
await call('/api/v2/favorites/'+vehicle,{method:'DELETE',token:accessToken,status:204});
await call('/api/internal/reservations/'+randomUUID(),{token:accessToken,status:404});
console.log('RS256 signature, minimal identity, forged JWT, RBAC and owner isolation smoke passed.');
