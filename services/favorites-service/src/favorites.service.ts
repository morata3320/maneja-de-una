import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Database } from './database.js';

type Row = Record<string, unknown>;
const expose = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([k, v]) => [
  k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()),
  k === 'price_per_day' && typeof v === 'string' ? Number(v) : v,
]));

@Injectable()
export class FavoritesService {
  constructor(private readonly database: Database) {}

  private async vehicle(id: string): Promise<Row | null> {
    const base = process.env.CATALOG_SERVICE_URL;
    if (!base) throw new ServiceUnavailableException('Catalog service not configured');
    try {
      const response = await fetch(new URL('/api/v2/vehicles/' + encodeURIComponent(id), base), {
        signal: AbortSignal.timeout(3000), redirect: 'error',
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Catalog request failed');
      const row = await response.json() as Row;
      if (!row || row.id !== id) throw new Error('Invalid catalog response');
      return row;
    } catch {
      throw new ServiceUnavailableException('Catalog service unavailable');
    }
  }

  async list(userId: string, version: 1 | 2 = 2) {
    const db = await this.database.db();
    if (version === 1) return db.query(
      'SELECT id, vehicle_id AS "vehicleId", created_at AS "createdAt" FROM favorites WHERE user_id=$1 ORDER BY created_at',
      [userId],
    );
    const rows = await db.query<Array<{vehicle_id: string; created_at: Date}>>(
      'SELECT vehicle_id, created_at FROM favorites WHERE user_id=$1 ORDER BY created_at DESC', [userId],
    );
    const result: Row[] = [];
    for (let i = 0; i < rows.length; i += 8) {
      const chunk = await Promise.all(rows.slice(i, i + 8).map(async row => {
        const vehicle = await this.vehicle(row.vehicle_id);
        return vehicle ? {...expose(vehicle), favoritedAt: row.created_at} : null;
      }));
      for (const item of chunk) if (item) result.push(item);
    }
    return result;
  }

  async add(userId: string, vehicleId: string, version: 1 | 2 = 2) {
    const vehicle = await this.vehicle(vehicleId);
    if (!vehicle || (version === 1 && vehicle.active !== true)) throw new NotFoundException('Vehiculo no encontrado');
    const db = await this.database.db();
    if (version === 1) {
      await db.query('INSERT INTO favorites(id,user_id,vehicle_id) VALUES($1,$2,$3) ON CONFLICT(user_id,vehicle_id) DO NOTHING', [randomUUID(),userId,vehicleId]);
      return {vehicleId};
    }
    try {
      const [row] = await db.query<Row[]>('INSERT INTO favorites(id,user_id,vehicle_id) VALUES($1,$2,$3) RETURNING *', [randomUUID(),userId,vehicleId]);
      return expose(row);
    } catch (error) {
      if ((error as {code?: string}).code === '23505') throw new ConflictException('Favorito ya agregado');
      throw error;
    }
  }

  async remove(userId: string, vehicleId: string, version: 1 | 2 = 2) {
    const rows = await (await this.database.db()).query<Row[]>(
      'WITH deleted AS (DELETE FROM favorites WHERE user_id=$1 AND vehicle_id=$2 RETURNING id) SELECT id FROM deleted', [userId, vehicleId],
    );
    if (!rows.length && version === 2) throw new NotFoundException();
  }
}
