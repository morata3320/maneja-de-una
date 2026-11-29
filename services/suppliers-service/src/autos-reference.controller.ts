import {Body,Controller,Header,Headers,HttpCode,Post} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Database} from './database.js';
import {validate,response,AutosError,type Row} from './autos-pagination.js';
@Controller('autos/v1')
export class AutosReferenceController{
 constructor(private readonly d:Database){}
 @Post('suppliers') @HttpCode(200) @Header('Cache-Control','public, max-age=3600')
 async suppliers(@Body() body:unknown,@Headers('x-affiliate-id') affiliate?:string){
  const p=validate(body,affiliate,'suppliers'),db=await this.d.db(),ids=p.b.suppliers as number[]|undefined;
  return db.transaction('REPEATABLE READ',async m=>{
   const from=' FROM suppliers WHERE active AND ($1::int[] IS NULL OR id=ANY($1))',args=[ids?.length?ids:null];
   const [n]=await m.query<Array<{n:string}>>('SELECT count(*) n'+from,args);
   const rows=await m.query<Row[]>('SELECT id AS supplier_id,name'+from+' ORDER BY id LIMIT $2 OFFSET $3',[...args,p.limit,p.offset]);
   return response(rows,Number(n.n),p);
  });
 }
}
