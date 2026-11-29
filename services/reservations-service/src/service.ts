import { BadRequestException, Body, Controller, Get, Headers, Injectable, Post } from '@nestjs/common';
import { IsDateString, IsString, IsUUID } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

class RequestReservation { @IsUUID() vehicle_id!: string; @IsUUID() client_id!: string; @IsDateString() pickup_at!: string; @IsDateString() dropoff_at!: string; @IsString() correlation_id!: string; }
@Injectable() export class Database { readonly db = new DataSource({ type: 'postgres', url: process.env.DATABASE_URL! }); async get() { if (!this.db.isInitialized) await this.db.initialize(); return this.db; } }
@Injectable() export class ReservationsService {
  constructor(private readonly database: Database) {}
  async request(input: RequestReservation, idempotencyKey: string | undefined) {
    if (!idempotencyKey) throw new BadRequestException('Idempotency-Key es obligatorio.');
    const pickup = new Date(input.pickup_at), dropoff = new Date(input.dropoff_at);
    if (Number.isNaN(+pickup) || Number.isNaN(+dropoff) || pickup >= dropoff) throw new BadRequestException('Período inválido.');
    const db = await this.database.get();
    return db.transaction(async manager => {
      const [prior] = await manager.query('SELECT response FROM reservation_idempotency WHERE idempotency_key=$1 FOR UPDATE', [idempotencyKey]);
      if (prior) return { ...prior.response, idempotent: true };
      const reservationId = randomUUID(); const pnr = `MDU-${reservationId.replaceAll('-', '').slice(0, 8).toUpperCase()}`;
      const response = { reservation_id: reservationId, pnr, status: 'PENDING_AVAILABILITY', idempotent: false };
      await manager.query('INSERT INTO reservations(id,pnr,vehicle_id,client_id,pickup_at,dropoff_at,status,correlation_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [reservationId, pnr, input.vehicle_id, input.client_id, pickup, dropoff, 'PENDING_AVAILABILITY', input.correlation_id]);
      await manager.query('INSERT INTO reservation_sagas(id,reservation_id,state,step,correlation_id) VALUES(gen_random_uuid(),$1,$2,$3,$4)', [reservationId, 'STARTED', 'AVAILABILITY_RESERVE', input.correlation_id]);
      await manager.query('INSERT INTO reservation_idempotency(idempotency_key,response) VALUES($1,$2)', [idempotencyKey, JSON.stringify(response)]);
      await manager.query('INSERT INTO reservation_outbox(id,event_type,aggregate_id,payload) VALUES(gen_random_uuid(),$1,$2,$3)', ['reservation.requested.v1', reservationId, JSON.stringify({ ...input, reservation_id: reservationId, pnr })]);
      return response;
    });
  }
}
@Controller('api/internal/reservations') export class ReservationsController {
  constructor(private readonly service: ReservationsService) {}
  @Get('health') health() { return { status: 'ok' }; }
  @Post('request') request(@Body() body: RequestReservation, @Headers('idempotency-key') key?: string) { return this.service.request(body, key); }
}
