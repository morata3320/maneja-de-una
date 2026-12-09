# MANEJA DE UNA — Flutter RDA3

## PATHS DIRECTOS — localizador de código para la defensa

**Primero elige la rama indicada.** Los paths de las tablas son completos desde la raíz del repositorio, no nombres abreviados. En GitHub, pulsa el path para abrirlo; en VS Code usa Ctrl+P y pega el path, luego Ctrl+F con el nombre de la función. Para abrir una línea exacta usa Ctrl+G en VS Code. Las tablas distinguen la aplicación operativa de la arquitectura distribuida no certificada.

### Flutter — rama `feature/rda2-v2-integracion`

| Tema | Path completo desde la raíz del repositorio | Qué buscar con Ctrl+F |
|---|---|---|
| Inicio y configuración | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | main(), runApp(), ManejaDeUnaApp (748–765) |
| Widgets declarativos | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | CatalogueScreen (766), VehicleDetailScreen (929) |
| Estado y Provider | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | AppState (624), ChangeNotifierProvider (749), watch (770) |
| API REST / JWT / errores | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | AzureApi (398), headers (403), call (410) |
| Modelos y JSON | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | valueOf (24), Vehicle (149), Reservation (244) |
| Idempotencia / anti-stale | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | ReservationIntent (370), RequestEpoch (382) |
| Polling / refresh | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | initialize, refreshCatalogue (651 en adelante) |
| Disponibilidad / reserva | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | vehicleAvailability (507), reserve (545) |
| Login / registro | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | LoginScreen (1499), RegisterScreen (1643) |
| Pago / formato tarjeta | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | CardNumberFormatter (117), SimulatedPaymentScreen (2204) |
| Mis reservas / cancelación | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | canCancelReservation (388), ReservationDetailScreen (1940), MyReservationsScreen (2619) |
| Check-in / QR | [`mobile_flutter/lib/main.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/main.dart) | digitalCheckin (601), VoucherScreen (1846), DigitalCheckinScreen (2487) |
| Material 3 | [`mobile_flutter/lib/app_theme.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/app_theme.dart) | mduTheme, MduColors |
| Logo | [`mobile_flutter/lib/widgets/brand_logo.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/widgets/brand_logo.dart) | Widget reutilizable |
| Imágenes | [`mobile_flutter/lib/widgets/vehicle_image.dart`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/lib/widgets/vehicle_image.dart) | Widget reutilizable |
| Dependencias | [`mobile_flutter/pubspec.yaml`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/pubspec.yaml) | dependencies, assets |
| Permiso Internet | [`mobile_flutter/android/app/src/main/AndroidManifest.xml`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/android/app/src/main/AndroidManifest.xml) | android.permission.INTERNET |
| Embedder Android | [`mobile_flutter/android/app/src/main/kotlin/com/example/mobile_flutter/MainActivity.kt`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/android/app/src/main/kotlin/com/example/mobile_flutter/MainActivity.kt) | FlutterActivity |
| Pruebas | [`mobile_flutter/test/`](https://github.com/morata3320/maneja-de-una/tree/feature/rda2-v2-integracion/mobile_flutter/test/) | Pruebas Flutter |
| Guía de defensa | [`mobile_flutter/README.md`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/README.md) | Índice de líneas y diagramas |

Las líneas de main.dart corresponden a la revisión 082951a; si se mueve el código, busca el nombre de la clase. [Código fijado a esa revisión](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart).

---

Guía de navegación y defensa técnica del cliente móvil. **Rama operativa: `feature/rda2-v2-integracion`**. El backend público está en Azure; la app consume REST mediante HTTPS y no accede directamente a PostgreSQL ni a RabbitMQ.

- [Inicio del repositorio](../README.md)
- [Arquitectura distribuida (otra rama)](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation)
- [Matriz de requisitos RDA3 (verificación histórica)](RDA3_COMPLIANCE.md)
- [Endpoints iniciales (documento histórico; ampliaciones abajo)](ENDPOINTS.md)

## 1. Framework y estructura

```mermaid
flowchart TD
 A["Aplicación Dart: catálogo, reservas, sesión"] --> F["Flutter Framework: widgets, Material 3, navegación"]
 F --> E["Flutter Engine: renderizado y runtime Dart"]
 E --> N["Embedder Android: FlutterActivity"]
 N --> OS["Android / APK"]
```

Flutter es el framework; Dart es el lenguaje. La UI es declarativa: build describe widgets en función del estado. El engine y embedder pertenecen al SDK; no están implementados por nosotros.

| Archivo | Qué mostrar |
|---|---|
| [lib/main.dart](lib/main.dart) | Modelos, API, estado, pantallas y navegación |
| [lib/app_theme.dart](lib/app_theme.dart) | ThemeData, Material 3 y colores MduColors |
| [lib/widgets/brand_logo.dart](lib/widgets/brand_logo.dart) | Identidad visual reutilizable |
| [lib/widgets/vehicle_image.dart](lib/widgets/vehicle_image.dart) | Imágenes del catálogo |
| [pubspec.yaml](pubspec.yaml) | SDK, dependencias y assets |
| [AndroidManifest.xml](android/app/src/main/AndroidManifest.xml) | Permiso INTERNET |
| [MainActivity.kt](android/app/src/main/kotlin/com/example/mobile_flutter/MainActivity.kt) | FlutterActivity: integración nativa |
| [test/](test/) | Pruebas automatizadas |

La separación de responsabilidades se realiza mediante clases en main.dart; no afirmar que existe una estructura de carpetas models/services/providers/screens separada.

## 2. Mapa rápido del código

Enlaces fijados al commit `082951a` para que las líneas no se desplacen. En la rama actual, usa Ctrl+F y busca el nombre de la clase o método.

| Tema | Clase / método | Línea |
|---|---|---|
| Configuración Azure | azureApi | [18](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L18) |
| JSON tolerante | valueOf, decimalOf, recordsOf | [24](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L24) |
| Formato tarjeta | CardNumberFormatter | [117](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L117) |
| Modelos | Vehicle / Reservation | [149](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L149) / [244](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L244) |
| Idempotencia | ReservationIntent | [370](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L370) |
| Anti-stale | RequestEpoch | [382](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L382) |
| Cancelación | canCancelReservation | [388](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L388) |
| HTTP | AzureApi, headers, call | [398](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L398) |
| Disponibilidad | vehicleAvailability | [507](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L507) |
| Estado global | AppState | [624](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L624) |
| Polling | Timer.periodic | [651](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L651) |
| Inicio | main, runApp, ChangeNotifierProvider | [748](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L748) |
| Aplicación | ManejaDeUnaApp / MaterialApp | [755](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L755) |
| Catálogo | CatalogueScreen (StatelessWidget) | [766](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L766) |
| Detalle | VehicleDetailScreen (StatefulWidget) | [929](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L929) |
| Login | LoginScreen | [1499](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L1499) |
| Registro | RegisterScreen | [1643](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L1643) |
| Voucher | VoucherScreen / QrImageView | [1846](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L1846) / [1886](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L1886) |
| Detalle reserva | ReservationDetailScreen | [1940](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L1940) |
| Pago académico | SimulatedPaymentScreen | [2204](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L2204) |
| Check-in digital | DigitalCheckinScreen | [2487](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L2487) |
| Mis Reservas | MyReservationsScreen | [2619](https://github.com/morata3320/maneja-de-una/blob/082951a/mobile_flutter/lib/main.dart#L2619) |

## 3. Inicio, widgets, estado y navegación

```mermaid
flowchart TD
 M["main / runApp"] --> P["ChangeNotifierProvider"]
 P --> A["AppState.initialize"]
 P --> W["ManejaDeUnaApp / MaterialApp"]
 W --> C["CatalogueScreen"]
 A --> API["AzureApi"]
 API <-->|HTTPS REST JSON| AZ["NestJS Azure"]
 API --> A
 A --> N["notifyListeners"]
 N --> C
 N --> R["MyReservationsScreen"]
 C -->|Navigator.push| D["VehicleDetailScreen"]
 D -->|Estado local| S["setState"]
```

- StatelessWidget no tiene un State mutable propio; puede reconstruirse al cambiar Provider.
- StatefulWidget tiene un objeto State; initState inicializa, build describe la UI, setState solicita reconstrucción, dispose libera recursos.
- context.watch escucha cambios; context.read accede sin suscribirse.
- Navigator.push abre una ruta; pop vuelve; pushReplacement reemplaza; pushAndRemoveUntil elimina rutas según una condición.
- Future representa un resultado posterior; async/await permite esperar HTTP sin bloquear el bucle de eventos.
- AppState restaura el token con SharedPreferences, consulta auth/me y rechaza ADMIN. SharedPreferences es persistencia ligera, no un almacén cifrado garantizado.

## 4. REST y autenticación

```mermaid
sequenceDiagram
 participant U as Cliente Flutter
 participant A as AzureApi
 participant B as NestJS
 participant D as PostgreSQL
 U->>A: Login
 A->>B: POST auth/login
 B->>D: Verificar usuario
 D-->>B: Resultado
 B-->>A: JWT y usuario
 A-->>U: Sesión cliente
 U->>A: Mis Reservas
 A->>B: GET reservations/my + Bearer JWT
 B-->>A: JSON
 A-->>U: Modelos Dart / interfaz
```

| Método Dart | HTTP | Ruta |
|---|---|---|
| catalogue | GET | /api/v2/vehicles |
| login | POST | /api/v2/auth/login |
| sessionRole | GET | /api/v2/auth/me |
| register | POST | /api/v2/auth/register |
| myReservations | GET | /api/v2/reservations/my |
| reservation | GET | /api/v2/reservations/{id} |
| vehicleAvailability | GET | /api/v2/vehicles/{id} |
| vehicleAvailability | POST | /api/v3/autos/search |
| reserve | POST | /api/v2/reservations |
| cancel | POST | /api/v2/reservations/{id}/cancel |
| simulatePayment | POST | /api/v2/payments/simulate |
| digitalCheckin | POST | /api/v3/autos/reservas/{id}/checkin |

Cabeceras: Content-Type y Accept JSON, X-Correlation-Id UUID, Authorization Bearer cuando existe sesión, Idempotency-Key cuando corresponde. 20 s por defecto; 45 s para reserva/cancelación y las otras escrituras configuradas. La llamada aplica timeout al envío/recepción inicial; no se afirma un límite integral de lectura de todo el body.

## 5. Reserva, disponibilidad y QR

```mermaid
flowchart TD
 C["Catálogo"] --> D["Detalle: fechas y agencia"]
 D --> V["Consultar V2 detalle y V3 search"]
 V --> Q{"Unidad elegible"}
 Q -->|No| X["Mostrar no disponible"]
 Q -->|Sí| L["Login / registro si necesario"]
 L --> R["POST reserva: PENDING"]
 R --> P["Pago simulado explícito"]
 P --> F["CONFIRMED"]
 F --> M["Mis Reservas / voucher"]
 M --> K["Check-in digital"]
 K --> QR["QR con voucher_qr_data real"]
 QR --> W["Mostrador: entrega física por administrador web"]
 W --> T["Devolución real"]
 T --> CD["Cooldown 120 min"]
 CD --> AV["Disponible si cumple demás reglas"]
 M -->|Si elegible| CA["Cancelar y refrescar"]
```

- Días estimados: ceil(horas / 24), mínimo 1; el importe definitivo lo confirma el backend.
- V2 devuelve stock agrupado; V3 search verifica la unidad física. En el commit de referencia la consulta V3 envía fechas, no horas; no afirmar precisión horaria de esa consulta.
- La cancelación se ofrece según estado y ventana de 24 h; el servidor decide.
- Check-in digital no significa entrega física. La web administrativa verifica licencia y odómetro. La asociación Booking y su ACK real son condiciones separadas.
- El voucher utiliza identificadores reales; el check-in usa voucher_qr_data cuando lo devuelve el backend. No inventar QR, PNR ni confirmaciones.

## 6. Resiliencia y sincronización

```mermaid
sequenceDiagram
 participant F as Flutter AppState
 participant B as Azure
 F->>B: GET catálogo epoch 1
 F->>B: GET catálogo epoch 2
 B-->>F: Respuesta 2
 Note over F: Aceptar epoch actual
 B-->>F: Respuesta 1 tardía
 Note over F: Descartar respuesta obsoleta
```

Polling cada 12 s y pull-to-refresh; epoch evita sobrescribir con respuestas antiguas. El código de referencia no tiene un guard explícito que impida solapamiento del polling. En fallo silencioso se conservan los últimos datos reales, no mocks.

ReservationIntent conserva UUID de una intención; el cliente envía Idempotency-Key. La garantía de extremo a extremo depende de que el endpoint servidor la aplique. No confundir esta cabecera con X-Correlation-Id (trazabilidad). El contrato externo Booking tiene persistencia de claves; la equivalencia de V2 directo está pendiente de comprobar. No afirmar que existe un Circuit Breaker móvil.

## 7. Dependencias y compilación

| Dependencia | Uso |
|---|---|
| http | REST |
| provider | Estado compartido |
| intl | Fechas y moneda |
| uuid | UUID |
| qr_flutter | QR |
| shared_preferences | Sesión local |
| flutter_test | Pruebas |

Desde mobile_flutter:

```powershell
flutter pub get
flutter analyze
flutter test
flutter build apk --release -t lib/main.dart --dart-define=API_URL=https://maneja-de-una-autos-api.azurewebsites.net
```

APK: build/app/outputs/flutter-apk/app-release.apk. No necesita PC encendida; sí conexión a Azure. No guardar secretos de Booking ni datos bancarios reales en el cliente.

## 8. Defensa rápida

1. Abrir main.dart línea 748: inicio y Provider.
2. Abrir AppState línea 624: estado, polling y notificaciones.
3. Abrir AzureApi línea 398: HTTP, JWT, timeouts, contratos.
4. Abrir CatalogueScreen y VehicleDetailScreen: widgets declarativos.
5. Abrir VoucherScreen y DigitalCheckinScreen: QR y check-in.
6. Abrir pubspec.yaml, MainActivity.kt y AndroidManifest.xml.

Estado: esta guía documenta código publicado en 082951a. Las 23 pruebas Flutter aprobadas fueron reportadas durante la entrega; aquí no se ejecutaron de nuevo. Una prueba automatizada no demuestra por sí sola registro, pago, QR y ACK real en producción. La arquitectura distribuida no es el runtime que consume la APK actual.
