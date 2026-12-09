import 'dart:async';
import 'dart:convert';

// ignore_for_file: deprecated_member_use, use_build_context_synchronously
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import 'app_theme.dart';
import 'widgets/brand_logo.dart';
import 'widgets/vehicle_image.dart';

const azureApi = String.fromEnvironment(
  'API_URL',
  defaultValue: 'https://maneja-de-una-autos-api.azurewebsites.net',
);
const requestIds = Uuid();

String? valueOf(Map<String, dynamic> json, List<String> keys) {
  for (final key in keys) {
    final value = json[key];
    if (value != null &&
        value is! Map &&
        value is! List &&
        '$value'.trim().isNotEmpty) {
      return '$value'.trim();
    }
  }
  return null;
}

double? decimalOf(dynamic value) {
  if (value is num) return value.toDouble();
  if (value is String) {
    return double.tryParse(value.replaceAll(RegExp(r'[^0-9.\-]'), ''));
  }
  if (value is Map) {
    for (final key in const [
      'total',
      'amount',
      'adult',
      'value',
      'precio',
      'price',
    ]) {
      final parsed = decimalOf(value[key]);
      if (parsed != null) return parsed;
    }
  }
  return null;
}

List<Map<String, dynamic>> recordsOf(dynamic body) {
  if (body is Map) {
    body = body['data'] ?? body['items'] ?? body['results'] ?? body['content'];
  }
  return body is List
      ? body
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList()
      : [];
}

class ApiError implements Exception {
  ApiError(this.status, this.message);
  final int? status;
  final String message;
  @override
  String toString() => message;
}

bool isValidEcuadorianCedula(String value) {
  if (!RegExp(r'^\d{10}$').hasMatch(value)) return false;
  final digits = value.codeUnits.map((code) => code - 48).toList();
  final province = int.parse(value.substring(0, 2));
  if (province < 1 || province > 24 || digits[2] >= 6) {
    return false;
  }
  var sum = 0;
  for (var index = 0; index < 9; index++) {
    var current = digits[index] * (index.isEven ? 2 : 1);
    if (current > 9) {
      current -= 9;
    }
    sum += current;
  }
  final check = (10 - (sum % 10)) % 10;
  return check == digits[9];
}

bool isValidPhone(String value) => RegExp(r'^\+?\d{7,15}$').hasMatch(value);
bool isValidPassword(String value) =>
    value.length >= 8 &&
    utf8.encode(value).length <= 72 &&
    RegExp(r'(?=.*[a-z])(?=.*[A-Z])(?=.*\d)').hasMatch(value);

bool isValidPaymentHolder(String value) =>
    value.trim().length >= 2 &&
    value.trim().length <= 80 &&
    RegExp(r"^(?!\d+$)[\p{L} .'-]+$", unicode: true).hasMatch(value.trim());

bool isValidPaymentExpiry(int? month, int? year, DateTime now) =>
    month != null &&
    year != null &&
    month >= 1 &&
    month <= 12 &&
    year >= now.year &&
    year <= now.year + 20 &&
    (year != now.year || month >= now.month);

class CardNumberFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final rawDigits = newValue.text.replaceAll(RegExp(r'\D'), '');
    final digits = rawDigits.length > 16
        ? rawDigits.substring(0, 16)
        : rawDigits;
    final groups = <String>[];
    for (var index = 0; index < digits.length; index += 4) {
      groups.add(digits.substring(index, (index + 4).clamp(0, digits.length)));
    }
    final text = groups.join(' ');
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: text.length),
    );
  }
}

class PickupDepot {
  PickupDepot(Map<String, dynamic> json)
    : id = int.tryParse('${json['id'] ?? ''}'),
      name = valueOf(json, ['name', 'nombre']) ?? '',
      location = valueOf(json, ['location', 'ubicacion']) ?? '';
  final int? id;
  final String name, location;
  String get label => location.isNotEmpty ? location : name;
}

class Vehicle {
  Vehicle(Map<String, dynamic> json, {int? availableUnitsOverride})
    : id =
          valueOf(json, [
            'id',
            '_id',
            'vehicle_id',
            'auto_id',
            'vehiculo_id',
          ]) ??
          '',
      name = _vehicleName(json),
      brand = valueOf(json, ['brand', 'marca']) ?? '',
      model = valueOf(json, ['model', 'modelo']) ?? '',
      category = valueOf(json, ['category', 'categoria']) ?? '',
      description = valueOf(json, ['description', 'descripcion']) ?? '',
      location = valueOf(json, ['location', 'ubicacion']) ?? '',
      year = int.tryParse('${json['year'] ?? json['anio'] ?? ''}'),
      color = valueOf(json, ['color']) ?? '',
      transmission = valueOf(json, ['transmission', 'transmision']) ?? '',
      fuelType = valueOf(json, ['fuelType', 'fuel_type', 'combustible']) ?? '',
      seats = int.tryParse('${json['seats'] ?? json['asientos'] ?? ''}'),
      doors = int.tryParse('${json['doors'] ?? json['puertas'] ?? ''}'),
      bagCapacity = int.tryParse(
        '${json['bagCapacity'] ?? json['bags'] ?? json['maletas'] ?? ''}',
      ),
      mileage = int.tryParse('${json['mileage'] ?? json['kilometraje'] ?? ''}'),
      pickupDepots =
          ((json['pickupDepots'] ?? json['pickup_depots']) is List
                  ? (json['pickupDepots'] ?? json['pickup_depots']) as List
                  : const [])
              .whereType<Map>()
              .map((item) => PickupDepot(Map<String, dynamic>.from(item)))
              .where((depot) => depot.id != null)
              .toList(),
      status = valueOf(json, ['status', 'estado']) ?? '',
      price = decimalOf(
        json['pricePerDay'] ??
            json['precio_diario'] ??
            json['precio_por_dia'] ??
            json['tarifa'] ??
            json['price'],
      ),
      availableUnits =
          availableUnitsOverride ??
          decimalOf(
            json['stockAvailable'] ??
                json['available_units'] ??
                json['disponibles'] ??
                json['quantityAvailable'],
          )?.round(),
      cooldownUntil = DateTime.tryParse(
        valueOf(json, [
              'disponible_desde',
              'availableFrom',
              'cooldownUntil',
              'cooldown_until',
            ]) ??
            '',
      );
  final String id,
      name,
      status,
      brand,
      model,
      category,
      description,
      location,
      color,
      transmission,
      fuelType;
  final int? year, seats, doors, bagCapacity, mileage;
  final List<PickupDepot> pickupDepots;
  final double? price;
  final int? availableUnits;
  final DateTime? cooldownUntil;
  bool get hasApiAvailability => availableUnits == null || availableUnits! > 0;
  bool get isInCooldown => cooldownUntil?.isAfter(DateTime.now()) ?? false;

  static String _vehicleName(Map<String, dynamic> json) {
    final brand = valueOf(json, ['brand', 'marca']) ?? '';
    final model = valueOf(json, ['model', 'modelo']) ?? '';
    if (brand.isNotEmpty &&
        model.isNotEmpty &&
        brand.toLowerCase() != model.toLowerCase()) {
      return '$brand $model';
    }
    return model.isNotEmpty
        ? model
        : (brand.isNotEmpty
              ? brand
              : (valueOf(json, ['name', 'nombre']) ?? 'Vehículo'));
  }
}

