import { Injectable, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { connect, type ChannelModel, type ConfirmChannel } from 'amqplib';
import { Database } from './database.js';

@Injectable()
export class SupplierOutboxRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private timer?: NodeJS.Timeout; private connection?: ChannelModel; private channel?: ConfirmChannel;
  constructor(private readonly database: Database) {}
  onApplicationBootstrap() { if (process.env.RABBITMQ_ENABLED === 'true') this.timer = setInterval(() => void this.flush(), 1000).unref(); }
  async onApplicationShutdown() { if (this.timer) clearInterval(this.timer); await this.channel?.close(); await this.connection?.close(); }
  private async flush() { const db = await this.database.db(); await db.transaction(async m => { const rows = await m.query<Array<{id:string;event_type:string;payload:unknown;correlation_id:string|null;attempts:number}>>('SELECT * FROM outbox_events WHERE published_at IS NULL AND available_at<=now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20'); for (const row of rows) try { const channel = await this.confirm(); await new Promise<void>((ok, fail) => channel.publish('maneja.domain.events', row.event_type, Buffer.from(JSON.stringify({event_id:row.id,event_type:row.event_type,occurred_at:new Date().toISOString(),producer:'suppliers-service',correlation_id:row.correlation_id,causation_id:null,schema_version:1,data:row.payload})), {persistent:true,deliveryMode:2,messageId:row.id}, e=>e?fail(e):ok())); await m.query('UPDATE outbox_events SET published_at=now(),last_error=NULL WHERE id=$1',[row.id]); } catch (e) { await m.query("UPDATE outbox_events SET attempts=attempts+1,last_error=$2,available_at=now()+(LEAST(300,POWER(2,LEAST(attempts+1,8))) * interval '1 second') WHERE id=$1",[row.id,e instanceof Error?e.message:'PUBLISH_FAILED']); } }); }
  private async confirm() { if (this.channel) return this.channel; const url=process.env.RABBITMQ_URL;if(!url)throw new Error('RABBITMQ_URL is required'); this.connection=await connect(url);this.channel=await this.connection.createConfirmChannel();await this.channel.assertExchange('maneja.domain.events','topic',{durable:true});return this.channel; }
}
