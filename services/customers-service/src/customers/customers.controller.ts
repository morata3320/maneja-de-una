import { Body, Controller, Get, Headers, Post, Query, UseGuards } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import { CreateCustomerDto, FindCustomerDto } from './customers.dto.js';
import { BookingApiKeyGuard } from '../security/booking-api-key.guard.js';

@Controller('api/v3/clientes')
@UseGuards(BookingApiKeyGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  find(@Query() query: FindCustomerDto) { return this.customers.find(query); }

  @Post()
  create(@Body() body: CreateCustomerDto, @Headers('x-correlation-id') correlationId?: string, @Headers('traceparent') traceparent?: string) {
    return this.customers.create(body, correlationId, traceparent);
  }
}
