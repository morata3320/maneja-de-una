import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { connect, type ChannelModel, type ConfirmChannel } from 'amqplib';
import { Database } from '../persistence/database.js';

@Injectable()
export class CustomerOutboxRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(CustomerOutboxRelay.name);
  private timer?: NodeJS.Timeout;
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;
  constructor(private readonly database: Database) {}

  onApplicationBootstrap() {
    if (process.env.RABBITMQ_ENABLED === 'true') this.timer = setInterval(() => void this.flush(), 1000).unref();
  }
  async onApplicationShutdown() { if (this.timer) clearInterval(this.timer); await this.channel?.close(); await this.connection?.close(); }

  private async flush() {
    try {
      const db = await this.database.db();
      await db.transaction(async (manager) => {
        const rows = await manager.query<Array<{ id: string; event_type: string; aggregate_id: string; payload: unknown; correlation_id: string | null; traceparent: string | null; attempts: number }>>(
          'SELECT * FROM outbox_events WHERE published_at IS NULL AND available_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20',
        );
        for (const row of rows) {
          try {
            const channel = await this.channelForPublish();
            await new Promise<void>((resolve, reject) => channel.publish('maneja.domain.events', row.event_type, Buffer.from(JSON.stringify({ event_id: row.id, event_type: row.event_type, occurred_at: new Date().toISOString(), producer: 'customers-service', correlation_id: row.correlation_id, causation_id: null, schema_version: 1, data: row.payload })), { persistent: true, contentType: 'application/json', messageId: row.id, headers: { traceparent: row.traceparent ?? undefined } }, (error) => error ? reject(error) : resolve()));
            await manager.query('UPDATE outbox_events SET published_at=now(),last_error=NULL WHERE id=$1', [row.id]);
          } catch (error) {
            const attempts = row.attempts + 1;
            await manager.query("UPDATE outbox_events SET attempts=$2,last_error=$3,available_at=now()+(LEAST(300,POWER(2,LEAST($2,8))) * interval '1 second') WHERE id=$1", [row.id, attempts, error instanceof Error ? error.message.slice(0, 300) : 'PUBLISH_FAILED']);
          }
        }
      });
    } catch (error) { this.logger.error(error instanceof Error ? error.message : 'outbox flush failed'); }
  }

  private async channelForPublish(): Promise<ConfirmChannel> {
    if (this.channel) return this.channel;
    const url = process.env.RABBITMQ_URL; if (!url) throw new Error('RABBITMQ_URL is required');
    if (process.env.NODE_ENV === 'production' && !url.startsWith('amqps:')) throw new Error('AMQPS is required in production');
    this.connection = await connect(url);
    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertExchange('maneja.domain.events', 'topic', { durable: true });
    return this.channel;
  }
}
