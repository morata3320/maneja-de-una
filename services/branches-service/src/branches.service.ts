import {captureTrace} from './trace-context.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { Database } from './database.js';

type Row = Record<string, unknown>;
type Resource = {table: string; id: string; integer: boolean; fields: Record<string,string>; active: boolean};
const resources: Record<string, Resource> = {
  locations: {table:'locations',id:'id',integer:false,active:true,fields:{name:'name',city:'city',province:'province',active:'active'}},
  depots: {table:'depots',id:'id',integer:true,active:true,fields:{supplierId:'supplier_id',locationId:'location_id',name:'name',airport:'airport',cityId:'city_id',latitude:'latitude',longitude:'longitude',active:'active'}},
  'depot-scores': {table:'depot_scores',id:'depot_id',integer:true,active:false,fields:{depotId:'depot_id',score:'score'}},
};
const expose = (row: Row) => Object.fromEntries(Object.entries(row).map(([k,v])=>[k.replace(/_([a-z])/g,(_,c:string)=>c.toUpperCase()),k==='score'&&typeof v==='string'?Number(v):v]));

@Injectable()
export class BranchesService {
  constructor(private readonly database: Database) {}
  private resource(name:string): Resource {
    if (!Object.hasOwn(resources,name)) throw new NotFoundException();
    return resources[name];
  }
  async list(name:string,q:Row) {
    const c=this.resource(name);
    const page=Number(q.page??1),limit=Number(q.limit??20);
    if(!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100) throw new BadRequestException('Paginación inválida');
    const search=Boolean(q.search&&c.fields.name);
    const term='%'+String(q.search??'')+'%';
    const db=await this.database.db();
    const rows=await db.query<Row[]>(`SELECT * FROM ${c.table}${search?' WHERE name ILIKE $3':''} ORDER BY ${c.id} LIMIT $1 OFFSET $2`,search?[limit,(page-1)*limit,term]:[limit,(page-1)*limit]);
    const [count]=await db.query<Array<{count:string}>>(`SELECT count(*) AS count FROM ${c.table}${search?' WHERE name ILIKE $1':''}`,search?[term]:[]);
    return {data:rows.map(expose),total:Number(count.count),page,limit};
  }
  async get(name:string,id:string) {
    const c=this.resource(name);
    const [row]=await(await this.database.db()).query<Row[]>(`SELECT * FROM ${c.table} WHERE ${c.id}::text=$1`,[id]);
    if(!row) throw new NotFoundException();
    return expose(row);
  }
  private async validateSupplier(value:unknown) {
    if(typeof value!=='number'||!Number.isSafeInteger(value)||value<1) throw new BadRequestException('supplierId inválido');
    const base=process.env.SUPPLIERS_SERVICE_URL;
    if(!base) throw new ServiceUnavailableException('Suppliers service not configured');
    let response:Response;
    try { response=await fetch(new URL('/api/v2/suppliers/'+value,base),{signal:AbortSignal.timeout(3000),redirect:'error'}); }
    catch { throw new ServiceUnavailableException('Suppliers service unavailable'); }
    if(response.status===404) throw new BadRequestException('Proveedor inexistente');
    if(!response.ok) throw new ServiceUnavailableException('Suppliers service unavailable');
  }
  async write(name:string,b:Row,id?:string,correlation?:string) {
    const c=this.resource(name);
    if(!b||typeof b!=='object'||Array.isArray(b)) throw new BadRequestException('Body inválido');
    const entries=Object.entries(b);
    if(!entries.length) throw new BadRequestException('Body vacio');
    for(const [k] of entries) if(!Object.hasOwn(c.fields,k)) throw new BadRequestException('Campo no permitido: '+k);
    if(name==='depots'&&Object.hasOwn(b,'supplierId')) await this.validateSupplier(b.supplierId);
    const cols=entries.map(([k])=>c.fields[k]), vals=entries.map(([,v])=>v);
    const db=await this.database.db();
    try {
      return await db.transaction(async m=>{
        let row:Row|undefined;
        if(id!==undefined){
          [row]=await m.query<Row[]>(`UPDATE ${c.table} SET ${cols.map((k,i)=>k+'=$'+(i+1)).join(',')}${name==='depot-scores'?'':',updated_at=now()'} WHERE ${c.id}::text=$${vals.length+1} RETURNING *`,[...vals,id]);
        }else{
          const insertCols=c.integer?cols:['id',...cols], insertVals=c.integer?vals:[randomUUID(),...vals];
          [row]=await m.query<Row[]>(`INSERT INTO ${c.table}(${insertCols.join(',')}) VALUES(${insertVals.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,insertVals);
        }
        if(!row) throw new NotFoundException();
        await this.event(m,name,c,row,id===undefined?'created':'updated',correlation);
        return expose(row);
      });
    }catch(e){if((e as {code?:string}).code?.startsWith('23')) throw new ConflictException('Conflicto de integridad');throw e;}
  }
  async remove(name:string,id:string,correlation?:string) {
    const c=this.resource(name);
    await(await this.database.db()).transaction(async m=>{
      const sql=c.active?`UPDATE ${c.table} SET active=false,updated_at=now() WHERE ${c.id}::text=$1 RETURNING *`:`WITH removed AS (DELETE FROM ${c.table} WHERE ${c.id}::text=$1 RETURNING *) SELECT * FROM removed`;
      const [row]=await m.query<Row[]>(sql,[id]);
      if(!row) throw new NotFoundException();
      await this.event(m,name,c,row,'deleted',correlation);
    });
  }
  private event(m:EntityManager,name:string,c:Resource,row:Row,operation:string,correlation?:string) {
    return m.query('INSERT INTO outbox_events(id,event_type,aggregate_id,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5,$6)',
      [randomUUID(),'branch.changed.v1',String(row[c.id]),{resource:name,operation,record:expose(row)},correlation??null,captureTrace()]);
  }
}
