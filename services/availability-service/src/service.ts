import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException, Post } from '@nestjs/common';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { DataSource } from 'typeorm';

class ReserveRange { @IsUUID() vehicle_id!: string; @IsUUID() reservation_id!: string; @IsDateString() starts_at!: string; @IsDateString() ends_at!: string; }
class ReleaseBlock { @IsUUID() reservation_id!: string; @IsOptional() @IsDateString() returned_at?: string; }
@Injectable() export class Database { readonly db = new DataSource({ type: 'postgres', url: process.env.DATABASE_URL! }); async get() { if (!this.db.isInitialized) await this.db.initialize(); return this.db; } }
@Injectable() export class AvailabilityService {
  constructor(private readonly database: Database) {}
  async reserve(range: ReserveRange) {
    const start = new Date(range.starts_at), end = new Date(range.ends_at);
    if (Number.isNaN(+start) || Number.isNaN(+end) || start >= end) throw new BadRequestException('Período inválido.');
    const db = await this.database.get();
    return db.transaction(async manager => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [range.vehicle_id]);
      const [existing] = await manager.query('SELECT id FROM inventory_blocks WHERE reservation_id=$1 FOR UPDATE', [range.reservation_id]);
      if (existing) return { reserved: true, idempotent: true, block_id: existing.id };
      const [conflict] = await manager.query('SELECT id FROM inventory_blocks WHERE vehicle_id=$1 AND starts_at<$3 AND ends_at>$2 AND released_at IS NULL FOR UPDATE', [range.vehicle_id, start, end]);
      if (conflict) throw new ConflictException('Vehículo no disponible para el intervalo solicitado.');
      const [block] = await manager.query('INSERT INTO inventory_blocks(id,vehicle_id,reservation_id,starts_at,ends_at) VALUES(gen_random_uuid(),$1,$2,$3,$4) RETURNING id', [range.vehicle_id, range.reservation_id, start, end]);
      return { reserved: true, idempotent: false, block_id: block.id };
    });
  }
  async release(input: ReleaseBlock) {
    const db = await this.database.get();
    return db.transaction(async manager => {
      const [block] = await manager.query('SELECT * FROM inventory_blocks WHERE reservation_id=$1 FOR UPDATE', [input.reservation_id]);
      if (!block) throw new NotFoundException('Bloque de disponibilidad no encontrado.');
      if (block.released_at) return { released: true, idempotent: true, cooldown_ends_at: block.cooldown_ends_at };
      const returnedAt = input.returned_at ? new Date(input.returned_at) : null;
      if (returnedAt && Number.isNaN(+returnedAt)) throw new BadRequestException('returned_at inválido.');
      const cooldownEndsAt = returnedAt ? new Date(returnedAt.getTime() + 120 * 60_000) : null;
      await manager.query('UPDATE inventory_blocks SET released_at=now(), returned_at=$2, cooldown_ends_at=$3 WHERE id=$1', [block.id, returnedAt, cooldownEndsAt]);
      return { released: true, idempotent: false, cooldown_ends_at: cooldownEndsAt?.toISOString() ?? null };
    });
  }
}
@Controller('api/internal/availability') export class AvailabilityController { constructor(private readonly service: AvailabilityService) {} @Get('health') health() { return { status: 'ok' }; } @Post('reserve') reserve(@Body() range: ReserveRange) { return this.service.reserve(range); } @Post('release') release(@Body() input: ReleaseBlock) { return this.service.release(input); } }
