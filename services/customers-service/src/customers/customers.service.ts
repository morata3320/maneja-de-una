import {captureTrace} from '../messaging/trace-context.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Database } from '../persistence/database.js';
import type { CreateCustomerDto, FindCustomerDto } from './customers.dto.js';

type Customer = { id: string; name: string; email: string; identification: string; phone: string; license: string; version: string };

@Injectable()
export class CustomersService {
  constructor(private readonly database: Database) {}

  async find(query: FindCustomerDto) {
    const email = query.email?.toLowerCase() ?? null;
    const identification = query.identificacion ?? null;
    if (!email && !identification) throw new BadRequestException('email o identificacion es obligatorio.');
    const db = await this.database.db();
    const [customer] = await db.query<Customer[]>(
      `SELECT id,name,email,identification,phone,license,version FROM customers
       WHERE ($1::text IS NULL OR lower(email)=$1) AND ($2::text IS NULL OR identification=$2) LIMIT 1`,
      [email, identification],
    );
    if (!customer) throw new NotFoundException('Cliente no encontrado.');
    return this.view(customer);
  }

  async create(body: CreateCustomerDto, correlationId?: string, traceparent?: string) {
    const input = {
      name: body.nombre.trim(), email: body.email.trim().toLowerCase(), identification: body.identificacion.trim(),
      phone: body.telefono.trim(), license: body.licencia.trim(),
    };
    const db = await this.database.db();
    return db.transaction(async (manager) => {
      for (const key of [`customer:email:${input.email}`, `customer:identification:${input.identification}`].sort())
        await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [key]);
      const matches = await manager.query<Customer[]>(
        'SELECT id,name,email,identification,phone,license,version FROM customers WHERE lower(email)=$1 OR identification=$2 FOR UPDATE',
        [input.email, input.identification],
      );
      if (new Set(matches.map((item) => item.id)).size > 1)
        throw new ConflictException('El email y la identificacion pertenecen a clientes diferentes.');
      const existing = matches[0];
      const id = existing?.id ?? randomUUID();
      const version = Number(existing?.version ?? 0) + 1;
      if (existing) await manager.query(
        'UPDATE customers SET name=$2,email=$3,identification=$4,phone=$5,license=$6,version=$7,updated_at=now() WHERE id=$1',
        [id, input.name, input.email, input.identification, input.phone, input.license, version],
      );
      else await manager.query(
        'INSERT INTO customers(id,name,email,identification,phone,license,version) VALUES($1,$2,$3,$4,$5,$6,$7)',
        [id, input.name, input.email, input.identification, input.phone, input.license, version],
      );
      await manager.query(
        'INSERT INTO outbox_events(id,event_type,aggregate_id,payload,correlation_id,traceparent) VALUES($1,$2,$3,$4,$5,$6)',
        [randomUUID(), 'client.upserted.v1', id, { client_id: id, ...input, version }, correlationId ?? null, captureTrace(traceparent)],
      );
      return { client_id: id };
    });
  }

  private view(customer: Customer) {
    return { client_id: customer.id, nombre: customer.name, email: customer.email, identificacion: customer.identification };
  }
}