class Reservation {
  Reservation(Map<String, dynamic> json)
    : id = valueOf(json, ['id', 'reservation_id', 'order_id']) ?? '',
      code =
          valueOf(json, ['locator', 'pnr', 'code', 'reservation_code']) ?? '',
      status = valueOf(json, ['status', 'estado']) ?? '',
      start = DateTime.tryParse(
        valueOf(json, ['startsAt', 'startDate', 'starts_at', 'pickup_at']) ??
            '',
      ),
      end = DateTime.tryParse(
        valueOf(json, ['endsAt', 'endDate', 'ends_at', 'dropoff_at']) ?? '',
      ),
      vehicleName =
          valueOf(json, [
            'vehicleName',
            'vehicle_name',
            'auto_nombre',
            'vehicle',
          ]) ??
          valueOf(
            json['vehicle'] is Map
                ? Map<String, dynamic>.from(json['vehicle'] as Map)
                : const {},
            ['name', 'nombre', 'model', 'modelo'],
          ) ??
          'Vehículo',
      total = decimalOf(
        json['total'] ??
            json['totalAmount'] ??
            json['amount'] ??
            json['precio_total'],
      ),
      vehicleId =
          valueOf(json, ['vehicleId', 'vehicle_id']) ??
          valueOf(
            json['vehicle'] is Map
                ? Map<String, dynamic>.from(json['vehicle'] as Map)
                : const {},
            ['id', 'vehicleId'],
          ) ??
          '',
      pickupLocation =
          valueOf(json, ['pickupLocation', 'pickup_location']) ??
          valueOf(
            json['pickupDepot'] is Map
                ? Map<String, dynamic>.from(json['pickupDepot'] as Map)
                : const {},
            ['location', 'name'],
          ) ??
          '',
      paymentStatus =
          valueOf(json, ['paymentStatus', 'payment_status']) ??
          valueOf(
            json['payment'] is Map
                ? Map<String, dynamic>.from(json['payment'] as Map)
                : const {},
            ['status'],
          ) ??
          '',
      paymentReference =
          valueOf(json, ['paymentReference', 'payment_reference']) ??
          valueOf(
            json['payment'] is Map
                ? Map<String, dynamic>.from(json['payment'] as Map)
                : const {},
            ['paymentReference', 'reference'],
          ) ??
          '',
      digitalCheckinAt = DateTime.tryParse(
        valueOf(json, ['digitalCheckinAt', 'digital_checkin_at']) ?? '',
      ),
      deliveredAt = DateTime.tryParse(
        valueOf(json, ['deliveredAt', 'delivered_at']) ?? '',
      ),
      returnedAt = DateTime.tryParse(
        valueOf(json, ['returnedAt', 'returned_at']) ?? '',
      ),
      voucherQrData =
          valueOf(json, ['voucher_qr_data', 'voucherQrData']) ??
          valueOf(
            json['bookingVoucher'] is Map
                ? Map<String, dynamic>.from(json['bookingVoucher'] as Map)
                : const {},
            ['qr_data', 'qrData'],
          );
  final String id,
      code,
      status,
      vehicleName,
      vehicleId,
      pickupLocation,
      paymentStatus,
      paymentReference;
  final DateTime? start, end;
  final DateTime? digitalCheckinAt, deliveredAt, returnedAt;
  final double? total;
  final String? voucherQrData;

  bool get isPending => status.toUpperCase() == 'PENDING';
  bool get isConfirmed => status.toUpperCase() == 'CONFIRMED';
  bool get canDigitalCheckin =>
      isConfirmed && digitalCheckinAt == null && deliveredAt == null;
}

class PaymentConfirmation {
  PaymentConfirmation(Map<String, dynamic> json)
    : status = valueOf(json, ['status']) ?? '',
      reference =
          valueOf(json, ['paymentReference', 'payment_reference']) ?? '',
      amount = decimalOf(json['amount']),
      currency = valueOf(json, ['currency']) ?? '';
  final String status, reference, currency;
  final double? amount;
}

class DigitalCheckinResult {
  DigitalCheckinResult(Map<String, dynamic> json)
    : voucherQrData = valueOf(json, ['voucher_qr_data', 'voucherQrData']) ?? '',
      message =
          valueOf(json, ['mensaje', 'message']) ??
          'Check-in digital completado.',
      status = valueOf(json, ['checkin_status', 'status']) ?? '';
  final String voucherQrData, message, status;
}

class ReservationIntent {
  String? _key;
  String get idempotencyKey => _key ??= requestIds.v4();
  void reset() => _key = null;
}

class RegistrationResult {
  const RegistrationResult(this.email, this.signedIn);
  final String email;
  final bool signedIn;
}

class RequestEpoch {
  int _value = 0;
  int next() => ++_value;
  bool isCurrent(int value) => value == _value;
}

bool canCancelReservation(Reservation reservation, DateTime now) =>
    reservation.start != null &&
    reservation.start!.difference(now).inHours >= 24 &&
    !const {
      'CANCELLED',
      'CANCELADA',
      'ASISTIDA',
      'CONFIRMED_ATTENDED',
    }.contains(reservation.status.toUpperCase());

