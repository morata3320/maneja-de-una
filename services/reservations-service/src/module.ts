import { Module } from '@nestjs/common';
import { Database, ReservationsController, ReservationsService } from './service.js';
@Module({ controllers: [ReservationsController], providers: [Database, ReservationsService] })
export class ReservationsModule {}
