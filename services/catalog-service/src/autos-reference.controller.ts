import {Body,Controller,Header,Headers,HttpCode,Post} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Database} from './db.js';
import {validate,response,AutosError,type Row} from './autos-pagination.js';
@Controller('autos/v1')
export class AutosReferenceController{
 constructor(private readonly d:Database){}
 @Post('details') @HttpCode(200) @Header('Cache-Control','public, max-age=300')
 async details(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const p=validate(body,affiliate,'details',true),db=await this.d.db();
  return db.transaction('REPEATABLE READ',async m=>{
   const from=' FROM vehicles v JOIN brands b ON b.id=v.brand_id JOIN vehicle_models vm ON vm.id=v.model_id WHERE v.active AND ($1::timestamptz IS NULL OR v.updated_at>$1)',args=[p.b.last_modified??null];
   const [n]=await m.query<Array<{n:string}>>('SELECT count(*) n'+from,args);
   const rows=await m.query<Row[]>('SELECT v.id AS vehicle_id,b.name AS make,vm.name AS model,v.doors,v.bag_capacity,v.seats'+from+' ORDER BY v.id LIMIT $2 OFFSET $3',[...args,p.limit,p.offset]);
   return response(rows,Number(n.n),p);
  });
 }
 @Post('constants') @HttpCode(200) @Header('Cache-Control','public, max-age=86400')
 constants(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const {b}=validate(body,affiliate,'constants');
  const values:Row={depot_services:['PICKUP','DROPOFF'],fuel_policies:['SAME_TO_SAME'],fuel_types:['GASOLINE','DIESEL','HYBRID','ELECTRIC'],general:{extras:{GPS:5,CHILD_SEAT:10},pricing:'daily',day_hours:24},payment_timings:['EXTERNAL_REFERENCE'],transmission:['MANUAL','AUTOMATIC']};
  if(b.constants!==undefined&&(!Array.isArray(b.constants)||b.constants.some(x=>typeof x!=='string'||!Object.hasOwn(values,x))))throw new AutosError('constants inválido.');
  const keys=Array.isArray(b.constants)&&b.constants.length?b.constants as string[]:Object.keys(values);
  return {request_id:randomUUID(),data:Object.fromEntries(keys.map(k=>[k,values[k]]))};
 }
}
