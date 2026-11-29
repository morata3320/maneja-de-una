import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException, Post, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { DataSource } from 'typeorm';
import {InternalGuard} from './internal.guard.js';

class ReserveRange { @IsUUID() vehicle_id!: string; @IsUUID() reservation_id!: string; @IsDateString() starts_at!: string; @IsDateString() ends_at!: string; }
class DeliverBlock { @IsUUID() reservation_id!: string; @IsDateString() delivered_at!: string; }
class ReleaseBlock { @IsUUID() reservation_id!: string; @IsOptional() @IsDateString() returned_at?: string; }
type Block={id:string;vehicle_id:string;reservation_id:string;starts_at:Date;ends_at:Date;released_at:Date|null;delivered_at:Date|null;returned_at:Date|null;cooldown_ends_at:Date|null};
function date(value:string) {
  if(!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) throw new BadRequestException('Fecha debe incluir zona horaria.');
  const d=new Date(value);
  if(!Number.isFinite(+d))throw new BadRequestException('Fecha inválida.');
  return d;
}

@Injectable()
export class Database {
  readonly db=new DataSource({type:'postgres',url:process.env.DATABASE_URL!});
  private opening?:Promise<DataSource>;
  async get(){if(this.db.isInitialized)return this.db;if(!this.opening)this.opening=this.db.initialize().finally(()=>{this.opening=undefined;});return this.opening;}
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly database:Database){}
  async ready(){
    try { await (await this.database.get()).query('SELECT 1'); return {status:'ready'}; }
    catch { throw new ServiceUnavailableException('Database unavailable'); }
  }
  async checkInterval(input:{vehicle_id:string;starts_at:string;ends_at:string}){
    if(typeof input.vehicle_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.vehicle_id)||typeof input.starts_at!=='string'||typeof input.ends_at!=='string')throw new BadRequestException('Invalid interval');
    const start=date(input.starts_at),end=date(input.ends_at);
    if(start>=end)throw new BadRequestException('Período inválido.');
    const [row]=await(await this.database.get()).query<Array<{blocked:boolean}>>(
      `SELECT EXISTS(SELECT 1 FROM inventory_blocks WHERE vehicle_id=$1 AND (
        (released_at IS NULL AND starts_at<$3 AND (ends_at>$2 OR (delivered_at IS NOT NULL AND returned_at IS NULL)))
        OR (cooldown_ends_at IS NOT NULL AND returned_at<$3 AND cooldown_ends_at>$2)
      )) AS blocked`,[input.vehicle_id,start,end]);
    return {blocked:row.blocked,checked_at:new Date().toISOString()};
  }
  async reserve(range:ReserveRange){
    const start=date(range.starts_at),end=date(range.ends_at);
    if(start>=end)throw new BadRequestException('Período inválido.');
    const db=await this.database.get();
    return db.transaction(async m=>{
      // Serialize retries for one reservation and concurrent requests for one vehicle.
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('reservation:'||$1,0))",[range.reservation_id]);
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('vehicle:'||$1,0))",[range.vehicle_id]);
      const [existing]=await m.query<Block[]>('SELECT * FROM inventory_blocks WHERE reservation_id=$1 FOR UPDATE',[range.reservation_id]);
      if(existing){
        if(existing.vehicle_id!==range.vehicle_id||+new Date(existing.starts_at)!==+start||+new Date(existing.ends_at)!==+end||existing.released_at)throw new ConflictException('Reserva incompatible o liberada.');
        return {reserved:true,idempotent:true,block_id:existing.id};
      }
      const [conflict]=await m.query<Block[]>(
        `SELECT id FROM inventory_blocks WHERE vehicle_id=$1 AND (
          (released_at IS NULL AND starts_at<$3 AND (ends_at>$2 OR (delivered_at IS NOT NULL AND returned_at IS NULL)))
          OR (cooldown_ends_at IS NOT NULL AND returned_at<$3 AND cooldown_ends_at>$2)
        ) LIMIT 1 FOR UPDATE`,[range.vehicle_id,start,end]);
      if(conflict)throw new ConflictException('Vehículo no disponible para el intervalo solicitado.');
      const [block]=await m.query<Block[]>('INSERT INTO inventory_blocks(id,vehicle_id,reservation_id,starts_at,ends_at) VALUES(gen_random_uuid(),$1,$2,$3,$4) RETURNING id',[range.vehicle_id,range.reservation_id,start,end]);
      return {reserved:true,idempotent:false,block_id:block.id};
    });
  }
  async deliver(input:DeliverBlock){
    const delivered=date(input.delivered_at);
    const db=await this.database.get();
    return db.transaction(async m=>{
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('reservation:'||$1,0))",[input.reservation_id]);
      const [ref]=await m.query<Block[]>('SELECT vehicle_id FROM inventory_blocks WHERE reservation_id=$1',[input.reservation_id]);
      if(!ref)throw new NotFoundException('Bloque no encontrado.');
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('vehicle:'||$1,0))",[ref.vehicle_id]);
      const [block]=await m.query<Block[]>('SELECT * FROM inventory_blocks WHERE reservation_id=$1 FOR UPDATE',[input.reservation_id]);
      if(block.released_at)throw new ConflictException('Bloque liberado.');
      if(block.delivered_at){
        if(+new Date(block.delivered_at)!==+delivered)throw new ConflictException('Entrega ya registrada.');
        return {delivered:true,idempotent:true};
      }
      await m.query('UPDATE inventory_blocks SET delivered_at=$2 WHERE id=$1',[block.id,delivered]);
      return {delivered:true,idempotent:false};
    });
  }
  async release(input:ReleaseBlock){
    const returned=input.returned_at?date(input.returned_at):null;
    const db=await this.database.get();
    return db.transaction(async m=>{
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('reservation:'||$1,0))",[input.reservation_id]);
      const [ref]=await m.query<Block[]>('SELECT vehicle_id FROM inventory_blocks WHERE reservation_id=$1',[input.reservation_id]);
      if(!ref)throw new NotFoundException('Bloque no encontrado.');
      await m.query("SELECT pg_advisory_xact_lock(hashtextextended('vehicle:'||$1,0))",[ref.vehicle_id]);
      const [block]=await m.query<Block[]>('SELECT * FROM inventory_blocks WHERE reservation_id=$1 FOR UPDATE',[input.reservation_id]);
      if(block.released_at){
        const old=block.returned_at?+new Date(block.returned_at):null;
        if(old!==(returned?+returned:null))throw new ConflictException('Liberación incompatible.');
        return {released:true,idempotent:true,cooldown_ends_at:block.cooldown_ends_at};
      }
      if(block.delivered_at&&!returned)throw new ConflictException('Debe registrar la devolución real.');
      if(returned&&(!block.delivered_at||returned<new Date(block.delivered_at)))throw new ConflictException('Devolución sin entrega válida.');
      const cooldown=returned?new Date(+returned+120*60_000):null;
      await m.query('UPDATE inventory_blocks SET released_at=now(),returned_at=$2,cooldown_ends_at=$3 WHERE id=$1',[block.id,returned,cooldown]);
      return {released:true,idempotent:false,cooldown_ends_at:cooldown?.toISOString()??null};
    });
  }
}
@Controller('api/internal/availability')
export class AvailabilityController{
  constructor(private readonly service:AvailabilityService){}
  @Get('health') health(){return {status:'ok'};}
  @Get('ready') ready(){return this.service.ready();}
  @Post('reserve') @UseGuards(InternalGuard) reserve(@Body() range:ReserveRange){return this.service.reserve(range);}
  @Post('deliver') @UseGuards(InternalGuard) deliver(@Body() input:DeliverBlock){return this.service.deliver(input);}
  @Post('release') @UseGuards(InternalGuard) release(@Body() input:ReleaseBlock){return this.service.release(input);}
}
