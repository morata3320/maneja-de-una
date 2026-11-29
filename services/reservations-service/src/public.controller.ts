import {BadRequestException,Body,ConflictException,Controller,Get,Headers,HttpCode,Param,ParseUUIDPipe,Patch,Post,Query} from '@nestjs/common';
import {IsArray,IsInt,IsObject,IsOptional,IsString,IsUUID,Matches,Min,MaxLength,ArrayMaxSize} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import {ReservationsService,publicView} from './service.js';
import {actor} from './identity.js';
import {reservationDateTime} from './ecuador-date-time.js';
class Create {
 @IsUUID() vehicleId!:string;
 @IsString() @MaxLength(50) startDate!:string; @IsString() @MaxLength(50) endDate!:string;
 @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startTime?:string;
 @IsOptional() @Type(()=>Number) @IsInt() @Min(1) pickupDepotId?:number;
 @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endTime?:string;
 @IsOptional() @IsString() @MaxLength(200) pickupLocation?:string;
 @IsOptional() @IsString() @MaxLength(200) dropoffLocation?:string;
 @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({each:true}) @MaxLength(100,{each:true}) extras?:string[];
 @IsOptional() @IsObject() driver?:Record<string,unknown>;
}
class Modify {@IsOptional() @IsString() startDate?:string;@IsOptional() @IsString() endDate?:string;}
@Controller('api/v2/reservations')
export class PublicReservationsController{
 constructor(private readonly s:ReservationsService){}
 @Post() async create(@Body() b:Create,@Headers('authorization') a?:string,@Headers('idempotency-key') k?:string,@Headers('x-correlation-id') c?:string){
  const u=await actor(a),start=reservationDateTime(b.startDate,b.startTime),end=reservationDateTime(b.endDate,b.endTime);
  if(start>=end)throw new BadRequestException('Fechas inválidas');
  // Do not persist arbitrary driver PII until its contract and retention policy are migrated.
  if(b.driver&&Object.keys(b.driver).length)throw new BadRequestException('Datos de conductor aún no migrados');
  const key=k??randomUUID();
  const r=await this.s.request({vehicle_id:b.vehicleId,client_id:null,owner_id:u.id,pickup_at:start.toISOString(),dropoff_at:end.toISOString(),correlation_id:c?.slice(0,200)||randomUUID()},key,{pickupDepotId:b.pickupDepotId,dropoffLocation:b.dropoffLocation,extras:b.extras??[]});
  const ready=await this.s.wait(r.reservation_id,u,['PENDING_AVAILABILITY'],key);
  if(ready.status==='REJECTED')throw new ConflictException('Vehículo no disponible en esas fechas');
  return publicView(ready);
 }
 @Get('my') async mine(@Query() q:Record<string,unknown>,@Headers('authorization') a?:string){return this.s.list(await actor(a),false,q);}
 @Get() async all(@Query() q:Record<string,unknown>,@Headers('authorization') a?:string){return this.s.list(await actor(a,true),true,q);}
 @Get(':id') async get(@Param('id',ParseUUIDPipe) id:string,@Headers('authorization') a?:string){return publicView(await this.s.owned(id,await actor(a)));}
 @Patch(':id') async modify(@Param('id',ParseUUIDPipe) id:string,@Body() b:Modify,@Headers('authorization') a?:string){const r=await this.s.owned(id,await actor(a));if(b.startDate!==undefined||b.endDate!==undefined)throw new ConflictException('Cambio de fechas requiere Saga de modificación; operación no habilitada');return publicView(r);}
 @Post(':id/cancel') @HttpCode(200) async cancel(@Param('id',ParseUUIDPipe) id:string,@Headers('authorization') a?:string){
  const u=await actor(a);await this.s.owned(id,u);await this.s.cancel(id);
  const r=await this.s.wait(id,u,['CANCELLING','REFUNDING']);if(r.status!=='CANCELLED')throw new ConflictException('Reserva no cancelable');return publicView(r);
 }
}
