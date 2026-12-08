import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_flutter/main.dart';

void main() {
  test('reservation parser keeps API-provided voucher information', () {
    final reservation = Reservation({
      'id': 'r-1',
      'pnr': 'MDU-123',
      'vehicle': {'name': 'Toyota Corolla'},
      'total': '45.50',
      'startsAt': '2026-12-10T10:00:00.000Z',
      'endsAt': '2026-12-11T10:00:00.000Z',
    });
    expect(reservation.code, 'MDU-123');
    expect(reservation.vehicleName, 'Toyota Corolla');
    expect(reservation.total, 45.5);
  });

  test(
    'official client cancellation remains subject to the API-facing rule',
    () {
      final now = DateTime(2026, 12, 8, 10);
      expect(
        canCancelReservation(
          Reservation({
            'id': 'r',
            'startsAt': now.add(const Duration(hours: 24)).toIso8601String(),
            'status': 'CONFIRMED',
          }),
          now,
        ),
        isTrue,
      );
      expect(
        canCancelReservation(
          Reservation({
            'id': 'r',
            'startsAt': now
                .add(const Duration(hours: 23, minutes: 59))
                .toIso8601String(),
            'status': 'CONFIRMED',
          }),
          now,
        ),
        isFalse,
      );
    },
  );
}
