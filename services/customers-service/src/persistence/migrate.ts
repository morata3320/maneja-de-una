import 'reflect-metadata';
import { DataSource } from 'typeorm';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const db = new DataSource({ type: 'postgres', url, ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false });

async function migrate() {
  await db.initialize();
  await db.transaction(async (manager) => {
    await manager.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        email text NOT NULL,
        identification text NOT NULL UNIQUE,
        phone text NOT NULL,
        license text NOT NULL,
        version bigint NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS customers_email_unique ON customers(lower(email));
      CREATE TABLE IF NOT EXISTS outbox_events (
        id uuid PRIMARY KEY,
        event_type text NOT NULL,
        aggregate_id uuid NOT NULL,
        payload jsonb NOT NULL,
        correlation_id text,
        traceparent text,
        attempts integer NOT NULL DEFAULT 0,
        available_at timestamptz NOT NULL DEFAULT now(),
        published_at timestamptz,
        last_error text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS customers_outbox_pending_idx
        ON outbox_events(available_at,id) WHERE published_at IS NULL;
      CREATE TABLE IF NOT EXISTS inbox_messages (
        consumer text NOT NULL,
        message_id uuid NOT NULL,
        processed_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY(consumer,message_id)
      );
    `);
  });
  await db.destroy();
}

void migrate().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : 'migration failed');
  if (db.isInitialized) await db.destroy();
  process.exitCode = 1;
});
