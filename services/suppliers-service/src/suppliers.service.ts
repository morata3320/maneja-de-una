import {captureTrace} from './trace-context.js';
import {BadRequestException,ConflictException,Injectable,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {EntityManager} from 'typeorm';
import {Database} from './database.js';
type Supplier={id:number;name:string;active:boolean;created_at:Date;updated_at:Date};
const view=(r:Supplier)=>({id:r.id,name:r.name,active:r.active,createdAt:r.created_at,updatedAt:r.updated_at});
@Injectable()
export class SuppliersService{
 constructor(private readonly database:Database){}
 async list(q:Record<string,unknown>){
  const page=Number(q.page??1),limit=Number(q.limit??20);
  if(!Number.isSafeInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Paginación inválida');
  const args=typeof q.search==='string'&&q.search?['%'+q.search+'%']:[];
  const where=args.length?' WHERE name ILIKE $1':'';
  const db=await this.database.db();
  const [count]=await db.query<Array<{count:string}>>('SELECT count(*) count FROM suppliers'+where,args);
  const rows=await db.query<Supplier[]>(`SELECT * FROM suppliers${where} ORDER BY id LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,limit,(page-1)*limit]);
  return {data:rows.map(view),total:Number(count.count),page,limit};
 }
 async get(id:number){const [r]=await(await this.database.db()).query<Supplier[]>('SELECT * FROM suppliers WHERE id=$1',[id]);if(!r)throw new NotFoundException();return view(r);}
 async create(b:{name:string;active?:boolean},c?:string){
  const name=b.name.trim();if(name.length<2||b.active===null)throw new BadRequestException('Proveedor inválido');
  try{return await(await this.database.db()).transaction(async m=>{
   const [r]=await m.query<Supplier[]>('INSERT INTO suppliers(name,active) VALUES($1,$2) RETURNING *',[name,b.active??true]);
   await this.event(m,r,c);return view(r);
  });}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException();throw e;}
 }
 async update(id:number,b:{name?:string;active?:boolean},c?:string){
  if(b.name===null||b.active===null||b.name===undefined&&b.active===undefined||b.name!==undefined&&b.name.trim().length<2)throw new BadRequestException('Body inválido');
  return(await this.database.db()).transaction(async m=>{
   const [r]=await m.query<Supplier[]>('UPDATE suppliers SET name=COALESCE($2,name),active=COALESCE($3,active),updated_at=now() WHERE id=$1 RETURNING *',[id,b.name?.trim()??null,b.active??null]);
   if(!r)throw new NotFoundException();await this.event(m,r,c);return view(r);
  });
 }
 private event(m:EntityManager,r:Supplier,c?:string){return m.query('INSERT INTO outbox_events(id,event_type,aggregate_id,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),'supplier.changed.v1',r.id,{supplier_id:r.id,name:r.name,active:r.active},c??null,captureTrace()]);}
}