class AzureApi {
  AzureApi({http.Client Function()? clientFactory})
    : _clientFactory = clientFactory ?? http.Client.new;
  final http.Client Function() _clientFactory;
  String? token;
  Map<String, String> headers({String? key}) => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Correlation-Id': requestIds.v4(),
    if (token != null) 'Authorization': 'Bearer $token',
    if (key != null) 'Idempotency-Key': key,
  };
  Future<dynamic> call(
    String method,
    String path, {
    Object? body,
    String? idempotencyKey,
    Duration timeout = const Duration(seconds: 20),
  }) async {
    final client = _clientFactory();
    try {
      final request = http.Request(method, Uri.parse('$azureApi$path'));
      request.headers.addAll(headers(key: idempotencyKey));
      if (body != null) {
        request.body = jsonEncode(body);
      }
      final response = await client.send(request).timeout(timeout);
      final raw = await response.stream.bytesToString();
      final decoded = raw.isEmpty ? null : jsonDecode(raw);
      if (response.statusCode < 200 || response.statusCode > 299) {
        throw ApiError(
          response.statusCode,
          decoded is Map
              ? '${decoded['detail'] ?? decoded['message'] ?? decoded['title'] ?? 'HTTP ${response.statusCode}'}'
              : 'HTTP ${response.statusCode}',
        );
      }
      return decoded;
    } on TimeoutException {
      throw ApiError(
        null,
        'Tiempo agotado. Reintenta con la misma intención de reserva.',
      );
    } finally {
      client.close();
    }
  }

  Future<List<Vehicle>> catalogue() async =>
      recordsOf(await call('GET', '/api/v2/vehicles'))
          .map(Vehicle.new)
          .where((v) => v.id.isNotEmpty)
          .toList();
  Future<String?> login(String email, String password) async {
    final body = await call(
      'POST',
      '/api/v2/auth/login',
      body: {'email': email, 'password': password},
    );
    if (body is! Map || body['accessToken'] is! String) {
      throw ApiError(null, 'Autenticación inválida');
    }
    token = body['accessToken'] as String;
    final user = body['user'];
    return user is Map
        ? valueOf(Map<String, dynamic>.from(user), ['role', 'rol'])
        : null;
  }

  Future<String?> sessionRole() async {
    final body = await call('GET', '/api/v2/auth/me');
    return body is Map
        ? valueOf(Map<String, dynamic>.from(body), ['role', 'rol'])
        : null;
  }

  Future<void> register({
    required String firstName,
    required String lastName,
    required String cedula,
    required String phone,
    required String email,
    required String password,
  }) async {
    await call(
      'POST',
      '/api/v2/auth/register',
      timeout: const Duration(seconds: 45),
      body: {
        'firstName': firstName,
        'lastName': lastName,
        'cedula': cedula,
        'phone': phone,
        'email': email,
        'password': password,
      },
    );
  }

  Future<List<Reservation>> myReservations() async =>
      recordsOf(await call('GET', '/api/v2/reservations/my'))
          .map(Reservation.new)
          .toList();
  Future<Reservation> reservation(String id) async => Reservation(
    Map<String, dynamic>.from(
      await call('GET', '/api/v2/reservations/${Uri.encodeComponent(id)}')
          as Map,
    ),
  );
  Future<Vehicle> vehicleAvailability(
    String vehicleId,
    DateTime pickup,
    DateTime dropoff,
  ) async {
    final query = Uri(
      queryParameters: {
        'startDate': DateFormat('yyyy-MM-dd').format(pickup),
        'endDate': DateFormat('yyyy-MM-dd').format(dropoff),
      },
    ).query;
    final body = await call(
      'GET',
      '/api/v2/vehicles/${Uri.encodeComponent(vehicleId)}?$query',
    );
    final detail = Vehicle(Map<String, dynamic>.from(body as Map));
    // V2 reports stock aggregated by model. V3 is the deployed contract that
    // applies holds, reservations, maintenance and cooldown per physical unit.
    final search = recordsOf(
      await call(
        'POST',
        '/api/v3/autos/search',
        body: {
          'pickup_date': DateFormat('yyyy-MM-dd').format(pickup),
          'dropoff_date': DateFormat('yyyy-MM-dd').format(dropoff),
        },
      ),
    );
    final eligible = search.any(
      (candidate) =>
          valueOf(candidate, ['id', 'vehicle_id', 'auto_id']) == vehicleId,
    );
    return Vehicle(
      Map<String, dynamic>.from(body),
      availableUnitsOverride: eligible ? detail.availableUnits : 0,
    );
  }

  Future<Reservation> reserve(
    Vehicle vehicle,
    DateTime pickup,
    DateTime dropoff,
    String idempotencyKey,
    PickupDepot? pickupDepot,
  ) async => Reservation(
    Map<String, dynamic>.from(
      await call(
        'POST',
        '/api/v2/reservations',
        idempotencyKey: idempotencyKey,
        timeout: const Duration(seconds: 45),
        body: {
          'vehicleId': vehicle.id,
          'startDate': DateFormat('yyyy-MM-dd').format(pickup),
          'endDate': DateFormat('yyyy-MM-dd').format(dropoff),
          'startTime': DateFormat('HH:mm').format(pickup),
          'endTime': DateFormat('HH:mm').format(dropoff),
          if (pickupDepot?.id != null) 'pickupDepotId': pickupDepot!.id,
          if (pickupDepot != null && pickupDepot.location.isNotEmpty)
            'pickupLocation': pickupDepot.location,
        },
      ) as Map,
    ),
  );
  Future<void> cancel(String id) => call(
    'POST',
    '/api/v2/reservations/$id/cancel',
    idempotencyKey: requestIds.v4(),
    timeout: const Duration(seconds: 45),
  );
  Future<PaymentConfirmation> simulatePayment({
    required String reservationId,
    required String cardholderName,
    required String cardNumber,
    required int expiryMonth,
    required int expiryYear,
    required String cvv,
  }) async => PaymentConfirmation(
    Map<String, dynamic>.from(
      await call(
        'POST',
        '/api/v2/payments/simulate',
        timeout: const Duration(seconds: 45),
        body: {
          'reservationId': reservationId,
          'cardholderName': cardholderName,
          'cardNumber': cardNumber.replaceAll(' ', ''),
          'expiryMonth': expiryMonth,
          'expiryYear': expiryYear,
          'cvv': cvv,
        },
      ) as Map,
    ),
  );
  Future<DigitalCheckinResult> digitalCheckin({
    required String reservationId,
    required String document,
    String? license,
    String? licenseExpiry,
  }) async => DigitalCheckinResult(
    Map<String, dynamic>.from(
      await call(
        'POST',
        '/api/v3/autos/reservas/${Uri.encodeComponent(reservationId)}/checkin',
        timeout: const Duration(seconds: 45),
        body: {
          'documento_identidad': document,
          if (license != null && license.trim().isNotEmpty)
            'numero_licencia': license.trim(),
          if (licenseExpiry != null && licenseExpiry.trim().isNotEmpty)
            'fecha_vencimiento_licencia': licenseExpiry.trim(),
        },
      ) as Map,
    ),
  );
}

class AppState extends ChangeNotifier {
  final api = AzureApi();
  List<Vehicle> vehicles = [];
  List<Reservation> reservations = [];
  bool loading = true;
  String? error;
  Timer? polling;
  int _catalogueEpoch = 0;
  int _reservationsEpoch = 0;
  Future<void> initialize() async {
    api.token = (await SharedPreferences.getInstance()).getString('token');
    if (api.token != null) {
      try {
        final role = await api.sessionRole();
        if (role?.toUpperCase() == 'ADMIN') {
          throw ApiError(
            403,
            'La aplicación oficial está disponible solo para clientes.',
          );
        }
      } on ApiError catch (error) {
        if (error.status == 401 || error.status == 403) {
          await logout();
        }
      }
    }
    await refreshCatalogue();
    polling = Timer.periodic(
      const Duration(seconds: 12),
      (_) => refreshCatalogue(silent: true),
    );
  }

