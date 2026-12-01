import { AutosV3Service } from './autos-v3.service';
import type { AutosV2Service } from '../autos-v2/autos-v2.service';

describe('AutosV3Service order lifecycle', () => {
  const actor = { id: 'booking', role: 'INTEGRATION', scopes: [] };

  it.each([
    ['RESERVADO', { status: 'CONFIRMED' }],
    ['CHECKIN_DIGITAL', { status: 'CONFIRMED', digital_checkin_at: new Date() }],
    ['ENTREGADO', { status: 'CONFIRMED', delivered_at: new Date() }],
    [
      'CONFIRMADO_ASISTIDO',
      {
        status: 'CONFIRMED',
        delivered_at: new Date(),
        booking_checkin: { acknowledged: true },
      },
    ],
    ['RETURNED', { status: 'COMPLETED', returned_at: new Date() }],
  ])('derives %s solely from persisted lifecycle evidence', async (expected, row) => {
    const autos = {
      order: jest.fn().mockResolvedValue({
        auto_id: 'vehicle-1',
        pnr: 'MDU-TEST',
        moneda: 'USD',
        precio_total_monto: 10,
        ...row,
      }),
    } as unknown as AutosV2Service;
    const service = new AutosV3Service(autos);

    await expect(service.order('order-1', actor)).resolves.toMatchObject({
      status: expected,
      estado: expected,
    });
  });
});
