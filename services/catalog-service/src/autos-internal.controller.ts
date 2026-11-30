import {BadRequestException,Body,Controller,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {Database} from './db.js';import {InternalGuard} from './internal.guard.js';
@Controller('api/internal/autos/catalog')
@UseGuards(InternalGuard)
export class AutosInternalController{
 constructor(private readonly d:Database){}
 @Post('candidates') async candidates(@Body() b:Record<string,unknown>){
 const depots=b.depot_ids,suppliers=b.supplier_ids,types=b.car_types??[],trans=b.transmission??[];
 if(!Array.isArray(depots)||!Array.isArray(suppliers)||[depots,suppliers].some(a=>a.length>10000||a.some(x=>!Number.isInteger(x)))||!Array.isArray(types)||!Array.isArray(trans)||[types,trans].some(a=>a.length>100||a.some(x=>typeof x!=='string')))throw new BadRequestException('Filtros inválidos');
 const rows=await(await this.d.db()).query<Array<{vehicle_id:string;supplier_id:number;price_per_day:string}>>(`SELECT v.id vehicle_id,v.supplier_id,v.price_per_day FROM vehicles v JOIN brands b ON b.id=v.brand_id JOIN vehicle_models m ON m.id=v.model_id JOIN categories c ON c.id=v.category_id WHERE v.active AND b.active AND m.active AND c.active AND v.status IN ('AVAILABLE','RESERVED') AND v.depot_id=ANY($1::int[]) AND v.supplier_id=ANY($2::int[]) AND ($3::text[] IS NULL OR c.name=ANY($3)) AND ($4::text[] IS NULL OR v.transmission=ANY($4)) ORDER BY v.id LIMIT 10001`,[depots,suppliers,types.length?types:null,trans.length?trans:null]);
 if(rows.length>10000)throw new ServiceUnavailableException('Demasiados vehículos; acotar búsqueda');return rows.map(r=>({...r,price_per_day:Number(r.price_per_day)}));
 }
}
