import 'dart:async';
import 'dart:convert';
// ignore_for_file: deprecated_member_use, use_build_context_synchronously
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';
import 'app_theme.dart';
import 'widgets/brand_logo.dart';
import 'widgets/vehicle_image.dart';

const azureApi = String.fromEnvironment('API_URL', defaultValue: 'https://maneja-de-una-autos-api.azurewebsites.net');
const requestIds = Uuid();

String? valueOf(Map<String, dynamic> json, List<String> keys) {
  for (final key in keys) {
    final value = json[key];
    if (value != null && value is! Map && value is! List && '$value'.trim().isNotEmpty) return '$value'.trim();
  }
  return null;
}
double? decimalOf(dynamic value) {
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value.replaceAll(RegExp(r'[^0-9.\-]'), ''));
  if (value is Map) {
    for (final key in const ['total', 'amount', 'adult', 'value', 'precio', 'price']) {
      final parsed = decimalOf(value[key]);
      if (parsed != null) return parsed;
    }
  }
  return null;
}
List<Map<String, dynamic>> recordsOf(dynamic body) {
  if (body is Map) body = body['data'] ?? body['items'] ?? body['results'] ?? body['content'];
  return body is List ? body.whereType<Map>().map((item) => Map<String, dynamic>.from(item)).toList() : [];
}
class ApiError implements Exception { ApiError(this.status, this.message); final int? status; final String message; @override String toString() => message; }
class Vehicle {
  Vehicle(Map<String, dynamic> json)
      : id = valueOf(json, ['id', '_id', 'vehicle_id', 'auto_id', 'vehiculo_id']) ?? '',
        name = valueOf(json, ['name', 'nombre', 'model', 'modelo']) ?? 'Vehículo',
        status = valueOf(json, ['status', 'estado']) ?? '',
        price = decimalOf(json['pricePerDay'] ?? json['precio_diario'] ?? json['precio_por_dia'] ?? json['tarifa'] ?? json['price']),
        availableUnits = decimalOf(json['stockAvailable'] ?? json['available_units'] ?? json['disponibles'] ?? json['quantityAvailable'])?.round(),
        cooldownUntil = DateTime.tryParse(valueOf(json, ['disponible_desde', 'availableFrom', 'cooldownUntil', 'cooldown_until']) ?? '');
  final String id, name, status;
  final double? price;
  final int? availableUnits;
  final DateTime? cooldownUntil;
  bool get hasApiAvailability => availableUnits == null || availableUnits! > 0;
  bool get isInCooldown => cooldownUntil?.isAfter(DateTime.now()) ?? false;
}
class Reservation { Reservation(Map<String, dynamic> json) : id = valueOf(json, ['id', 'reservation_id']) ?? '', code = valueOf(json, ['locator', 'pnr', 'code']) ?? '', status = valueOf(json, ['status', 'estado']) ?? '', start = DateTime.tryParse(valueOf(json, ['startsAt', 'startDate', 'starts_at']) ?? ''); final String id, code, status; final DateTime? start; }
class ReservationIntent { String? _key; String get idempotencyKey => _key ??= requestIds.v4(); void reset() => _key = null; }
class RequestEpoch { int _value = 0; int next() => ++_value; bool isCurrent(int value) => value == _value; }
bool canCancelReservation(Reservation reservation, DateTime now) => reservation.start != null && reservation.start!.difference(now).inHours >= 24 && !const {'CANCELLED','CANCELADA','ASISTIDA','CONFIRMED_ATTENDED'}.contains(reservation.status.toUpperCase());

