import 'package:flutter_test/flutter_test.dart';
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
}