  Future<void> refreshCatalogue({bool silent = false}) async {
    final epoch = ++_catalogueEpoch;
    if (!silent) {
      loading = true;
      error = null;
      notifyListeners();
    }
    try {
      final result = await api.catalogue();
      if (epoch != _catalogueEpoch) return;
      vehicles = result;
    } catch (e) {
      if (epoch != _catalogueEpoch) return;
      if (!silent) error = '$e';
    }
    if (epoch == _catalogueEpoch) {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> authenticate(String email, String password) async {
    final role = await api.login(email, password);
    if (role?.toUpperCase() == 'ADMIN') {
      api.token = null;
      throw ApiError(
        403,
        'La aplicación oficial está disponible solo para clientes.',
      );
    }
    await (await SharedPreferences.getInstance()).setString(
      'token',
      api.token!,
    );
    await refreshReservations();
  }

  Future<RegistrationResult> registerAndAuthenticate({
    required String firstName,
    required String lastName,
    required String cedula,
    required String phone,
    required String email,
    required String password,
  }) async {
    await api.register(
      firstName: firstName,
      lastName: lastName,
      cedula: cedula,
      phone: phone,
      email: email,
      password: password,
    );
    try {
      await authenticate(email, password);
      return RegistrationResult(email, true);
    } on ApiError {
      return RegistrationResult(email, false);
    }
  }

  Future<void> logout() async {
    api.token = null;
    reservations = [];
    await (await SharedPreferences.getInstance()).remove('token');
    notifyListeners();
  }

  Future<void> refreshReservations() async {
    if (api.token == null) return;
    final epoch = ++_reservationsEpoch;
    try {
      final result = await api.myReservations();
      if (epoch != _reservationsEpoch) return;
      reservations = result;
      notifyListeners();
    } on ApiError catch (error) {
      if (error.status == 401 || error.status == 403) {
        await logout();
      }
      rethrow;
    }
  }

  @override
  void dispose() {
    polling?.cancel();
    super.dispose();
  }
}

void main() => runApp(
  ChangeNotifierProvider(
    create: (_) => AppState()..initialize(),
    child: const ManejaDeUnaApp(),
  ),
);

class ManejaDeUnaApp extends StatelessWidget {
  const ManejaDeUnaApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'MANEJA DE UNA',
    theme: mduTheme(),
    home: const CatalogueScreen(),
  );
}

class CatalogueScreen extends StatelessWidget {
  const CatalogueScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Scaffold(
      appBar: AppBar(
        title: const BrandLogo(compact: true),
        actions: [
          IconButton(
            tooltip: 'Mis reservas',
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const MyReservationsScreen()),
            ),
            icon: const Icon(Icons.receipt_long_outlined),
          ),
        ],
      ),
      body: state.loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: state.refreshCatalogue,
              child: state.vehicles.isEmpty
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: [
                        const SizedBox(height: 160),
                        Icon(
                          state.error == null
                              ? Icons.directions_car_outlined
                              : Icons.cloud_off,
                          size: 52,
                        ),
                        Padding(
                          padding: const EdgeInsets.all(20),
                          child: Text(
                            state.error ?? 'No hay vehículos disponibles.',
                            textAlign: TextAlign.center,
                          ),
                        ),
                        Center(
                          child: FilledButton(
                            onPressed: state.refreshCatalogue,
                            child: const Text('Reintentar'),
                          ),
                        ),
                      ],
                    )
                  : ListView(
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
                      children: [
                        const Text(
                          'Encuentra tu ruta.',
                          style: TextStyle(
                            fontSize: 30,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -1.3,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Autos disponibles para tu próximo viaje.',
                          style: TextStyle(color: MduColors.muted),
                        ),
                        const SizedBox(height: 20),
                        ...state.vehicles.map((vehicle) {
                          return Card(
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: () => Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => VehicleDetailScreen(vehicle),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Stack(
                                    children: [
                                      VehicleImage(
                                        name: vehicle.name,
                                        height: 175,
                                      ),
                                      Positioned(
                                        top: 12,
                                        left: 12,
                                        child: Chip(
                                          label: Text(
                                            vehicle.status.isEmpty
                                                ? 'Disponible'
                                                : vehicle.status,
                                          ),
                                          backgroundColor: MduColors.accent,
                                          side: BorderSide.none,
                                          labelStyle: const TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w800,
                                            color: MduColors.text,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.all(16),
                                    child: Row(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.end,
                                      children: [
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                vehicle.name,
                                                style: const TextStyle(
                                                  fontSize: 18,
                                                  fontWeight: FontWeight.w800,
                                                  letterSpacing: -.4,
                                                ),
                                              ),
                                              const SizedBox(height: 5),
                                              Text(
                                                vehicle.availableUnits == null
                                                    ? 'Consulta disponibilidad por fechas'
                                                    : '${vehicle.availableUnits} unidad(es) disponible(s)',
                                                style: const TextStyle(
                                                  fontSize: 12,
                                                  color: MduColors.muted,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Text(
                                          vehicle.price == null
                                              ? 'Precio\nno disponible'
                                              : 'US\$ ${vehicle.price!.toStringAsFixed(2)}\n/ día',
                                          textAlign: TextAlign.right,
                                          style: const TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w800,
                                            color: MduColors.primary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                      ],
                    ),
            ),
    );
  }
}

class VehicleDetailScreen extends StatefulWidget {
  const VehicleDetailScreen(this.vehicle, {super.key});
  final Vehicle vehicle;
  @override
  State<VehicleDetailScreen> createState() => _VehicleDetailScreenState();
}

class _VehicleDetailScreenState extends State<VehicleDetailScreen> {
  DateTime pickup = DateTime.now().add(const Duration(days: 1)),
      dropoff = DateTime.now().add(const Duration(days: 2));
  bool processing = false, checkingAvailability = false;
  Vehicle? availability;
  String? availabilityError;
  final _reservationIntent = ReservationIntent();
  int _availabilityEpoch = 0;
  PickupDepot? selectedDepot;

  @override
  void initState() {
    super.initState();
    if (widget.vehicle.pickupDepots.isNotEmpty) {
      selectedDepot = widget.vehicle.pickupDepots.first;
    }
    _refreshAvailability();
  }

  Future<void> _changeDate({required bool pickupDate}) async {
    final value = pickupDate ? pickup : dropoff;
    final date = await showDatePicker(
      context: context,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
      initialDate: value,
    );
    if (date == null || !mounted) return;
    setState(() {
      final updated = DateTime(
        date.year,
        date.month,
        date.day,
        value.hour,
        value.minute,
      );
      if (pickupDate) {
        pickup = updated;
      } else {
        dropoff = updated;
      }
      _reservationIntent.reset();
    });
    await _refreshAvailability();
  }

  Future<void> _changeTime({required bool pickupTime}) async {
    final value = pickupTime ? pickup : dropoff;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(value),
    );
    if (time == null || !mounted) return;
    setState(() {
      final updated = DateTime(
        value.year,
        value.month,
        value.day,
        time.hour,
        time.minute,
      );
      if (pickupTime) {
        pickup = updated;
      } else {
        dropoff = updated;
      }
      _reservationIntent.reset();
    });
    await _refreshAvailability();
  }

  Future<void> _refreshAvailability() async {
    final epoch = ++_availabilityEpoch;
    setState(() => checkingAvailability = true);
    try {
      final value = await context.read<AppState>().api.vehicleAvailability(
        widget.vehicle.id,
        pickup,
        dropoff,
      );
      if (mounted && epoch == _availabilityEpoch) {
        setState(() {
          availability = value;
          availabilityError = null;
        });
      }
    } catch (e) {
      if (mounted && epoch == _availabilityEpoch) {
        setState(() => availabilityError = '$e');
      }
    }
    if (mounted && epoch == _availabilityEpoch) {
      setState(() => checkingAvailability = false);
    }
  }

  Future<void> _changeDepot(PickupDepot? depot) async {
    if (depot == null) return;
    setState(() {
      selectedDepot = depot;
      _reservationIntent.reset();
    });
    await _refreshAvailability();
  }

  Widget _scheduleField(
    String label,
    String value,
    IconData icon,
    VoidCallback onTap,
  ) => Expanded(
    child: OutlinedButton.icon(
      onPressed: onTap,
      icon: Icon(icon, size: 18),
      label: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 11, color: MduColors.muted),
          ),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
        ],
      ),
      style: OutlinedButton.styleFrom(
        alignment: Alignment.centerLeft,
        minimumSize: const Size(0, 58),
        side: const BorderSide(color: MduColors.border),
      ),
    ),
  );

  Widget _spec(IconData icon, String label, String value) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: MduColors.surfaceSecondary,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      children: [
        Icon(icon, size: 19, color: MduColors.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(fontSize: 11, color: MduColors.muted),
              ),
              Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
            ],
          ),
        ),
      ],
    ),
  );

  Widget _priceLine(String label, String value, {bool strong = false}) =>
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: TextStyle(
                fontWeight: strong ? FontWeight.w800 : FontWeight.w500,
              ),
            ),
            Text(
              value,
              style: TextStyle(
                fontWeight: strong ? FontWeight.w800 : FontWeight.w600,
                color: strong ? MduColors.primary : null,
              ),
            ),
          ],
        ),
      );

  @override
  Widget build(BuildContext context) {
    final days = (dropoff.difference(pickup).inMinutes / 1440).ceil().clamp(
      1,
      999,
    );
    final current = availability ?? widget.vehicle;
    final blocked =
        checkingAvailability ||
        !current.hasApiAvailability ||
        current.isInCooldown;
    final cooldown = current.cooldownUntil;
    return Scaffold(
      appBar: AppBar(title: const BrandLogo(compact: true)),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            VehicleImage(
              name: widget.vehicle.name,
              height: 220,
              fit: BoxFit.contain,
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.vehicle.name,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -1,
                    ),
                  ),
                  const SizedBox(height: 7),
                  if (widget.vehicle.category.isNotEmpty ||
                      widget.vehicle.year != null)
                    Text(
                      [
                        widget.vehicle.category,
                        if (widget.vehicle.year != null)
                          '${widget.vehicle.year}',
                      ].where((item) => item.isNotEmpty).join(' · '),
                      style: const TextStyle(
                        color: MduColors.muted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  if (widget.vehicle.location.isNotEmpty) ...[
                    const SizedBox(height: 5),
                    Text(
                      '📍 ${widget.vehicle.location}',
                      style: const TextStyle(color: MduColors.muted),
                    ),
                  ],
                  Text(
                    widget.vehicle.price == null
                        ? 'Precio no disponible'
                        : 'US\$ ${widget.vehicle.price!.toStringAsFixed(2)} / día',
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                      color: MduColors.primary,
                    ),
                  ),
                  const SizedBox(height: 24),
                  const Text(
                    'Todo lo que necesitas saber',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: [
                      if (widget.vehicle.transmission.isNotEmpty)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.settings_outlined,
                            'Transmisión',
                            widget.vehicle.transmission,
                          ),
                        ),
                      if (widget.vehicle.fuelType.isNotEmpty)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.local_gas_station_outlined,
                            'Combustible',
                            widget.vehicle.fuelType,
                          ),
                        ),
                      if (widget.vehicle.seats != null)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.people_outline,
                            'Asientos',
                            '${widget.vehicle.seats}',
                          ),
                        ),
                      if (widget.vehicle.doors != null)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.door_front_door_outlined,
                            'Puertas',
                            '${widget.vehicle.doors}',
                          ),
                        ),
                      if (widget.vehicle.bagCapacity != null)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.luggage_outlined,
                            'Maletero',
                            '${widget.vehicle.bagCapacity} maletas',
                          ),
                        ),
                      if (widget.vehicle.color.isNotEmpty)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.palette_outlined,
                            'Color',
                            widget.vehicle.color,
                          ),
                        ),
                      if (widget.vehicle.mileage != null)
                        SizedBox(
                          width: 165,
                          child: _spec(
                            Icons.speed_outlined,
                            'Kilometraje',
                            '${widget.vehicle.mileage} km',
                          ),
                        ),
                    ],
                  ),
                  if (widget.vehicle.description.isNotEmpty) ...[
                    const SizedBox(height: 24),
                    const Text(
                      'Sobre este auto',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      widget.vehicle.description,
                      style: const TextStyle(
                        color: MduColors.muted,
                        height: 1.45,
                      ),
                    ),
                  ],
                  const SizedBox(height: 24),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'TU PRÓXIMO VIAJE',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: MduColors.primary,
                              letterSpacing: 1,
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (widget.vehicle.pickupDepots.isNotEmpty)
                            DropdownButtonFormField<int>(
                              value: selectedDepot?.id,
                              decoration: const InputDecoration(
                                labelText: 'Lugar de recogida',
                              ),
                              items: widget.vehicle.pickupDepots
                                  .map(
                                    (depot) => DropdownMenuItem(
                                      value: depot.id,
                                      child: Text(depot.label),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (id) => _changeDepot(
                                widget.vehicle.pickupDepots
                                    .where((depot) => depot.id == id)
                                    .firstOrNull,
                              ),
                            )
                          else if (widget.vehicle.location.isNotEmpty)
                            ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: const Icon(Icons.location_on_outlined),
                              title: const Text('Lugar de recogida'),
                              subtitle: Text(widget.vehicle.location),
                            ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              _scheduleField(
                                'Fecha de retiro',
                                DateFormat('dd/MM/yyyy').format(pickup),
                                Icons.calendar_today_outlined,
                                () => _changeDate(pickupDate: true),
                              ),
                              const SizedBox(width: 10),
                              _scheduleField(
                                'Hora de retiro',
                                DateFormat('HH:mm').format(pickup),
                                Icons.schedule_outlined,
                                () => _changeTime(pickupTime: true),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              _scheduleField(
                                'Fecha de devolución',
                                DateFormat('dd/MM/yyyy').format(dropoff),
                                Icons.event_available_outlined,
                                () => _changeDate(pickupDate: false),
                              ),
                              const SizedBox(width: 10),
                              _scheduleField(
                                'Hora de devolución',
                                DateFormat('HH:mm').format(dropoff),
                                Icons.schedule_outlined,
                                () => _changeTime(pickupTime: false),
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          if (current.availableUnits != null)
                            Text(
                              current.availableUnits! > 0
                                  ? '${current.availableUnits} unidad(es) disponible(s) para este periodo'
                                  : 'Sin unidades disponibles para este periodo',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: current.availableUnits! > 0
                                    ? MduColors.success
                                    : MduColors.danger,
                              ),
                            ),
                          const Divider(height: 28),
                          _priceLine(
                            'Precio por día',
                            widget.vehicle.price == null
                                ? '—'
                                : 'US\$ ${widget.vehicle.price!.toStringAsFixed(2)}',
                          ),
                          _priceLine('Días facturables', '$days'),
                          _priceLine(
                            'Subtotal',
                            widget.vehicle.price == null
                                ? '—'
                                : 'US\$ ${(days * widget.vehicle.price!).toStringAsFixed(2)}',
                          ),
                          const SizedBox(height: 6),
                          _priceLine(
                            'Total estimado',
                            widget.vehicle.price == null
                                ? 'Confirmado por la API'
                                : 'US\$ ${(days * widget.vehicle.price!).toStringAsFixed(2)}',
                            strong: true,
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            'El total definitivo y cualquier recargo se confirman al registrar la reserva.',
                            style: TextStyle(
                              fontSize: 12,
                              color: MduColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  if (checkingAvailability) const LinearProgressIndicator(),
                  if (availabilityError != null)
                    Text(
                      'No se pudo verificar disponibilidad: $availabilityError',
                      style: const TextStyle(color: MduColors.danger),
                    ),
                  if (cooldown != null && current.isInCooldown)
                    Text(
                      'En inspección técnica — disponible a las ${DateFormat('dd/MM HH:mm').format(cooldown)}',
                      style: const TextStyle(color: MduColors.warning),
                    ),
                  if (current.availableUnits != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        current.availableUnits! > 0
                            ? '${current.availableUnits} unidad(es) disponible(s)'
                            : 'Sin unidades disponibles para ese periodo',
                      ),
                    ),
                  FilledButton(
                    onPressed: processing || blocked
                        ? null
                        : () async {
                            if (!dropoff.isAfter(pickup)) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text(
                                    'La devolución debe ser posterior al retiro.',
                                  ),
                                ),
                              );
                              return;
                            }
                            final state = context.read<AppState>();
                            if (state.api.token == null) {
                              await Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => const LoginScreen(),
                                ),
                              );
                              if (state.api.token == null) return;
                            }
                            setState(() => processing = true);
                            try {
                              final r = await state.api.reserve(
                                widget.vehicle,
                                pickup,
                                dropoff,
                                _reservationIntent.idempotencyKey,
                                selectedDepot,
                              );
                              _reservationIntent.reset();
                              if (mounted) {
                                Navigator.pushReplacement(
                                  context,
                                  MaterialPageRoute(
                                    builder: (_) => ReservationDetailScreen(
                                      reservationId: r.id,
                                      initial: r,
                                    ),
                                  ),
                                );
                              }
                            } catch (e) {
                              if (mounted) {
                                ScaffoldMessenger.of(
                                  context,
                                ).showSnackBar(SnackBar(content: Text('$e')));
                              }
                            } finally {
                              if (mounted) setState(() => processing = false);
                            }
                          },
                    child: Text(
                      processing
                          ? 'Confirmando…'
                          : blocked
                          ? 'No disponible'
                          : 'Confirmar reserva',
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool loading = false;
  bool passwordVisible = false;

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Center(child: BrandLogo()),
                    const SizedBox(height: 30),
                    const Text(
                      'Bienvenido de vuelta',
                      style: TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Ingresa para consultar y gestionar tus reservas.',
                      style: TextStyle(color: MduColors.muted),
                    ),
                    const SizedBox(height: 22),
                    TextField(
                      controller: email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(
                        labelText: 'Correo electrónico',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: password,
                      obscureText: !passwordVisible,
                      decoration: InputDecoration(
                        labelText: 'Contraseña',
                        suffixIcon: IconButton(
                          tooltip: passwordVisible
                              ? 'Ocultar contraseña'
                              : 'Mostrar contraseña',
                          onPressed: () => setState(
                            () => passwordVisible = !passwordVisible,
                          ),
                          icon: Icon(
                            passwordVisible
                                ? Icons.visibility_off_outlined
                                : Icons.visibility_outlined,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: loading
                          ? null
                          : () async {
                              setState(() => loading = true);
                              try {
                                await context.read<AppState>().authenticate(
                                  email.text.trim(),
                                  password.text,
                                );
                                if (mounted) {
                                  Navigator.pop(context);
                                }
                              } catch (error) {
                                if (mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text('$error')),
                                  );
                                }
                              } finally {
                                if (mounted) setState(() => loading = false);
                              }
                            },
                      child: Text(loading ? 'Ingresando…' : 'Ingresar'),
                    ),
                    const SizedBox(height: 14),
                    Center(
                      child: Column(
                        children: [
                          const Text(
                            '¿Todavía no tienes una cuenta?',
                            style: TextStyle(color: MduColors.muted),
                          ),
                          TextButton(
                            onPressed: loading
                                ? null
                                : () async {
                                    final result =
                                        await Navigator.push<
                                          RegistrationResult
                                        >(
                                          context,
                                          MaterialPageRoute(
                                            builder: (_) =>
                                                const RegisterScreen(),
                                          ),
                                        );
                                    if (result == null || !mounted) return;
                                    email.text = result.email;
                                    if (result.signedIn) Navigator.pop(context);
                                  },
                            child: const Text('Crear cuenta'),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final firstName = TextEditingController();
  final lastName = TextEditingController();
  final cedula = TextEditingController();
  final phone = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final confirmPassword = TextEditingController();
  bool submitting = false;
  bool passwordVisible = false;
  String? localError;

  @override
  void dispose() {
    firstName.dispose();
    lastName.dispose();
    cedula.dispose();
    phone.dispose();
    email.dispose();
    password.dispose();
    confirmPassword.dispose();
    super.dispose();
  }

  String? _validate() {
    final namePattern = RegExp(r"^[\p{L}][\p{L} .'-]*$", unicode: true);
    if (!namePattern.hasMatch(firstName.text.trim()) ||
        firstName.text.trim().length < 2 ||
        firstName.text.trim().length > 50) {
      return 'Ingresa nombres válidos (2 a 50 caracteres).';
    }
    if (!namePattern.hasMatch(lastName.text.trim()) ||
        lastName.text.trim().length < 2 ||
        lastName.text.trim().length > 50) {
      return 'Ingresa apellidos válidos (2 a 50 caracteres).';
    }
    if (!isValidEcuadorianCedula(cedula.text.trim())) {
      return 'La cédula ecuatoriana debe ser válida y tener 10 dígitos.';
    }
    if (!isValidPhone(phone.text.trim())) {
      return 'El teléfono debe tener entre 7 y 15 dígitos; puede iniciar con +.';
    }
    if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email.text.trim())) {
      return 'Ingresa un correo electrónico válido.';
    }
    if (!isValidPassword(password.text)) {
      return 'La contraseña debe tener 8 a 72 bytes e incluir mayúscula, minúscula y número.';
    }
    if (password.text != confirmPassword.text) {
      return 'Las contraseñas no coinciden.';
    }
    return null;
  }

  Future<void> _submit() async {
    final error = _validate();
    if (error != null) {
      setState(() => localError = error);
      return;
    }
    setState(() {
      submitting = true;
      localError = null;
    });
    try {
      final result = await context.read<AppState>().registerAndAuthenticate(
        firstName: firstName.text.trim(),
        lastName: lastName.text.trim(),
        cedula: cedula.text.trim(),
        phone: phone.text.trim(),
        email: email.text.trim(),
        password: password.text,
      );
      if (!mounted) return;
      if (!result.signedIn) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Cuenta creada. Inicia sesión con tus nuevas credenciales.',
            ),
          ),
        );
      }
      Navigator.pop(context, result);
    } on ApiError catch (error) {
      if (!mounted) return;
      setState(() {
        localError = error.status == 409
            ? 'El correo o la cédula ya están registrados.'
            : error.message;
      });
    } catch (error) {
      if (mounted) setState(() => localError = '$error');
    } finally {
      if (mounted) setState(() => submitting = false);
    }
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    TextInputType? type,
    bool secret = false,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextField(
      controller: controller,
      keyboardType: type,
      obscureText: secret && !passwordVisible,
      decoration: InputDecoration(
        labelText: label,
        suffixIcon: secret
            ? IconButton(
                tooltip: passwordVisible
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña',
                onPressed: () =>
                    setState(() => passwordVisible = !passwordVisible),
                icon: Icon(
                  passwordVisible
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                ),
              )
            : null,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const BrandLogo(compact: true)),
    body: SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Crea tu cuenta',
                  style: TextStyle(fontSize: 25, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Tus datos se registran directamente en Maneja de Una.',
                  style: TextStyle(color: MduColors.muted),
                ),
                const SizedBox(height: 22),
                _field(firstName, 'Nombres', type: TextInputType.name),
                _field(lastName, 'Apellidos', type: TextInputType.name),
                _field(
                  cedula,
                  'Cédula ecuatoriana',
                  type: TextInputType.number,
                ),
                _field(phone, 'Teléfono', type: TextInputType.phone),
                _field(
                  email,
                  'Correo electrónico',
                  type: TextInputType.emailAddress,
                ),
                _field(password, 'Contraseña', secret: true),
                _field(confirmPassword, 'Confirmar contraseña', secret: true),
                if (localError != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(
                      localError!,
                      style: const TextStyle(color: MduColors.danger),
                    ),
                  ),
                FilledButton(
                  onPressed: submitting ? null : _submit,
                  child: Text(submitting ? 'Creando cuenta…' : 'Crear cuenta'),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

String reservationStatusLabel(String status) => switch (status.toUpperCase()) {
  'PENDING' => 'Pendiente de pago',
  'CONFIRMED' => 'Confirmada',
  'CANCELLED' => 'Cancelada',
  'DELIVERED' || 'ENTREGADO' => 'Entregada',
  'COMPLETED' || 'RETURNED' => 'Devuelta',
  _ => status.isEmpty ? 'Sin estado' : status,
};

class VoucherScreen extends StatelessWidget {
  const VoucherScreen(this.reservation, {super.key, this.qrData});
  final Reservation reservation;
  final String? qrData;

  @override
  Widget build(BuildContext context) {
    final code = reservation.code.isEmpty ? reservation.id : reservation.code;
    final officialQr = qrData ?? reservation.voucherQrData;
    return Scaffold(
      appBar: AppBar(title: const Text('Voucher de reserva')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              Icon(
                officialQr == null || officialQr.isEmpty
                    ? Icons.receipt_long_outlined
                    : Icons.verified_rounded,
                color: MduColors.success,
                size: 48,
              ),
              const SizedBox(height: 12),
              Text(
                officialQr == null || officialQr.isEmpty
                    ? 'Reserva registrada'
                    : 'Check-in digital completado',
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 20),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    children: [
                      if (officialQr != null && officialQr.isNotEmpty)
                        QrImageView(data: officialQr, size: 210)
                      else
                        const Text(
                          'El QR oficial estará disponible después del check-in digital.',
                          textAlign: TextAlign.center,
                        ),
                      const SizedBox(height: 14),
                      Text(
                        code,
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        reservation.vehicleName,
                        style: const TextStyle(color: MduColors.muted),
                      ),
                      if (reservation.start != null)
                        Text(
                          '${DateFormat('dd/MM HH:mm').format(reservation.start!)}${reservation.end == null ? '' : ' · ${DateFormat('dd/MM HH:mm').format(reservation.end!)}'},',
                        ),
                      if (reservation.total != null)
                        Text(
                          'US\$ ${reservation.total!.toStringAsFixed(2)}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            color: MduColors.primary,
                          ),
                        ),
                      Text(reservationStatusLabel(reservation.status)),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: () => Navigator.pushAndRemoveUntil(
                  context,
                  MaterialPageRoute(
                    builder: (_) => const MyReservationsScreen(),
                  ),
                  (_) => false,
                ),
                child: const Text('Ver Mis Reservas'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class ReservationDetailScreen extends StatefulWidget {
  const ReservationDetailScreen({
    required this.reservationId,
    this.initial,
    super.key,
  });
  final String reservationId;
  final Reservation? initial;

  @override
  State<ReservationDetailScreen> createState() =>
      _ReservationDetailScreenState();
}

class _ReservationDetailScreenState extends State<ReservationDetailScreen> {
  Reservation? reservation;
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    reservation = widget.initial;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final current = await context.read<AppState>().api.reservation(
        widget.reservationId,
      );
      if (mounted) setState(() => reservation = current);
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _cancel() async {
    final current = reservation;
    if (current == null) return;
    try {
      await context.read<AppState>().api.cancel(current.id);
      await context.read<AppState>().refreshReservations();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Reserva cancelada.')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('$e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = reservation;
    return Scaffold(
      appBar: AppBar(title: const Text('Detalle de reserva')),
      body: loading && current == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) _errorCard(error!),
                  if (current != null) ...[
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              current.code.isEmpty ? current.id : current.code,
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              reservationStatusLabel(current.status),
                              style: const TextStyle(
                                color: MduColors.primary,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const Divider(height: 26),
                            _line('Identificador', current.id),
                            _line('Vehículo', current.vehicleName),
                            _line('Recogida', _dateRange(current.start)),
                            _line('Devolución', _dateRange(current.end)),
                            if (current.pickupLocation.isNotEmpty)
                              _line(
                                'Agencia / ubicación',
                                current.pickupLocation,
                              ),
                            if (current.total != null)
                              _line(
                                'Importe',
                                'US\$ ${current.total!.toStringAsFixed(2)}',
                              ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Estados',
                              style: TextStyle(fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 10),
                            _line(
                              'Pago',
                              current.paymentStatus.isEmpty
                                  ? 'Pendiente'
                                  : current.paymentStatus,
                            ),
                            if (current.paymentReference.isNotEmpty)
                              _line('Referencia', current.paymentReference),
                            _line(
                              'Check-in digital',
                              current.digitalCheckinAt == null
                                  ? 'Pendiente'
                                  : 'Completado',
                            ),
                            _line(
                              'Entrega',
                              current.deliveredAt == null
                                  ? 'Pendiente'
                                  : 'Entregada',
                            ),
                            _line(
                              'Devolución',
                              current.returnedAt == null
                                  ? 'Pendiente'
                                  : 'Devuelta',
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    if (current.isPending)
                      FilledButton.icon(
                        onPressed: () async {
                          await Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) =>
                                  SimulatedPaymentScreen(reservation: current),
                            ),
                          );
                          if (mounted) _load();
                        },
                        icon: const Icon(Icons.payments_outlined),
                        label: const Text('Continuar pago simulado'),
                      ),
                    if (current.canDigitalCheckin) ...[
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: () async {
                          final result =
                              await Navigator.push<DigitalCheckinResult>(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => DigitalCheckinScreen(
                                    reservation: current,
                                  ),
                                ),
                              );
                          if (result != null && mounted) {
                            await _load();
                            if (!mounted) return;
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => VoucherScreen(
                                  reservation!,
                                  qrData: result.voucherQrData,
                                ),
                              ),
                            );
                          }
                        },
                        icon: const Icon(Icons.assignment_turned_in_outlined),
                        label: const Text('Realizar check-in digital'),
                      ),
                    ],
                    if (current.voucherQrData != null &&
                        current.voucherQrData!.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => VoucherScreen(current),
                          ),
                        ),
                        icon: const Icon(Icons.qr_code_2_outlined),
                        label: const Text('Ver voucher QR'),
                      ),
                    ],
                    if (canCancelReservation(current, DateTime.now())) ...[
                      const SizedBox(height: 10),
                      TextButton.icon(
                        onPressed: _cancel,
                        icon: const Icon(Icons.cancel_outlined),
                        label: const Text('Cancelar reserva'),
                      ),
                    ],
                  ],
                  if (loading)
                    const Padding(
                      padding: EdgeInsets.all(12),
                      child: LinearProgressIndicator(),
                    ),
                ],
              ),
            ),
    );
  }

  String _dateRange(DateTime? date) => date == null
      ? 'No disponible'
      : DateFormat('dd/MM/yyyy · HH:mm').format(date.toLocal());
  Widget _line(String label, String value) => Padding(
    padding: const EdgeInsets.only(bottom: 7),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 118,
          child: Text(label, style: const TextStyle(color: MduColors.muted)),
        ),
        Expanded(child: Text(value, textAlign: TextAlign.right)),
      ],
    ),
  );
  Widget _errorCard(String message) => Card(
    color: MduColors.danger.withValues(alpha: .08),
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Text(message, style: const TextStyle(color: MduColors.danger)),
    ),
  );
}

