import {Body,Controller,Headers,HttpCode,HttpException,Post,UseGuards} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Database} from './db.js';
import {validate,response,AutosError,type Row} from './autos-pagination.js';
import {JwtTokenVerifier} from './token-verifier.js';
import {InternalGuard} from './internal.guard.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=(x:unknown):x is string=>typeof x==='string'&&uuid.test(x);
const object=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
type Candidate={vehicle_id:string;supplier_id:number;price_per_day:number};
type Depot={id:number;supplier_id:number};
type Context={route:Row;currency:string;filters:Row;starts_at:string;ends_at:string};
type Stored={id:string;affiliate:string;context:Context;results:Candidate[];expires_at:Date};
function problem(status:number,code:string,detail:string):never{throw new HttpException({type:'about:blank',title:status===409?'Conflict':status===401?'Unauthorized':status===403?'Forbidden':status===404?'Not Found':'Service Unavailable',status,code,detail},status);}
function point(v:unknown){
 if(!object(v)||v.airport!==undefined&&typeof v.airport!=='string'||v.city_id!==undefined&&!Number.isInteger(v.city_id)||v.coordinates!==undefined&&(!object(v.coordinates)||[v.coordinates.latitude,v.coordinates.longitude].some(n=>n!==undefined&&(typeof n!=='number'||!Number.isFinite(n)))))throw new AutosError('Ubicación inválida.');
 const c=object(v.coordinates)?v.coordinates:{};
 return {...(v.airport!==undefined?{airport:v.airport}:{}),...(v.city_id!==undefined?{city_id:v.city_id}:{}),...(v.coordinates!==undefined?{coordinates:{latitude:c.latitude,longitude:c.longitude}}:{})};
}
function endpoint(v:unknown){
 if(!object(v)||typeof v.datetime!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(v.datetime)||!Number.isFinite(Date.parse(v.datetime)))throw new AutosError('Fecha inválida.');
 return {datetime:new Date(v.datetime).toISOString(),location:point(v.location)};
}
function age(v:unknown){if(!object(v)||typeof v.age!=='number'||!Number.isInteger(v.age)||v.age<18||v.age>99)throw new AutosError('Edad del conductor inválida.');}
function context(b:Row):Context{
 if(!object(b.booker)||typeof b.booker.country!=='string'||! /^[a-z]{2}$/.test(b.booker.country))throw new AutosError('booker.country inválido.');
 age(b.driver);
 if(typeof b.currency!=='string'||!/^[A-Z]{3}$/.test(b.currency)||b.currency!=='USD')throw new AutosError('Solo USD está habilitado; conversión monetaria no migrada.');
 if(!object(b.route))throw new AutosError('Ruta inválida.');
 const pickup=endpoint(b.route.pickup),dropoff=endpoint(b.route.dropoff);
 if(Date.parse(pickup.datetime)>=Date.parse(dropoff.datetime))throw new AutosError('Período inválido.');
 if(b.filters!==undefined&&!object(b.filters))throw new AutosError('Filtros inválidos.');
 const f=object(b.filters)?b.filters:{};
 for(const k of ['car_types','transmission'])if(f[k]!==undefined&&(!Array.isArray(f[k])||(f[k] as unknown[]).some(x=>typeof x!=='string')||(f[k] as unknown[]).length>100))throw new AutosError('Filtros inválidos.');
 if(b.maximum_results!==undefined&&(typeof b.maximum_results!=='number'||b.maximum_results<10||b.maximum_results>500))throw new AutosError('maximum_results inválido.');
 if(b.language!==undefined&&typeof b.language!=='string')throw new AutosError('language inválido.');
 return {route:{pickup,dropoff},currency:b.currency,filters:{car_types:f.car_types??[],transmission:f.transmission??[]},starts_at:pickup.datetime,ends_at:dropoff.datetime};
}
async function call<T>(env:string,path:string,body:unknown):Promise<T>{
 const base=process.env[env],secret=process.env.INTERNAL_SERVICE_KEY;
 if(!base||!secret||secret.length<32)problem(503,'BOOKING_NOT_CONFIRMED','Servicio no configurado.');
 let r:Response;
 try{r=await fetch(new URL(path,base),{method:'POST',headers:{'content-type':'application/json','x-internal-service-key':secret},body:JSON.stringify(body),signal:AbortSignal.timeout(5000),redirect:'error'});}catch{problem(503,'BOOKING_NOT_CONFIRMED','Servicio de dominio no disponible.');}
 if(r.status===409)problem(409,'CAR_NO_LONGER_AVAILABLE','Vehículo no disponible.');
 if(!r.ok)problem(503,'BOOKING_NOT_CONFIRMED','Servicio de dominio no disponible.');
 try{return await r.json() as T;}catch{problem(503,'BOOKING_NOT_CONFIRMED','Respuesta de dominio inválida.');}
}
async function candidates(c:Context){
 const [pickup,dropoff]=await Promise.all([call<Depot[]>('BRANCHES_SERVICE_URL','/api/internal/autos/branches/match',{location:(c.route.pickup as Row).location}),call<Depot[]>('BRANCHES_SERVICE_URL','/api/internal/autos/branches/match',{location:(c.route.dropoff as Row).location})]);
 const ids=[...new Set([...pickup,...dropoff].map(d=>d.supplier_id))];
 const active=new Set((await call<Array<{id:number}>>('SUPPLIERS_SERVICE_URL','/api/internal/autos/suppliers/active',{ids})).map(s=>s.id));
 const depots=pickup.filter(d=>active.has(d.supplier_id)).map(d=>d.id),suppliers=[...new Set(dropoff.filter(d=>active.has(d.supplier_id)).map(d=>d.supplier_id))];
 if(!depots.length||!suppliers.length)return [];
 const rows=await call<Candidate[]>('CATALOG_SERVICE_URL','/api/internal/autos/catalog/candidates',{depot_ids:depots,supplier_ids:suppliers,...c.filters});
 if(!Array.isArray(rows)||rows.some(r=>!id(r.vehicle_id)||!Number.isSafeInteger(r.supplier_id)||!Number.isFinite(r.price_per_day)||r.price_per_day<0))problem(503,'BOOKING_NOT_CONFIRMED','Catálogo inválido.');
 return rows;
}
async function search(c:Context){
 const rows=await candidates(c);
 if(!rows.length)return [];
 const free=await call<{vehicle_ids:string[]}>('AVAILABILITY_SERVICE_URL','/api/internal/availability/free',{vehicle_ids:rows.map(r=>r.vehicle_id),starts_at:c.starts_at,ends_at:c.ends_at});
 if(!Array.isArray(free.vehicle_ids))problem(503,'BOOKING_NOT_CONFIRMED','Inventario inválido.');
 const set=new Set(free.vehicle_ids);return rows.filter(r=>set.has(r.vehicle_id));
}
const total=(rate:number,c:Context)=>Math.round(rate*100)*Math.ceil((Date.parse(c.ends_at)-Date.parse(c.starts_at))/86400000)/100;
@Controller('autos/v1')
export class AutosSearchController{
 constructor(private readonly d:Database,private readonly tokens:JwtTokenVerifier){}
 @Post('search') @HttpCode(200)
 async search(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const p=validate(body,affiliate,'search',true),c=context(p.b);
  const rows=await search(c),token=randomUUID(),ttl=Number(process.env.SEARCH_TOKEN_TTL_MINUTES??30);
  if(!Number.isFinite(ttl)||ttl<=0||ttl>1440)problem(503,'BOOKING_NOT_CONFIRMED','TTL inválido.');
  await(await this.d.db()).query("INSERT INTO search_contexts(id,affiliate,context,results,expires_at) VALUES($1,$2,$3,$4,now()+$5*interval '1 minute')",[token,affiliate,c,JSON.stringify(rows),ttl]);
  return {...response(rows.slice(p.offset,p.offset+p.limit).map(r=>({vehicle_id:r.vehicle_id,price:total(r.price_per_day,c),supplier_id:r.supplier_id})),rows.length,p),search_token:token};
 }
 @Post('orders/hold') @HttpCode(200)
 async hold(@Body() body:unknown,@Headers('authorization') auth?:string){
  if(!auth?.startsWith('Bearer '))problem(401,'BOOKING_NOT_CONFIRMED','Bearer token requerido.');
  const principal=await this.tokens.verify(auth.slice(7));
  if(!principal.scopes.includes('autos:book'))problem(403,'BOOKING_NOT_CONFIRMED','Scope insuficiente.');
  if(principal.sub.length>200||!object(body)||!id(body.vehicle_id)||!id(body.search_token))throw new AutosError('Hold inválido.');
  if(body.driver!==undefined)age(body.driver);
  const [stored]=await(await this.d.db()).query<Stored[]>('SELECT * FROM search_contexts WHERE id=$1 AND expires_at>now()',[body.search_token]);
  if(!stored||!stored.results.some(r=>r.vehicle_id===body.vehicle_id))problem(409,'CAR_NO_LONGER_AVAILABLE','Búsqueda inválida o expirada.');
  const c=stored.context,vehicle=(await candidates(c)).find(r=>r.vehicle_id===body.vehicle_id);
  if(!vehicle)problem(409,'CAR_NO_LONGER_AVAILABLE','Vehículo no disponible.');
  const h=await call<{hold_id:string;expires_at:string;status:string}>('AVAILABILITY_SERVICE_URL','/api/internal/availability/hold',{hold_id:randomUUID(),search_id:stored.id,vehicle_id:vehicle.vehicle_id,owner_id:principal.sub,starts_at:c.starts_at,ends_at:c.ends_at,price_per_day:vehicle.price_per_day,currency:c.currency});
  return {hold_id:h.hold_id,expires_at:h.expires_at,status:h.status};
 }
}
@Controller('api/internal/autos/search')
@UseGuards(InternalGuard)
export class AutosSearchInternalController{
 constructor(private readonly d:Database){}
 @Post('context') @HttpCode(200)
 async context(@Body() b:Row){
  if(!b||!id(b.search_token)||!id(b.vehicle_id))throw new AutosError('Contexto inválido.');
  const [s]=await(await this.d.db()).query<Stored[]>('SELECT * FROM search_contexts WHERE id=$1 AND expires_at>now()',[b.search_token]);
  if(!s||!s.results.some(r=>r.vehicle_id===b.vehicle_id))problem(409,'CAR_NO_LONGER_AVAILABLE','Búsqueda inválida o expirada.');
  const current=(await candidates(s.context)).find(r=>r.vehicle_id===b.vehicle_id);
  if(!current)problem(409,'CAR_NO_LONGER_AVAILABLE','Vehículo no disponible.');
  return {search_id:s.id,affiliate:s.affiliate,...s.context,vehicle:current};
 }
}
