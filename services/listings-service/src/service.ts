import {captureTrace} from './trace-context.js';
import {BadRequestException,ConflictException,Injectable,NotFoundException,ServiceUnavailableException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {EntityManager} from 'typeorm';
import {Database} from './db.js';
type Listing={id:string;vehicle_id:string;visible:boolean;published_price:string;currency:string;version:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function price(n:unknown):number{if(typeof n!=='number'||!Number.isFinite(n)||n<0.01||n>10000||Math.abs(n*100-Math.round(n*100))>1e-7)throw new BadRequestException('Precio inválido');return n;}
@Injectable()
export class ListingsService{
 constructor(private readonly d:Database){}
 async list(){return(await this.d.db()).query('SELECT * FROM listings WHERE visible ORDER BY created_at DESC');}
 private async vehicle(id:string){
  if(typeof id!=='string'||!uuid.test(id))throw new BadRequestException('Vehículo inválido');
  const base=process.env.CATALOG_SERVICE_URL;if(!base)throw new ServiceUnavailableException('Catalog not configured');
  let r:Response;try{r=await fetch(new URL('/api/v2/vehicles/'+id,base),{signal:AbortSignal.timeout(3000),redirect:'error'});}catch{throw new ServiceUnavailableException('Catalog unavailable');}
  if(r.status===404)throw new NotFoundException('Vehículo no encontrado');if(!r.ok)throw new ServiceUnavailableException('Catalog unavailable');
  const v=await r.json() as {id?:string;active?:boolean};if(v.id!==id||v.active!==true)throw new ConflictException('Vehículo no publicable');
 }
 async create(vehicleId:string,amount:number,c?:string){
  const p=price(amount);await this.vehicle(vehicleId);
  try{return await(await this.d.db()).transaction(async m=>{
   const [r]=await m.query<Listing[]>('INSERT INTO listings(id,vehicle_id,published_price,version) VALUES($1,$2,$3,1) RETURNING *',[randomUUID(),vehicleId,p]);
   await this.event(m,r,c);return r;
  });}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Vehículo ya publicado');throw e;}
 }
 async update(id:string,b:{visible?:boolean;published_price?:number},c?:string){
  if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['visible','published_price'].includes(k))||b.visible===undefined&&b.published_price===undefined)throw new BadRequestException('Cambios inválidos');
  if(b.visible!==undefined&&typeof b.visible!=='boolean')throw new BadRequestException('Visibilidad inválida');
  const p=b.published_price===undefined?null:price(b.published_price);
  const db=await this.d.db();
  if(b.visible===true){const [old]=await db.query<Listing[]>('SELECT * FROM listings WHERE id=$1',[id]);if(!old)throw new NotFoundException();await this.vehicle(old.vehicle_id);}
  return db.transaction(async m=>{
   const [r]=await m.query<Listing[]>('UPDATE listings SET visible=COALESCE($2,visible),published_price=COALESCE($3,published_price),version=version+1,updated_at=now() WHERE id=$1 RETURNING *',[id,b.visible??null,p]);
   if(!r)throw new NotFoundException();await this.event(m,r,c);return r;
  });
 }
 private event(m:EntityManager,r:Listing,c?:string){return m.query('INSERT INTO outbox_events(id,event_type,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5)',[randomUUID(),'listing.changed.v1',{listing_id:r.id,vehicle_id:r.vehicle_id,visible:r.visible,price:Number(r.published_price),currency:r.currency,version:Number(r.version)},c??null,captureTrace()]);}
}