class SimulatedPaymentScreen extends StatefulWidget {
  const SimulatedPaymentScreen({required this.reservation, super.key});
  final Reservation reservation;
  @override
  State<SimulatedPaymentScreen> createState() => _SimulatedPaymentScreenState();
}

class _SimulatedPaymentScreenState extends State<SimulatedPaymentScreen> {
  final formKey = GlobalKey<FormState>();
  final holder = TextEditingController();
  final number = TextEditingController();
  final month = TextEditingController();
  final year = TextEditingController();
  final cvv = TextEditingController();
  final holderFocus = FocusNode();
  final numberFocus = FocusNode();
  final monthFocus = FocusNode();
  final yearFocus = FocusNode();
  final cvvFocus = FocusNode();
  bool paying = false;
  String? submitError;

  @override
  void dispose() {
    holder.dispose();
    number.dispose();
    month.dispose();
    year.dispose();
    cvv.dispose();
    holderFocus.dispose();
    numberFocus.dispose();
    monthFocus.dispose();
    yearFocus.dispose();
    cvvFocus.dispose();
    super.dispose();
  }

  void _useTestCard() {
    setState(() {
      holder.text = 'Cliente Prueba';
      number.text = '4111 1111 1111 1111';
      month.text = '12';
      year.text = '${DateTime.now().year + 1}';
      cvv.text = '123';
      submitError = null;
    });
  }

