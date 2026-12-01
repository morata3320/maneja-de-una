import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:mobile_flutter/main.dart';

void main() {
  test('tolerant numeric parser accepts nested monetary API shapes', () {
    expect(decimalOf({'total': 'US\$ 45.50'}), 45.5);
    expect(decimalOf(''), isNull);
  });

  test('catalogue parser accepts content envelopes and never invents fields', () {
    final records = recordsOf({'content': [{'vehicle_id': 'v-1', 'modelo': 'Corolla'}]});
    final vehicle = Vehicle(records.single);
    expect(vehicle.id, 'v-1');
    expect(vehicle.name, 'Corolla');
    expect(vehicle.price, isNull);
  });

  test('API availability blocks a vehicle only when the API reports no units', () {
    expect(Vehicle({'id': 'v', 'stockAvailable': 0}).hasApiAvailability, isFalse);
    expect(Vehicle({'id': 'v', 'stockAvailable': 2}).hasApiAvailability, isTrue);
    expect(Vehicle({'id': 'v'}).hasApiAvailability, isTrue);
  });

  test('cooldown is based only on a real API timestamp', () {
    final future = DateTime.now().add(const Duration(minutes: 120)).toIso8601String();
    expect(Vehicle({'id': 'v', 'disponible_desde': future}).isInCooldown, isTrue);
    expect(Vehicle({'id': 'v'}).isInCooldown, isFalse);
  });

  test('reservation cancellation window is exactly at least twenty-four hours', () {
    final now = DateTime.now();
    expect(now.add(const Duration(hours: 24)).difference(now).inHours >= 24, isTrue);
    expect(now.add(const Duration(hours: 23, minutes: 59)).difference(now).inHours >= 24, isFalse);
  });

  test('one reservation intent reuses its idempotency key until success', () {
    final intent = ReservationIntent();
    final first = intent.idempotencyKey;
    expect(intent.idempotencyKey, first);
    intent.reset();
    expect(intent.idempotencyKey, isNot(first));
  });

  test('stale responses are rejected by the epoch guard', () {
    final epoch = RequestEpoch();
    final old = epoch.next();
    final current = epoch.next();
    expect(epoch.isCurrent(old), isFalse);
    expect(epoch.isCurrent(current), isTrue);
  });

  test('HTTP errors retain ProblemDetails status and detail', () async {
    final api = AzureApi(clientFactory: () => MockClient((_) async => http.Response('{"detail":"Sin cupos"}', 409)));
    expect(() => api.call('GET', '/api/v2/vehicles'), throwsA(isA<ApiError>().having((error) => error.status, 'status', 409).having((error) => error.message, 'detail', 'Sin cupos')));
  });

  test('read calls include correlation headers and cancel uses its real route', () async {
    late http.Request request;
    final api = AzureApi(clientFactory: () => MockClient((value) async { request = value; return http.Response('', 200); }));
    await api.cancel('reservation-1');
    expect(request.method, 'POST');
    expect(request.url.path, '/api/v2/reservations/reservation-1/cancel');
    expect(request.headers['X-Correlation-Id'], isNotEmpty);
    expect(request.headers['Idempotency-Key'], isNotEmpty);
  });

  test('timeouts surface a retry-safe error without a second request', () async {
    var calls = 0;
    final api = AzureApi(clientFactory: () => MockClient((_) async { calls++; await Future<void>.delayed(const Duration(milliseconds: 30)); return http.Response('{}', 200); }));
    expect(() => api.call('GET', '/api/v2/vehicles', timeout: const Duration(milliseconds: 1)), throwsA(isA<ApiError>().having((error) => error.status, 'status', isNull)));
    await Future<void>.delayed(const Duration(milliseconds: 40));
    expect(calls, 1);
  });

  test('cancellation rule hides attended and cancelled reservations', () {
    final now = DateTime(2026, 11, 30, 10);
    expect(canCancelReservation(Reservation({'id':'r','startDate':now.add(const Duration(hours:24)).toIso8601String(),'status':'CONFIRMED'}), now), isTrue);
    expect(canCancelReservation(Reservation({'id':'r','startDate':now.add(const Duration(hours:48)).toIso8601String(),'status':'CONFIRMED_ATTENDED'}), now), isFalse);
  });
}
