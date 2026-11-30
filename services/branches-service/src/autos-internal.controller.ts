import {BadRequestException,Body,Controller,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {Database} from './database.js';import {InternalGuard} from './internal.guard.js';
@Controller('api/internal/autos/branches')
@UseGuards(InternalGuard)
export class AutosInternalController{
 constructor(private readonly d:Database){}
 @Post('match') async match(@Body() b:Record<string,unknown>){
 const point=b.location;if(!point||typeof point!=='object'||Array.isArray(point))throw new BadRequestException('Ubicación inválida');
 const p=point as Record<string,unknown>,c=(p.coordinates??{}) as Record<string,unknown>;
 if(p.airport!==undefined&&typeof p.airport!=='string'||p.city_id!==undefined&&!Number.isInteger(p.city_id)||[c.latitude,c.longitude].some(x=>x!==undefined&&(typeof x!=='number'||!Number.isFinite(x))))throw new BadRequestException('Ubicación inválida');
 const rows=await(await this.d.db()).query<Array<{id:number;supplier_id:number}>>(`SELECT d.id,d.supplier_id FROM depots d JOIN locations l ON l.id=d.location_id WHERE d.active AND l.active AND ($1::text IS NULL OR d.airport=$1) AND ($2::int IS NULL OR d.city_id=$2) AND ($3::numeric IS NULL OR abs(d.latitude-$3)<0.5) AND ($4::numeric IS NULL OR abs(d.longitude-$4)<0.5) ORDER BY d.id LIMIT 10001`,[p.airport??null,p.city_id??null,c.latitude??null,c.longitude??null]);
 if(rows.length>10000)throw new ServiceUnavailableException('Demasiadas sucursales');return rows;
 }
}
