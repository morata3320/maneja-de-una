import 'reflect-metadata';import {DataSource} from 'typeorm';
const db=new DataSource({type:'postgres',url:process.env.DATABASE_URL!});await db.initialize();
try{await db.query(`
CREATE TABLE IF NOT EXISTS notification_inbox(event_id uuid PRIMARY KEY,processed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS reservation_notifications(event_id uuid PRIMARY KEY,reservation_id uuid NOT NULL,event_type text NOT NULL,payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS booking_checkin_notifications(order_id uuid PRIMARY KEY,client_id uuid NOT NULL,external_order_id text NOT NULL UNIQUE,payload jsonb NOT NULL,correlation_id text NOT NULL,status text NOT NULL DEFAULT 'PENDING',attempts integer NOT NULL DEFAULT 0,next_attempt_at timestamptz NOT NULL DEFAULT now(),response_payload jsonb,acknowledged_at timestamptz,last_error text,updated_at timestamptz NOT NULL DEFAULT now(),CHECK(status IN ('PENDING','SENDING','ACKNOWLEDGED')));
CREATE INDEX IF NOT EXISTS checkin_pending ON booking_checkin_notifications(next_attempt_at) WHERE status<>'ACKNOWLEDGED';
`);}finally{await db.destroy();}
