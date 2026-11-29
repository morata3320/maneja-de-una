import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class Database implements OnApplicationShutdown {
  readonly source: DataSource;

  constructor() {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is required');
    this.source = new DataSource({ type: 'postgres', url, ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false });
  }

  async db(): Promise<DataSource> {
    if (!this.source.isInitialized) await this.source.initialize();
    return this.source;
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.source.isInitialized) await this.source.destroy();
  }
}
