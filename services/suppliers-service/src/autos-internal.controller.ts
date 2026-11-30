import {BadRequestException,Body,Controller,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';
import {Database} from './database.js';import {InternalGuard} from './internal.guard.js';
@Controller('api/internal/autos/suppliers')
@UseGuards(InternalGuard)
export class AutosInternalController{
 constructor(private readonly d:Database){}
 @Post('active') async active(@Body() b:Record<string,unknown>){
 const ids=b.ids;if(!Array.isArray(ids)||ids.length>10000||ids.some(x=>!Number.isInteger(x)))throw new BadRequestException('IDs inválidos');
 return (await this.d.db()).query<Array<{id:number}>>('SELECT id FROM suppliers WHERE active AND id=ANY($1::int[]) ORDER BY id',[ids]);
 }
}
