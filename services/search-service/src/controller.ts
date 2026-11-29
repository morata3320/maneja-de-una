import {BadRequestException,Controller,Get,Query} from '@nestjs/common';import {Database} from './db.js';
@Controller('api/v2/search/listings')
export class SearchController{
 constructor(private readonly d:Database){}
 @Get() async search(@Query() q:Record<string,unknown>){
  const page=Number(q.page??1),limit=Number(q.limit??20);
  if(!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException('Paginación inválida');
  if(q.startDate!==undefined||q.endDate!==undefined)throw new BadRequestException('Esta búsqueda comercial no confirma disponibilidad temporal');
  const values:unknown[]=[],where=["l.visible","v.record->>'active'='true'"];
  if(typeof q.search==='string'){values.push('%'+q.search+'%');where.push(`(COALESCE(b.record->>'name',v.record->>'brand') ILIKE $${values.length} OR COALESCE(m.record->>'name',v.record->>'model') ILIKE $${values.length} OR v.record->>'description' ILIKE $${values.length})`);}
  for(const [key,op] of [['minPrice','>='],['maxPrice','<=']])if(q[key]!==undefined){const n=Number(q[key]);if(!Number.isFinite(n)||n<0)throw new BadRequestException('Precio inválido');values.push(n);where.push('l.price '+op+' $'+values.length);}
  const from=` FROM listing_projection l JOIN vehicle_projection v USING(vehicle_id) LEFT JOIN reference_projection b ON b.resource='brands' AND b.reference_id::text=v.record->>'brandId' LEFT JOIN reference_projection m ON m.resource='vehicle-models' AND m.reference_id::text=v.record->>'modelId' LEFT JOIN reference_projection c ON c.resource='categories' AND c.reference_id::text=v.record->>'categoryId' WHERE ${where.join(' AND ')}`;
  const db=await this.d.db(),[total]=await db.query<Array<{n:string}>>('SELECT count(*) n'+from,values);
  const order=q.sort==='price_desc'?'l.price DESC':'l.price ASC';
  const data=await db.query<Array<{record:Record<string,unknown>;listing_id:string;price:string;currency:string;brand:string;model:string;category:string}>>(`SELECT v.record,l.listing_id,l.price,l.currency,COALESCE(b.record->>'name',v.record->>'brand') brand,COALESCE(m.record->>'name',v.record->>'model') model,COALESCE(c.record->>'name',v.record->>'category') category${from} ORDER BY ${order},l.vehicle_id LIMIT $${values.length+1} OFFSET $${values.length+2}`,[...values,limit,(page-1)*limit]);
  return {data:data.map(r=>({...r.record,brand:r.brand,model:r.model,category:r.category,listingId:r.listing_id,pricePerDay:Number(r.price),currency:r.currency})),total:Number(total.n),page,limit,availabilityVerified:false};
 }
}