class AzureApi {
  AzureApi({http.Client Function()? clientFactory}) : _clientFactory = clientFactory ?? http.Client.new;
  final http.Client Function() _clientFactory;
  String? token;
  Map<String, String> headers({String? key}) => {'Content-Type':'application/json','Accept':'application/json','X-Correlation-Id':requestIds.v4(),if(token != null)'Authorization':'Bearer $token',if(key != null)'Idempotency-Key':key};
  Future<dynamic> call(String method, String path, {Object? body, String? idempotencyKey, Duration timeout = const Duration(seconds:20)}) async {
    final client = _clientFactory();
    try {
      final request = http.Request(method, Uri.parse('$azureApi$path'));
      request.headers.addAll(headers(key:idempotencyKey));
      if (body != null) request.body = jsonEncode(body);
      final response = await client.send(request).timeout(timeout);
      final raw = await response.stream.bytesToString();
      final decoded = raw.isEmpty ? null : jsonDecode(raw);
      if (response.statusCode < 200 || response.statusCode > 299) throw ApiError(response.statusCode, decoded is Map ? '${decoded['detail'] ?? decoded['message'] ?? decoded['title'] ?? 'HTTP ${response.statusCode}'}' : 'HTTP ${response.statusCode}');
      return decoded;
    } on TimeoutException { throw ApiError(null, 'Tiempo agotado. Reintenta con la misma intención de reserva.'); }
    finally { client.close(); }
  }
  Future<List<Vehicle>> catalogue() async => recordsOf(await call('GET','/api/v2/vehicles')).map(Vehicle.new).where((v)=>v.id.isNotEmpty).toList();
  Future<void> login(String email, String password) async { final body=await call('POST','/api/v2/auth/login',body:{'email':email,'password':password}); if(body is! Map || body['accessToken'] is! String) throw ApiError(null, 'Autenticación inválida'); token=body['accessToken'] as String; }
  Future<List<Reservation>> myReservations() async => recordsOf(await call('GET','/api/v2/reservations/my')).map(Reservation.new).toList();
  Future<Vehicle> vehicleAvailability(String vehicleId, DateTime pickup, DateTime dropoff) async {
    final query = Uri(queryParameters: {'startDate':DateFormat('yyyy-MM-dd').format(pickup),'endDate':DateFormat('yyyy-MM-dd').format(dropoff)}).query;
    final body = await call('GET', '/api/v2/vehicles/${Uri.encodeComponent(vehicleId)}?$query');
    return Vehicle(Map<String,dynamic>.from(body as Map));
  }
  Future<Reservation> reserve(Vehicle vehicle, DateTime pickup, DateTime dropoff, String idempotencyKey) async => Reservation(Map<String,dynamic>.from(await call('POST','/api/v2/reservations',idempotencyKey:idempotencyKey,timeout:const Duration(seconds:45),body:{'vehicleId':vehicle.id,'startDate':DateFormat('yyyy-MM-dd').format(pickup),'endDate':DateFormat('yyyy-MM-dd').format(dropoff),'startTime':DateFormat('HH:mm').format(pickup),'endTime':DateFormat('HH:mm').format(dropoff)}) as Map));
  Future<void> cancel(String id) => call('POST','/api/v2/reservations/$id/cancel',idempotencyKey:requestIds.v4(),timeout:const Duration(seconds:45));
}

class AppState extends ChangeNotifier {
  final api=AzureApi(); List<Vehicle> vehicles=[]; List<Reservation> reservations=[]; bool loading=true; String? error; Timer? polling; int _catalogueEpoch=0; int _reservationsEpoch=0;
  Future<void> initialize() async { api.token=(await SharedPreferences.getInstance()).getString('token'); await refreshCatalogue(); polling=Timer.periodic(const Duration(seconds:12),(_)=>refreshCatalogue(silent:true)); }
  Future<void> refreshCatalogue({bool silent=false}) async { final epoch=++_catalogueEpoch; if(!silent){loading=true;error=null;notifyListeners();} try{final result=await api.catalogue();if(epoch!=_catalogueEpoch)return;vehicles=result;}catch(e){if(epoch!=_catalogueEpoch)return;if(!silent)error='$e';} if(epoch==_catalogueEpoch){loading=false;notifyListeners();} }
  Future<void> authenticate(String email,String password) async { await api.login(email,password); await (await SharedPreferences.getInstance()).setString('token',api.token!); await refreshReservations(); }
  Future<void> refreshReservations() async { if(api.token==null)return; final epoch=++_reservationsEpoch; final result=await api.myReservations(); if(epoch!=_reservationsEpoch)return; reservations=result;notifyListeners(); }
  @override void dispose(){polling?.cancel();super.dispose();}
}

