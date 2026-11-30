import 'reflect-metadata';
import { DataSource } from 'typeorm';
const dataSource = new DataSource({ type: 'postgres', url: process.env.DATABASE_URL! });
await dataSource.initialize();
await dataSource.transaction(async manager => {
  await manager.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
  await manager.query('CREATE TABLE IF NOT EXISTS inventory_blocks(id uuid PRIMARY KEY, vehicle_id uuid NOT NULL, reservation_id uuid NOT NULL UNIQUE, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, released_at timestamptz, returned_at timestamptz, cooldown_ends_at timestamptz, CHECK(starts_at < ends_at))');
  await manager.query('ALTER TABLE inventory_blocks ADD COLUMN IF NOT EXISTS reservation_id uuid');
  await manager.query('ALTER TABLE inventory_blocks ADD COLUMN IF NOT EXISTS returned_at timestamptz');
  await manager.query('ALTER TABLE inventory_blocks ADD COLUMN IF NOT EXISTS cooldown_ends_at timestamptz');
  await manager.query('CREATE UNIQUE INDEX IF NOT EXISTS inventory_blocks_reservation_id_uq ON inventory_blocks(reservation_id) WHERE reservation_id IS NOT NULL');
  await manager.query('ALTER TABLE inventory_blocks ADD COLUMN IF NOT EXISTS delivered_at timestamptz');
  await manager.query('CREATE INDEX IF NOT EXISTS inventory_blocks_cooldown_idx ON inventory_blocks(vehicle_id, returned_at, cooldown_ends_at) WHERE cooldown_ends_at IS NOT NULL');
  await manager.query('CREATE INDEX IF NOT EXISTS inventory_blocks_active_range_idx ON inventory_blocks(vehicle_id, starts_at, ends_at) WHERE released_at IS NULL');
});
await dataSource.query(`
CREATE TABLE IF NOT EXISTS inventory_holds(id uuid PRIMARY KEY,search_id uuid NOT NULL,vehicle_id uuid NOT NULL,owner_id text NOT NULL,starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,consumed_by uuid UNIQUE REFERENCES inventory_blocks(reservation_id),created_at timestamptz NOT NULL DEFAULT now(),CHECK(starts_at<ends_at));
CREATE INDEX IF NOT EXISTS inventory_holds_range ON inventory_holds(vehicle_id,starts_at,ends_at,expires_at) WHERE consumed_by IS NULL;
`);await dataSource.query('ALTER TABLE inventory_holds ADD COLUMN IF NOT EXISTS price_per_day numeric(12,2), ADD COLUMN IF NOT EXISTS currency text');await dataSource.destroy();
