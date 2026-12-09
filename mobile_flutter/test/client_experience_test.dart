// ignore_for_file: deprecated_member_use

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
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

  test('reservation parser keeps paginated-detail operational states', () {
    final reservation = Reservation({
      'id': 'r-1',
      'status': 'CONFIRMED',
      'locator': 'MDU-1',
      'vehicle': {'id': 'v-1', 'name': 'Toyota Corolla'},
      'pickupDepot': {'name': 'Centro', 'location': 'Quito'},
      'payment': {'status': 'APPROVED', 'paymentReference': 'PAY-1'},
      'digitalCheckinAt': null,
    });
    expect(reservation.vehicleId, 'v-1');
    expect(reservation.pickupLocation, 'Quito');
    expect(reservation.paymentStatus, 'APPROVED');
    expect(reservation.paymentReference, 'PAY-1');
    expect(reservation.canDigitalCheckin, isTrue);
  });

  test(
    'payment confirmation and digital check-in use real API routes',
    () async {
      final requests = <http.Request>[];
      final api = AzureApi(
        clientFactory: () => MockClient((request) async {
          requests.add(request);
          if (request.url.path.endsWith('/checkin')) {
            return http.Response(
              '{"checkin_status":"COMPLETADO","voucher_qr_data":"MDU:1"}',
              200,
            );
          }
          return http.Response(
            '{"status":"APPROVED","paymentReference":"PAY-1"}',
            201,
          );
        }),
      );
      final payment = await api.simulatePayment(
        reservationId: '88d0b280-1c5c-48af-ae05-9dd7c4386ad8',
        cardholderName: 'Ana Perez',
        cardNumber: '4111111111111111',
        expiryMonth: 12,
        expiryYear: 2030,
        cvv: '123',
      );
      final checkin = await api.digitalCheckin(
        reservationId: '88d0b280-1c5c-48af-ae05-9dd7c4386ad8',
        document: '1710034065',
        license: 'LIC-1',
      );
      expect(payment.reference, 'PAY-1');
      expect(checkin.voucherQrData, 'MDU:1');
      expect(requests[0].url.path, '/api/v2/payments/simulate');
      expect(
        requests[1].url.path,
        '/api/v3/autos/reservas/88d0b280-1c5c-48af-ae05-9dd7c4386ad8/checkin',
      );
      expect(jsonDecode(requests[1].body), {
        'documento_identidad': '1710034065',
        'numero_licencia': 'LIC-1',
      });
    },
  );

  test('simulated payment validators constrain sensitive fields locally', () {
    final formatted = CardNumberFormatter().formatEditUpdate(
      const TextEditingValue(),
      const TextEditingValue(text: '411111111111111122222'),
    );
    expect(formatted.text, '4111 1111 1111 1111 222');
    expect(formatted.text.replaceAll(' ', '').length, 19);
    expect(isValidPaymentHolder('Cliente Prueba'), isTrue);
    expect(isValidPaymentHolder('123456'), isFalse);
    expect(isValidPaymentExpiry(12, 2027, DateTime(2026, 12)), isTrue);
    expect(isValidPaymentExpiry(11, 2026, DateTime(2026, 12)), isFalse);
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

  test('customer registration validators enforce the documented DTO rules', () {
    expect(isValidEcuadorianCedula('1710034065'), isTrue);
    expect(isValidEcuadorianCedula('1710034066'), isFalse);
    expect(isValidPhone('+593991234567'), isTrue);
    expect(isValidPhone('abc'), isFalse);
    expect(isValidPassword('Password1'), isTrue);
    expect(isValidPassword('password1'), isFalse);
    expect(isValidPassword('PASSWORD1'), isFalse);
  });

  test('registration posts exactly RegisterV2Dto fields', () async {
    late http.Request request;
    final api = AzureApi(
      clientFactory: () => MockClient((value) async {
        request = value;
        return http.Response('{"id":"new-user"}', 201);
      }),
    );
    await api.register(
      firstName: 'Ana',
      lastName: 'Pérez',
      cedula: '1710034065',
      phone: '+593991234567',
      email: 'ana@example.com',
      password: 'Password1',
    );
    expect(request.method, 'POST');
    expect(request.url.path, '/api/v2/auth/register');
    expect(jsonDecode(request.body), {
      'firstName': 'Ana',
      'lastName': 'Pérez',
      'cedula': '1710034065',
      'phone': '+593991234567',
      'email': 'ana@example.com',
      'password': 'Password1',
    });
  });

  test('vehicle parses real V2 technical fields without invented data', () {
    final vehicle = Vehicle({
      'id': 'v',
      'brand': 'Toyota',
      'model': 'Corolla',
      'category': 'Sedan',
      'year': 2026,
      'transmission': 'AUTOMATIC',
      'fuelType': 'GASOLINE',
      'seats': 5,
      'doors': 4,
      'bagCapacity': 2,
      'mileage': 1200,
      'location': 'Centro Quito',
      'pickupDepots': [
        {'id': 1, 'name': 'Agencia Centro', 'location': 'Centro Quito'},
      ],
    });
    expect(vehicle.name, 'Toyota Corolla');
    expect(vehicle.pickupDepots.single.label, 'Centro Quito');
    expect(vehicle.bagCapacity, 2);
  });

  testWidgets('login exposes customer account creation navigation', (
    tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: LoginScreen()));
    expect(find.text('Crear cuenta'), findsOneWidget);
    await tester.tap(find.text('Crear cuenta'));
    await tester.pumpAndSettle();
    expect(find.text('Crea tu cuenta'), findsOneWidget);
  });
}