void main()=>runApp(ChangeNotifierProvider(create:(_)=>AppState()..initialize(),child:const ManejaDeUnaApp()));
class ManejaDeUnaApp extends StatelessWidget { const ManejaDeUnaApp({super.key}); @override Widget build(BuildContext context)=>MaterialApp(debugShowCheckedModeBanner:false,title:'MANEJA DE UNA',theme:mduTheme(),home:const CatalogueScreen()); }
class CatalogueScreen extends StatelessWidget {
  const CatalogueScreen({super.key});
  @override Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return Scaffold(
      appBar: AppBar(title: const BrandLogo(compact: true), actions: [IconButton(tooltip:'Mis reservas', onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MyReservationsScreen())), icon: const Icon(Icons.receipt_long_outlined))]),
      body: state.loading ? const Center(child: CircularProgressIndicator()) : RefreshIndicator(
        onRefresh: state.refreshCatalogue,
        child: state.vehicles.isEmpty
          ? ListView(physics: const AlwaysScrollableScrollPhysics(), children: [const SizedBox(height: 160), Icon(state.error == null ? Icons.directions_car_outlined : Icons.cloud_off, size: 52), Padding(padding: const EdgeInsets.all(20), child: Text(state.error ?? 'No hay vehículos disponibles.', textAlign: TextAlign.center)), Center(child: FilledButton(onPressed: state.refreshCatalogue, child: const Text('Reintentar')))])
          : ListView(padding:const EdgeInsets.fromLTRB(20,8,20,28),children:[const Text('Encuentra tu ruta.',style:TextStyle(fontSize:30,fontWeight:FontWeight.w800,letterSpacing:-1.3)),const SizedBox(height:4),const Text('Autos disponibles para tu próximo viaje.',style:TextStyle(color:MduColors.muted)),const SizedBox(height:20),...state.vehicles.map((vehicle) {
              return Card(clipBehavior: Clip.antiAlias, child: InkWell(
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => VehicleDetailScreen(vehicle))),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Stack(children: [VehicleImage(name: vehicle.name, height: 175), Positioned(top: 12, left: 12, child: Chip(label: Text(vehicle.status.isEmpty ? 'Disponible' : vehicle.status), backgroundColor: MduColors.accent, side: BorderSide.none, labelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: MduColors.text)))]),
                  Padding(padding: const EdgeInsets.all(16), child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(vehicle.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, letterSpacing: -.4)), const SizedBox(height: 5), Text(vehicle.availableUnits == null ? 'Consulta disponibilidad por fechas' : '${vehicle.availableUnits} unidad(es) disponible(s)', style: const TextStyle(fontSize: 12, color: MduColors.muted))])), Text(vehicle.price == null ? 'Precio\nno disponible' : 'US\$ ${vehicle.price!.toStringAsFixed(2)}\n/ día', textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: MduColors.primary))])),
                ]),
              ));
            })]),
      ),
    );
  }
}
class VehicleDetailScreen extends StatefulWidget { const VehicleDetailScreen(this.vehicle,{super.key}); final Vehicle vehicle; @override State<VehicleDetailScreen> createState()=>_VehicleDetailScreenState(); }
class _VehicleDetailScreenState extends State<VehicleDetailScreen> {
  DateTime pickup=DateTime.now().add(const Duration(days:1)), dropoff=DateTime.now().add(const Duration(days:2)); bool processing=false, checkingAvailability=false; Vehicle? availability; String? availabilityError; final _reservationIntent=ReservationIntent(); int _availabilityEpoch=0;
  @override void initState(){super.initState();_refreshAvailability();}
  Future<DateTime> pick(DateTime value) async { final date=await showDatePicker(context:context,firstDate:DateTime.now(),lastDate:DateTime.now().add(const Duration(days:365)),initialDate:value); if(date==null)return value; final time=await showTimePicker(context:context,initialTime:TimeOfDay.fromDateTime(value)); return DateTime(date.year,date.month,date.day,time?.hour??value.hour,time?.minute??value.minute); }
  Future<void> _refreshAvailability() async { final epoch=++_availabilityEpoch;setState(()=>checkingAvailability=true);try{final value=await context.read<AppState>().api.vehicleAvailability(widget.vehicle.id,pickup,dropoff);if(mounted&&epoch==_availabilityEpoch)setState((){availability=value;availabilityError=null;});}catch(e){if(mounted&&epoch==_availabilityEpoch)setState(()=>availabilityError='$e');}if(mounted&&epoch==_availabilityEpoch)setState(()=>checkingAvailability=false); }
  Future<void> _changePickup() async {final value=await pick(pickup);if(!mounted)return;setState((){pickup=value;_reservationIntent.reset();});await _refreshAvailability();}
  Future<void> _changeDropoff() async {final value=await pick(dropoff);if(!mounted)return;setState((){dropoff=value;_reservationIntent.reset();});await _refreshAvailability();}
  @override Widget build(BuildContext context){final days=(dropoff.difference(pickup).inMinutes/1440).ceil().clamp(1,999);final current=availability??widget.vehicle;final blocked=checkingAvailability||!current.hasApiAvailability||current.isInCooldown;final cooldown=current.cooldownUntil;return Scaffold(appBar:AppBar(title:Text(widget.vehicle.name)),body:SingleChildScrollView(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[VehicleImage(name:widget.vehicle.name,height:260),Padding(padding:const EdgeInsets.all(20),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(widget.vehicle.name,style:const TextStyle(fontSize:28,fontWeight:FontWeight.w800,letterSpacing:-1)),const SizedBox(height:7),Text(widget.vehicle.price==null?'Precio no disponible':'US\$ ${widget.vehicle.price!.toStringAsFixed(2)} / día',style:const TextStyle(fontSize:20,fontWeight:FontWeight.w800,color:MduColors.primary)),const SizedBox(height:18),Card(child:Padding(padding:const EdgeInsets.all(12),child:Column(children:[ListTile(leading:const Icon(Icons.calendar_today_outlined),title:Text('Retiro · ${DateFormat('dd/MM HH:mm').format(pickup)}'),onTap:_changePickup),const Divider(height:1),ListTile(leading:const Icon(Icons.assignment_return_outlined),title:Text('Devolución · ${DateFormat('dd/MM HH:mm').format(dropoff)}'),onTap:_changeDropoff)]))),const SizedBox(height:14),Text('$days día(s) · ${widget.vehicle.price==null?'Total pendiente':'Total US\$ ${(days*widget.vehicle.price!).toStringAsFixed(2)}'}',style:const TextStyle(fontWeight:FontWeight.w800)),const SizedBox(height:5),const Text('Tarifa según precio diario informado; la API no informa recargos adicionales.',style:TextStyle(color:MduColors.muted,fontSize:12)),const SizedBox(height:16),if(checkingAvailability)const LinearProgressIndicator(),if(availabilityError!=null)Text('No se pudo verificar disponibilidad: $availabilityError',style:const TextStyle(color:MduColors.danger)),if(cooldown!=null&&current.isInCooldown)Text('En inspección técnica — disponible a las ${DateFormat('dd/MM HH:mm').format(cooldown)}',style:const TextStyle(color:MduColors.warning)),if(current.availableUnits!=null)Padding(padding:const EdgeInsets.only(bottom:12),child:Text(current.availableUnits!>0?'${current.availableUnits} unidad(es) disponible(s)':'Sin unidades disponibles para ese periodo')),FilledButton(onPressed:processing||blocked?null:()async{if(!dropoff.isAfter(pickup)){ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('La devolución debe ser posterior al retiro.')));return;}final state=context.read<AppState>();if(state.api.token==null){await Navigator.push(context,MaterialPageRoute(builder:(_)=>const LoginScreen()));if(state.api.token==null)return;}setState(()=>processing=true);try{final r=await state.api.reserve(widget.vehicle,pickup,dropoff,_reservationIntent.idempotencyKey);_reservationIntent.reset();if(mounted)Navigator.pushReplacement(context,MaterialPageRoute(builder:(_)=>VoucherScreen(r)));}catch(e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('$e')));}if(mounted)setState(()=>processing=false);},child:Text(processing?'Confirmando…':blocked?'No disponible':'Confirmar reserva'))]))])));}
}
class LoginScreen extends StatefulWidget { const LoginScreen({super.key}); @override State<LoginScreen> createState()=>_LoginScreenState(); }
class _LoginScreenState extends State<LoginScreen> { final email=TextEditingController(),password=TextEditingController(); bool loading=false; @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Iniciar sesión')),body:Padding(padding:const EdgeInsets.all(20),child:Column(children:[TextField(controller:email,decoration:const InputDecoration(labelText:'Correo')),TextField(controller:password,obscureText:true,decoration:const InputDecoration(labelText:'Contraseña')),FilledButton(onPressed:loading?null:()async{setState(()=>loading=true);try{await context.read<AppState>().authenticate(email.text,password.text);if(mounted)Navigator.pop(context);}catch(e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('$e')));}if(mounted)setState(()=>loading=false);},child:Text(loading?'Ingresando…':'Ingresar'))]))); }
class VoucherScreen extends StatelessWidget { const VoucherScreen(this.reservation,{super.key}); final Reservation reservation; @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Voucher')),body:Center(child:Column(mainAxisSize:MainAxisSize.min,children:[QrImageView(data:'BOOKING-RESERVA:${reservation.code.isEmpty?reservation.id:reservation.code}',size:220),Text(reservation.code.isEmpty?reservation.id:reservation.code),Text(reservation.status)]))); }
class MyReservationsScreen extends StatefulWidget { const MyReservationsScreen({super.key}); @override State<MyReservationsScreen> createState()=>_MyReservationsScreenState(); }
class _MyReservationsScreenState extends State<MyReservationsScreen> { @override void initState(){super.initState();WidgetsBinding.instance.addPostFrameCallback((_){final state=context.read<AppState>();if(state.api.token==null){Navigator.push(context,MaterialPageRoute(builder:(_)=>const LoginScreen()));}else{state.refreshReservations();}});}@override Widget build(BuildContext context){final state=context.watch<AppState>();return Scaffold(appBar:AppBar(title:const Text('Mis Reservas')),body:RefreshIndicator(onRefresh:state.refreshReservations,child:ListView(children:state.reservations.isEmpty?[const SizedBox(height:150),const Center(child:Text('No hay reservas.'))]:state.reservations.map((reservation){final canCancel=canCancelReservation(reservation,DateTime.now());return ListTile(title:Text(reservation.code.isEmpty?reservation.id:reservation.code),subtitle:Text(reservation.status),trailing:canCancel?TextButton(onPressed:()async{try{await state.api.cancel(reservation.id);await state.refreshReservations();}catch(e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('$e')));}},child:const Text('Cancelar')):null);}).toList())));}}
