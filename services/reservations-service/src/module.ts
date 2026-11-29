import { Module } from '@nestjs/common';
import { Database, ReservationsController, ReservationsService } from './service.js';
import {InternalGuard} from './internal.guard.js';
import {OutboxRelay} from './outbox.relay.js';
import {SagaConsumer} from './saga.consumer.js';
@Module({ controllers: [ReservationsController], providers: [Database, ReservationsService, InternalGuard, OutboxRelay, SagaConsumer] })
export class ReservationsModule {}
