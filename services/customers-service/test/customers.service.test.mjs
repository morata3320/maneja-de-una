import assert from 'node:assert/strict';
import test from 'node:test';
import { CustomersService } from '../dist/customers/customers.service.js';

test('create writes customer and transactional outbox in one transaction', async () => {
  const calls = [];
  const manager = {
    async query(sql, parameters = []) {
      calls.push([String(sql), parameters]);
      if (String(sql).includes('SELECT id,name,email')) return [];
      return [];
    },
  };
  const database = { async db() { return { transaction: async (callback) => callback(manager) }; } };
  const service = new CustomersService(database);
  const result = await service.create({ nombre: 'Ana Pérez', email: 'ANA@EXAMPLE.COM', identificacion: '1712345678', telefono: '0999999999', licencia: 'LIC-1' }, 'corr-1');
  assert.match(result.client_id, /^[0-9a-f-]{36}$/);
  assert.ok(calls.some(([sql]) => sql.includes('INSERT INTO customers')));
  assert.ok(calls.some(([sql]) => sql.includes('INSERT INTO outbox_events')));
});

test('find preserves the external V3 representation', async () => {
  const database = { async db() { return { query: async () => [{ id: '00000000-0000-4000-8000-000000000001', name: 'Ana Pérez', email: 'ana@example.com', identification: '1712345678', phone: '0999999999', license: 'LIC-1', version: '1' }] }; } };
  const service = new CustomersService(database);
  assert.deepEqual(await service.find({ identificacion: '1712345678' }), {
    client_id: '00000000-0000-4000-8000-000000000001', nombre: 'Ana Pérez', email: 'ana@example.com', identificacion: '1712345678',
  });
});
