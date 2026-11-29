import {Body,Controller,Header,Headers,HttpCode,Post} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Database} from './database.js';
import {validate,response,AutosError,type Row} from './autos-pagination.js';
@Controller('autos/v1')
export class AutosReferenceController{
 constructor(private readonly d:Database){}
 @Post('depots') @HttpCode(200) @Header('Cache-Control','public, max-age=3600')
 async depots(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const p=validate(body,affiliate,'depots'),db=await this.d.db(),args=[p.b.last_modified??null];
  return db.transaction('REPEATABLE READ',async m=>{
   const [n]=await m.query<Array<{n:string}>>('SELECT count(*) n FROM depots WHERE active AND ($1::timestamptz IS NULL OR updated_at>$1)',args);
   const rows=await m.query<Row[]>('SELECT * FROM depots WHERE active AND ($1::timestamptz IS NULL OR updated_at>$1) ORDER BY id LIMIT $2 OFFSET $3',[...args,p.limit,p.offset]);
   return response(rows.map(d=>({depot_id:d.id,name:d.name,location:{...(d.airport!=null?{airport:d.airport}:{}),...(d.city_id!=null?{city_id:d.city_id}:{}),...(d.latitude!=null&&d.longitude!=null?{coordinates:{latitude:Number(d.latitude),longitude:Number(d.longitude)}}:{})}})),Number(n.n),p);
  });
 }
 @Post('depots/reviews/scores') @HttpCode(200) @Header('Cache-Control','public, max-age=600')
 async scores(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const p=validate(body,affiliate,'scores',true),db=await this.d.db();
  return db.transaction('REPEATABLE READ',async m=>{
   const from=' FROM depot_scores s JOIN depots d ON d.id=s.depot_id WHERE d.active';
   const [n]=await m.query<Array<{n:string}>>('SELECT count(*) n'+from);
   const rows=await m.query<Row[]>('SELECT s.depot_id,s.score'+from+' ORDER BY s.depot_id LIMIT $1 OFFSET $2',[p.limit,p.offset]);
   return response(rows.map(r=>({depot_id:r.depot_id,score:Number(r.score)})),Number(n.n),p);
  });
 }
}
