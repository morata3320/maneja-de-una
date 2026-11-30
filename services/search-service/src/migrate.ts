import 'reflect-metadata';import {DataSource} from 'typeorm';
const db=new DataSource({type:'postgres',url:process.env.DATABASE_URL!});await db.initialize();try{await db.query(`
CREATE TABLE IF NOT EXISTS search_contexts(id uuid PRIMARY KEY,affiliate text NOT NULL,context jsonb NOT NULL,results jsonb NOT NULL,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS search_contexts_expiry ON search_contexts(expires_at);
CREATE TABLE IF NOT EXISTS search_inbox(event_id uuid PRIMARY KEY,processed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vehicle_projection(vehicle_id uuid PRIMARY KEY,version bigint NOT NULL,record jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS listing_projection(vehicle_id uuid PRIMARY KEY,listing_id uuid NOT NULL,version bigint NOT NULL,visible boolean NOT NULL,price numeric(12,2) NOT NULL,currency text NOT NULL);
CREATE TABLE IF NOT EXISTS reference_projection(resource text NOT NULL,reference_id uuid NOT NULL,record jsonb NOT NULL,occurred_at timestamptz NOT NULL,PRIMARY KEY(resource,reference_id));
CREATE INDEX IF NOT EXISTS search_listing_price ON listing_projection(price) WHERE visible;
`);}finally{await db.destroy();}