  String? _holderError(String? value) => isValidPaymentHolder(value ?? '')
      ? null
      : 'Ingresa el titular (2 a 80 caracteres; no solo números).';
  String? _numberError(String? value) =>
      RegExp(r'^\d{16}$').hasMatch((value ?? '').replaceAll(' ', ''))
      ? null
      : 'Ingresa exactamente 16 dígitos.';
  String? _monthError(String? value) {
    final parsed = int.tryParse(value ?? '');
    return parsed != null && parsed >= 1 && parsed <= 12
        ? null
        : 'Mes entre 01 y 12.';
  }

  String? _yearError(String? value) {
    if (!RegExp(r'^\d{4}$').hasMatch(value ?? '')) return 'Año de 4 dígitos.';
    return isValidPaymentExpiry(
          int.tryParse(month.text),
          int.tryParse(value!),
          DateTime.now(),
        )
        ? null
        : 'La tarjeta de prueba está vencida.';
  }

  String? _cvvError(String? value) =>
      RegExp(r'^\d{3}$').hasMatch(value ?? '') ? null : 'CVV de 3 dígitos.';

  bool get _isPaymentValid =>
      _holderError(holder.text) == null &&
      _numberError(number.text) == null &&
      _monthError(month.text) == null &&
      _yearError(year.text) == null &&
      _cvvError(cvv.text) == null;

