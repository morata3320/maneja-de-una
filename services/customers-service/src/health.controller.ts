import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Database } from './persistence/database.js';

@Controller()
export class HealthController {
  constructor(private readonly database: Database) {}

  @Get('health/live')
  live() { return { status: 'ok', service: 'customers-service' }; }

  @Get('health/ready')
  async ready() {
    try {
      const db = await this.database.db();
      await db.query('SELECT 1');
      return { status: 'ready', service: 'customers-service' };
    } catch { throw new ServiceUnavailableException('database unavailable'); }
  }
}
