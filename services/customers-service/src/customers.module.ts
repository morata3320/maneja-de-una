import { Module } from '@nestjs/common';
import { CustomersController } from './customers/customers.controller.js';
import { CustomersService } from './customers/customers.service.js';
import { BookingApiKeyGuard } from './security/booking-api-key.guard.js';
import { Database } from './persistence/database.js';
import { CustomerOutboxRelay } from './messaging/customer-outbox.relay.js';
import { HealthController } from './health.controller.js';

@Module({
  controllers: [CustomersController, HealthController],
  providers: [Database, CustomersService, BookingApiKeyGuard, CustomerOutboxRelay],
})
export class CustomersModule {}