  Future<void> _pay() async {
    FocusScope.of(context).unfocus();
    if (paying || !(formKey.currentState?.validate() ?? false)) return;
    final expiryMonth = int.tryParse(month.text.trim());
    final expiryYear = int.tryParse(year.text.trim());
    if (expiryMonth == null || expiryYear == null) return;
    setState(() {
      paying = true;
      submitError = null;
    });
    try {
      final result = await context.read<AppState>().api.simulatePayment(
        reservationId: widget.reservation.id,
        cardholderName: holder.text.trim(),
        cardNumber: number.text,
        expiryMonth: expiryMonth,
        expiryYear: expiryYear,
        cvv: cvv.text.trim(),
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Pago simulado aprobado: ${result.reference}')),
      );
      Navigator.pop(context, result);
    } catch (e) {
      if (mounted) setState(() => submitError = '$e');
    } finally {
      if (mounted) setState(() => paying = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Pago simulado')),
    body: SafeArea(
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          20 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Form(
              key: formKey,
              autovalidateMode: AutovalidateMode.onUserInteraction,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Demostración académica',
                    style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'No existe procesamiento bancario real. Usa únicamente datos de simulación.',
                  ),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: paying ? null : _useTestCard,
                      icon: const Icon(Icons.science_outlined),
                      label: const Text('Usar tarjeta de prueba'),
                    ),
                  ),
                  const SizedBox(height: 18),
                  if (widget.reservation.total != null)
                    Text(
                      'Total confirmado: US\$ ${widget.reservation.total!.toStringAsFixed(2)}',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: holder,
                    focusNode: holderFocus,
                    textCapitalization: TextCapitalization.words,
                    keyboardType: TextInputType.name,
                    textInputAction: TextInputAction.next,
                    onFieldSubmitted: (_) => numberFocus.requestFocus(),
                    validator: _holderError,
                    onChanged: (_) => setState(() {}),
                    maxLength: 80,
                    decoration: const InputDecoration(
                      labelText: 'Titular de simulación',
                      counterText: '',
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: number,
                    focusNode: numberFocus,
                    keyboardType: TextInputType.number,
                    textInputAction: TextInputAction.next,
                    onFieldSubmitted: (_) => monthFocus.requestFocus(),
                    validator: _numberError,
                    inputFormatters: [CardNumberFormatter()],
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      labelText: 'Número de simulación',
                      hintText: '0000 0000 0000 0000',
                      counterText:
                          '${number.text.replaceAll(' ', '').length}/16',
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: month,
                          focusNode: monthFocus,
                          keyboardType: TextInputType.number,
                          textInputAction: TextInputAction.next,
                          onFieldSubmitted: (_) => yearFocus.requestFocus(),
                          validator: _monthError,
                          onChanged: (_) => setState(() {}),
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                            LengthLimitingTextInputFormatter(2),
                          ],
                          decoration: const InputDecoration(labelText: 'Mes'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextFormField(
                          controller: year,
                          focusNode: yearFocus,
                          keyboardType: TextInputType.number,
                          textInputAction: TextInputAction.next,
                          onFieldSubmitted: (_) => cvvFocus.requestFocus(),
                          validator: _yearError,
                          onChanged: (_) => setState(() {}),
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                            LengthLimitingTextInputFormatter(4),
                          ],
                          decoration: const InputDecoration(labelText: 'Año'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: cvv,
                    focusNode: cvvFocus,
                    keyboardType: TextInputType.number,
                    textInputAction: TextInputAction.done,
                    onFieldSubmitted: (_) => _pay(),
                    obscureText: true,
                    validator: _cvvError,
                    onChanged: (_) => setState(() {}),
                    inputFormatters: [
                      FilteringTextInputFormatter.digitsOnly,
                      LengthLimitingTextInputFormatter(3),
                    ],
                    decoration: const InputDecoration(
                      labelText: 'CVV de simulación',
                    ),
                  ),
                  if (submitError != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        submitError!,
                        style: const TextStyle(color: MduColors.danger),
                      ),
                    ),
                  const SizedBox(height: 8),
                  FilledButton(
                    onPressed: paying || !_isPaymentValid ? null : _pay,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        if (paying) ...[
                          const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                          const SizedBox(width: 10),
                        ],
                        Text(
                          paying ? 'Confirmando…' : 'Confirmar pago simulado',
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class DigitalCheckinScreen extends StatefulWidget {
  const DigitalCheckinScreen({required this.reservation, super.key});
  final Reservation reservation;
  @override
  State<DigitalCheckinScreen> createState() => _DigitalCheckinScreenState();
}

class _DigitalCheckinScreenState extends State<DigitalCheckinScreen> {
  final document = TextEditingController();
  final license = TextEditingController();
  final expiry = TextEditingController();
  bool submitting = false;
  String? error;
  @override
  void dispose() {
    document.dispose();
    license.dispose();
    expiry.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final identity = document.text.trim();
    final licenseNumber = license.text.trim();
    final licenseExpiry = expiry.text.trim();
    if (identity.length < 3 || identity.length > 64) {
      setState(
        () => error =
            'Ingresa el documento real del conductor (3 a 64 caracteres).',
      );
      return;
    }
    if (licenseNumber.isNotEmpty &&
        (licenseNumber.length < 3 || licenseNumber.length > 64)) {
      setState(() => error = 'La licencia debe tener entre 3 y 64 caracteres.');
      return;
    }
    if (licenseExpiry.isNotEmpty && DateTime.tryParse(licenseExpiry) == null) {
      setState(() => error = 'El vencimiento debe tener formato AAAA-MM-DD.');
      return;
    }
    setState(() {
      submitting = true;
      error = null;
    });
    try {
      final result = await context.read<AppState>().api.digitalCheckin(
        reservationId: widget.reservation.id,
        document: identity,
        license: licenseNumber,
        licenseExpiry: licenseExpiry,
      );
      if (mounted) Navigator.pop(context, result);
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Check-in digital')),
    body: SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Valida tus documentos',
                  style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                const Text(
                  'La entrega física se confirma únicamente por un administrador en la agencia.',
                ),
                const SizedBox(height: 6),
                const Text(
                  'Ingresa los documentos reales del conductor. El contrato de check-in solo admite documento, licencia y vencimiento; la ficha Booking se verifica por administración.',
                  style: TextStyle(color: MduColors.muted),
                ),
                const SizedBox(height: 18),
                TextField(
                  controller: document,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Documento de identidad',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: license,
                  decoration: const InputDecoration(
                    labelText: 'Número de licencia',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: expiry,
                  keyboardType: TextInputType.datetime,
                  decoration: const InputDecoration(
                    labelText: 'Vencimiento de licencia (AAAA-MM-DD, opcional)',
                  ),
                ),
                const SizedBox(height: 14),
                if (error != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(
                      error!,
                      style: const TextStyle(color: MduColors.danger),
                    ),
                  ),
                FilledButton(
                  onPressed: submitting ? null : _submit,
                  child: Text(
                    submitting ? 'Validando…' : 'Completar check-in digital',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class MyReservationsScreen extends StatefulWidget {
  const MyReservationsScreen({super.key});
  @override
  State<MyReservationsScreen> createState() => _MyReservationsScreenState();
}

class _MyReservationsScreenState extends State<MyReservationsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final state = context.read<AppState>();
      if (state.api.token == null) {
        Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => const LoginScreen()),
        );
      } else {
        state.refreshReservations();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Scaffold(
      appBar: AppBar(title: const Text('Mis Reservas')),
      body: RefreshIndicator(
        onRefresh: state.refreshReservations,
        child: ListView(
          children: state.reservations.isEmpty
              ? [
                  const SizedBox(height: 150),
                  const Center(child: Text('No hay reservas.')),
                ]
              : state.reservations.map((reservation) {
                  return Card(
                    child: ListTile(
                      leading: const Icon(Icons.directions_car_outlined),
                      title: Text(
                        reservation.code.isEmpty
                            ? reservation.id
                            : reservation.code,
                      ),
                      subtitle: Text(
                        '${reservation.vehicleName} · ${reservationStatusLabel(reservation.status)}',
                      ),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () async {
                        await Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => ReservationDetailScreen(
                              reservationId: reservation.id,
                              initial: reservation,
                            ),
                          ),
                        );
                        if (mounted) state.refreshReservations();
                      },
                    ),
                  );
                }).toList(),
        ),
      ),
    );
  }
}
