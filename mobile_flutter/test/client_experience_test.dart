import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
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

  test('vehicle availability uses the documented V2 date query', () async {
    late http.Request request;
    final api = AzureApi(
      clientFactory: () => MockClient((value) async {
        request = value;
        return http.Response('{"id":"vehicle-1","stockAvailable":1}', 200);
      }),
    );
    await api.vehicleAvailability(
      'vehicle-1',
      DateTime(2026, 12, 10, 10),
      DateTime(2026, 12, 12, 10),
    );
    expect(request.method, 'GET');
    expect(request.url.path, '/api/v2/vehicles/vehicle-1');
    expect(request.url.queryParameters, {
      'startDate': '2026-12-10',
      'endDate': '2026-12-12',
    });
  });

  test(
    'login exposes the API role for official-client access control',
    () async {
      final api = AzureApi(
        clientFactory: () => MockClient(
          (_) async => http.Response(
            '{"accessToken":"customer-token","user":{"role":"USER"}}',
            200,
          ),
        ),
      );
      expect(await api.login('cliente@example.com', 'Password1'), 'USER');
      expect(api.token, 'customer-token');
    },
  );
}
