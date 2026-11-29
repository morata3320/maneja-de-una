import {captureTrace} from './trace-context.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { Database } from './db.js';
type Row=Record<string,unknown>;
const resources:Record<string,{table:string;fields:Record<string,string>}> = {
  brands:{table:'brands',fields:{name:'name',active:'active'}},
  'vehicle-models':{table:'vehicle_models',fields:{brandId:'brand_id',name:'name',active:'active'}},
  categories:{table:'categories',fields:{name:'name',description:'description',active:'active'}},
};
const vehicleFields:Record<string,string>={brandId:'brand_id',modelId:'model_id',categoryId:'category_id',locationId:'location_id',supplierId:'supplier_id',depotId:'depot_id',year:'year',color:'color',licensePlate:'license_plate',transmission:'transmission',fuelType:'fuel_type',seats:'seats',doors:'doors',bagCapacity:'bag_capacity',pricePerDay:'price_per_day',mileage:'mileage',description:'description'};
const view=(r:Row)=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k.replace(/_([a-z])/g,(_,c:string)=>c.toUpperCase()),k==='price_per_day'?Number(v):v]));
function page(q:Row){const page=Number(q.page??1),limit=Number(q.limit??20);if(!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Paginación inválida');return {page,limit,offset:(page-1)*limit};}
function fields(body:Row,allowed:Record<string,string>){
  if(!body||typeof body!=='object'||Array.isArray(body))throw new BadRequestException('Body inválido');
  const entries=Object.entries(body);
  if(!entries.length)throw new BadRequestException('Body vacío');
  for(const [key] of entries)if(!Object.hasOwn(allowed,key))throw new BadRequestException('Campo no permitido: '+key);
  return entries;
}
@Injectable()
export class CatalogService{
  constructor(private readonly d:Database){}
  private resource(r:string){if(!Object.hasOwn(resources,r))throw new NotFoundException();return resources[r];}
  async list(r:string,q:Row){
    const c=this.resource(r),{page:p,limit,offset}=page(q),db=await this.d.db();
    const values:unknown[]=[],conditions:string[]=[];
    if(typeof q.search==='string'){values.push('%'+q.search+'%');conditions.push('name ILIKE $'+values.length);}
    if(r==='vehicle-models'&&typeof q.brandId==='string'){values.push(q.brandId);conditions.push('brand_id::text=$'+values.length);}
    const where=conditions.length?' WHERE '+conditions.join(' AND '):'';
    const [count]=await db.query<Array<{count:string}>>('SELECT count(*) count FROM '+c.table+where,values);
    const rows=await db.query<Row[]>(`SELECT * FROM ${c.table}${where} ORDER BY id LIMIT $${values.length+1} OFFSET $${values.length+2}`,[...values,limit,offset]);
    return {data:rows.map(view),total:Number(count.count),page:p,limit};
  }
  async get(r:string,id:string){const c=this.resource(r);const [row]=await(await this.d.db()).query<Row[]>(`SELECT * FROM ${c.table} WHERE id::text=$1`,[id]);if(!row)throw new NotFoundException();return view(row);}
  async write(r:string,b:Row,id?:string,correlation?:string){
    const c=this.resource(r),entries=fields(b,c.fields),cols=entries.map(([k])=>c.fields[k]),vals=entries.map(([,v])=>v);
    try{return await(await this.d.db()).transaction(async m=>{
      let row:Row|undefined;
      if(id){[row]=await m.query<Row[]>(`UPDATE ${c.table} SET ${cols.map((k,i)=>k+'=$'+(i+1)).join(',')},updated_at=now() WHERE id::text=$${vals.length+1} RETURNING *`,[...vals,id]);}
      else{const v=[randomUUID(),...vals];[row]=await m.query<Row[]>(`INSERT INTO ${c.table}(id,${cols.join(',')}) VALUES(${v.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,v);}
      if(!row)throw new NotFoundException();
      await this.event(m,'catalog.reference-changed.v1',{resource:r,record:view(row)},correlation);
      return view(row);
    });}catch(e){if((e as {code?:string}).code?.startsWith('23'))throw new ConflictException('Conflicto de integridad');throw e;}
  }
  async remove(r:string,id:string,correlation?:string){await this.write(r,{active:false},id,correlation);}
  async vehicles(q:Row){
    if(q.startDate!==undefined||q.endDate!==undefined||q.location!==undefined||q.supplier!==undefined||q.status!==undefined)throw new ServiceUnavailableException('Consulta de disponibilidad/logística aún no migrada');
    const {page:p,limit,offset}=page(q),values:unknown[]=[],where=['v.active=true'];
    const exact:Record<string,string>={brand:'b.name',model:'m.name',category:'c.name',transmission:'v.transmission',fuelType:'v.fuel_type'};
    for(const [key,col] of Object.entries(exact))if(typeof q[key]==='string'){values.push(q[key]);where.push(col+' ILIKE $'+values.length);}
    if(typeof q.search==='string'){values.push('%'+q.search+'%');where.push(`(b.name ILIKE $${values.length} OR m.name ILIKE $${values.length} OR v.description ILIKE $${values.length})`);}
    for(const [key,op] of [['minPrice','>='],['maxPrice','<=']])if(q[key]!==undefined){const n=Number(q[key]);if(!Number.isFinite(n)||n<0)throw new BadRequestException('Precio inválido');values.push(n);where.push('v.price_per_day '+op+' $'+values.length);}
    const from=' FROM vehicles v JOIN brands b ON b.id=v.brand_id JOIN vehicle_models m ON m.id=v.model_id JOIN categories c ON c.id=v.category_id WHERE '+where.join(' AND ');
    const db=await this.d.db(),[count]=await db.query<Array<{count:string}>>('SELECT count(*) count'+from,values);
    const order=q.sort==='price_asc'?'v.price_per_day ASC':q.sort==='price_desc'?'v.price_per_day DESC':'v.created_at DESC';
    const rows=await db.query<Row[]>(`SELECT v.*,b.name brand,m.name model,c.name category${from} ORDER BY ${order},v.id LIMIT $${values.length+1} OFFSET $${values.length+2}`,[...values,limit,offset]);
    return {data:rows.map(view),total:Number(count.count),page:p,limit,_links:{self:{href:'/api/v2/vehicles?page='+p+'&limit='+limit}}};
  }
  async vehicle(id:string){
    const [row]=await(await this.d.db()).query<Row[]>('SELECT v.*,b.name brand,m.name model,c.name category FROM vehicles v JOIN brands b ON b.id=v.brand_id JOIN vehicle_models m ON m.id=v.model_id JOIN categories c ON c.id=v.category_id WHERE v.id::text=$1',[id]);
    if(!row)throw new NotFoundException('Vehiculo no encontrado');return view(row);
  }
  // Metadata writes are intentionally internal until stock/lifecycle ownership is migrated.
  async writeMetadata(b:Row,id?:string,correlation?:string){
    const entries=fields(b,vehicleFields),cols=entries.map(([k])=>vehicleFields[k]),vals=entries.map(([,v])=>v);
    const db=await this.d.db();
    try{return await db.transaction(async m=>{
      let row:Row|undefined;
      if(id){[row]=await m.query<Row[]>(`UPDATE vehicles SET ${cols.map((k,i)=>k+'=$'+(i+1)).join(',')},catalog_version=catalog_version+1,updated_at=now() WHERE id::text=$${vals.length+1} RETURNING *`,[...vals,id]);}
      else{const v=[randomUUID(),...vals];[row]=await m.query<Row[]>(`INSERT INTO vehicles(id,${cols.join(',')},catalog_version) VALUES(${v.map((_,i)=>'$'+(i+1)).join(',')},1) RETURNING *`,v);}
      if(!row)throw new NotFoundException();
      const [model]=await m.query<Row[]>('SELECT brand_id FROM vehicle_models WHERE id=$1',[row.model_id]);
      if(!model||model.brand_id!==row.brand_id)throw new BadRequestException('Modelo no pertenece a marca');
      const [snapshot]=await m.query<Row[]>('SELECT v.*,b.name brand,m.name model,c.name category FROM vehicles v JOIN brands b ON b.id=v.brand_id JOIN vehicle_models m ON m.id=v.model_id JOIN categories c ON c.id=v.category_id WHERE v.id=$1',[row.id]);
      await this.event(m,'catalog.vehicle-changed.v1',{vehicle_id:row.id,version:Number(row.catalog_version),record:view(snapshot)},correlation);
      return view(snapshot);
    });}catch(e){if((e as {code?:string}).code?.startsWith('23'))throw new ConflictException('Conflicto de integridad');throw e;}
  }
  private event(m:EntityManager,type:string,payload:unknown,c?:string){return m.query('INSERT INTO outbox_events(id,event_type,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5)',[randomUUID(),type,payload,c??null,captureTrace()]);}
}
