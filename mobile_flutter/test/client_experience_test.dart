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
    final requests = <http.Request>[];
    final api = AzureApi(
      clientFactory: () => MockClient((value) async {
        requests.add(value);
        if (value.url.path == '/api/v3/autos/search') {
          return http.Response('{"data":[{"id":"vehicle-1"}]}', 200);
        }
        return http.Response('{"id":"vehicle-1","stockAvailable":1}', 200);
      }),
    );
    await api.vehicleAvailability(
      'vehicle-1',
      DateTime(2026, 12, 10, 10),
      DateTime(2026, 12, 12, 10),
    );
    expect(requests.first.method, 'GET');
    expect(requests.first.url.path, '/api/v2/vehicles/vehicle-1');
    expect(requests.first.url.queryParameters, {
      'startDate': '2026-12-10',
      'endDate': '2026-12-12',
    });
    expect(requests.last.method, 'POST');
    expect(requests.last.url.path, '/api/v3/autos/search');
  });

  test(
    'V3 exclusion makes an aggregate V2 unit unavailable to reserve',
    () async {
      final api = AzureApi(
        clientFactory: () => MockClient((value) async {
          if (value.url.path == '/api/v3/autos/search') {
            return http.Response('{"data":[]}', 200);
          }
          return http.Response('{"id":"vehicle-1","stockAvailable":2}', 200);
        }),
      );
      final availability = await api.vehicleAvailability(
        'vehicle-1',
        DateTime(2026, 12, 15),
        DateTime(2026, 12, 17),
      );
      expect(availability.availableUnits, 0);
      expect(availability.hasApiAvailability, isFalse);
    },
  );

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
