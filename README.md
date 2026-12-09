# Maneja de Una — integración operativa y defensa RDA3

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

### Backend y frontend web — rama `feature/rda2-v2-integracion`

| Tema | Path completo desde la raíz del repositorio | Qué buscar con Ctrl+F |
|---|---|---|
| Inicio NestJS | [`apps/api/src/main.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/main.ts) | Bootstrap, configuración global |
| REST V2 | [`apps/api/src/v2/v2.controller.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/v2/v2.controller.ts) | Controllers y rutas HTTP |
| Reglas de negocio V2 | [`apps/api/src/v2/v2.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/v2/v2.service.ts) | register, login, createReservation, simulatePayment |
| Validación DTO | [`apps/api/src/v2/dto.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/v2/dto.ts) | DTO de registro, reserva y pago |
| Contrato Booking V3 | [`apps/api/src/integrations/autos-v3/autos-v3.controller.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/autos-v3/autos-v3.controller.ts) | Rutas de autos, órdenes y check-in |
| Disponibilidad y alquiler | [`apps/api/src/integrations/autos-v2/autos-v2.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/autos-v2/autos-v2.service.ts) | search, createOrder, digitalCheckin, delivery, returnOrder, releaseCooldowns |
| Clientes Booking | [`apps/api/src/integrations/booking/booking-clients.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/booking/booking-clients.service.ts) | Identidad y asociación |
| ACK Booking | [`apps/api/src/integrations/booking/booking-checkin.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/booking/booking-checkin.service.ts) | Notificación y confirmación |
| RabbitMQ | [`apps/api/src/integrations/inventory/inventory-rabbitmq.client.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/inventory/inventory-rabbitmq.client.ts) | booking.events, stock.updated, publish |
| Transactional Outbox | [`apps/api/src/integrations/inventory/inventory-stock-outbox.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/inventory/inventory-stock-outbox.service.ts) | enqueue |
| Relay | [`apps/api/src/integrations/inventory/inventory-stock-relay.service.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/api/src/integrations/inventory/inventory-stock-relay.service.ts) | Publicación y SKIP LOCKED |
| Web administración | [`apps/web/src/views/AdminApi.tsx`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/web/src/views/AdminApi.tsx) | Reservas, entrega, vehículos |
| Web pago | [`apps/web/src/views/Checkout.tsx`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/web/src/views/Checkout.tsx) | Confirmación y validación |
| Web navegación | [`apps/web/src/routes/AppRoutes.tsx`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/web/src/routes/AppRoutes.tsx) | Rutas |
| Cliente HTTP web | [`apps/web/src/services/apiClient.ts`](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/apps/web/src/services/apiClient.ts) | Solicitudes a API |

### Microservicios y teoría

[Índice de paths en la rama distribuida](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/README.md#paths-directos--localizador-de-código-para-la-defensa).

---

> **Estás en la rama `feature/rda2-v2-integracion`.** Aquí se encuentra la aplicación Flutter oficial, el backend operativo NestJS y el frontend web. La arquitectura distribuida está en una rama independiente, todavía no certificada integralmente.

## Índice para la defensa

| Si me preguntan por... | Abrir |
|---|---|
| Framework Flutter, Provider, widgets, navegación, QR y código por líneas | [Guía móvil RDA3](mobile_flutter/README.md) |
| Código móvil | [main.dart](mobile_flutter/lib/main.dart) |
| Dependencias | [pubspec.yaml](mobile_flutter/pubspec.yaml) |
| API REST V2 | [Controller](apps/api/src/v2/v2.controller.ts) · [Service](apps/api/src/v2/v2.service.ts) · [DTO](apps/api/src/v2/dto.ts) |
| Booking V3 | [Controller V3](apps/api/src/integrations/autos-v3/autos-v3.controller.ts) · [Lógica de autos](apps/api/src/integrations/autos-v2/autos-v2.service.ts) |
| Check-in y asociación de clientes | [booking-checkin.service.ts](apps/api/src/integrations/booking/booking-checkin.service.ts) · [booking-clients.service.ts](apps/api/src/integrations/booking/booking-clients.service.ts) |
| Event Bus y Outbox | [RabbitMQ client](apps/api/src/integrations/inventory/inventory-rabbitmq.client.ts) · [Outbox](apps/api/src/integrations/inventory/inventory-stock-outbox.service.ts) · [Relay](apps/api/src/integrations/inventory/inventory-stock-relay.service.ts) |
| Web y administración | [AdminApi.tsx](apps/web/src/views/AdminApi.tsx) · [Checkout.tsx](apps/web/src/views/Checkout.tsx) · [AppRoutes.tsx](apps/web/src/routes/AppRoutes.tsx) |
| Microservicios, Kong, BFF, ESB, SOAP, gRPC, Saga, observabilidad | [Guía de arquitectura distribuida](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/README.md) |

## Arquitectura operativa (no confundir con la migración distribuida)

```mermaid
flowchart TD
 F["Flutter: cliente final"] -->|REST V2 y consultas V3| A["NestJS: Azure App Service"]
 W["React: Render Static Site"] -->|REST| A
 B["Booking Central"] -->|Contrato REST V3| A
 A <-->|Persistencia| D[("PostgreSQL Azure")]
 A --> O["Transactional Outbox / Relay"]
 O --> M["RabbitMQ: booking.events"]
 M -->|stock.updated| B
 A -->|Check-in: notificación HTTP y ACK| B
```

- Web pública: https://maneja-de-una-web-mdu.onrender.com/
- Health: https://maneja-de-una-autos-api.azurewebsites.net/api/v3/health
- Catálogo: https://maneja-de-una-autos-api.azurewebsites.net/api/v3/autos?limit=100

Estos enlaces identifican los destinos de integración; no constituyen una nueva certificación de disponibilidad en el momento de leer este documento.

## Flujo de alquiler y código del servidor

```mermaid
sequenceDiagram
 participant F as Flutter cliente
 participant A as API NestJS
 participant D as PostgreSQL
 participant W as Administrador web
 participant B as Booking
 F->>A: Consultar catálogo / disponibilidad
 F->>A: Crear reserva individual
 A->>D: Validar y persistir PENDING
 F->>A: Confirmar pago simulado
 A->>D: CONFIRMED
 F->>A: Check-in digital
 A-->>F: Voucher QR si exitoso
 W->>A: Verificar asociación y entrega física
 A->>D: Registrar entrega
 A->>B: Notificación de check-in cuando corresponde
 B-->>A: ACK externo si reconocido
 W->>A: Devolución
 A->>D: Cooldown 120 min
```

| Buscar en el código | Archivo |
|---|---|
| register, login, createReservation, reservation, simulatePayment | [v2.service.ts](apps/api/src/v2/v2.service.ts) |
| search, createOrder, digitalCheckin, delivery, returnOrder, releaseCooldowns | [autos-v2.service.ts](apps/api/src/integrations/autos-v2/autos-v2.service.ts) |
| openDelivery, bookingClientId | [AdminApi.tsx](apps/web/src/views/AdminApi.tsx) |
| enqueue, stock.updated, FOR UPDATE SKIP LOCKED | [Outbox](apps/api/src/integrations/inventory/inventory-stock-outbox.service.ts) y [Relay](apps/api/src/integrations/inventory/inventory-stock-relay.service.ts) |

La entrega física y el ACK externo son resultados diferentes. Un ACK del broker tampoco garantiza procesamiento en Booking. El pago es académico, no bancario. La app no incluye administración. Las operaciones reales deben comprobarse con una cuenta de prueba autorizada; no afirmar que el flujo completo está certificado solo por el build.

## Temas del RDA3 (semanas 12–16)

| Semana | Evidencia y explicación |
|---|---|
| 12: interoperabilidad | HTTPS, JSON y significado común de estados; adaptadores V3; HAL/JSON-LD en la rama distribuida |
| 13: ESB vs microservicios | Ver arquitectura distribuida: mediación SOAP a gRPC, Gateway y dominios |
| 14: integración de datos | Eventos de inventario, sincronización y calidad de datos; ETL/ELT/CDC como propuesta, no pipeline certificado |
| 15: resiliencia | UUID por intención, correlation ID, timeout, epoch, polling y outbox; idempotencia V2 extremo a extremo y Circuit Breaker pendientes de demostrar |
| 16: consolidación | Backend, web, Flutter, Booking y documentación de arquitectura distribuida; distinguir lo desplegado de lo desarrollado |

## Documentación original de la base del proyecto

El texto siguiente se conserva como referencia histórica de la versión inicial. Las rutas, estados y descripciones de Booking futuro pueden estar desactualizados respecto al índice operativo anterior.

## Descripción

Marketplace de alquiler de vehículos construido como monolito modular. La experiencia pública permite buscar, comparar, guardar favoritos, reservar y completar un pago simulado; el panel ADMIN gestiona la operación mediante API V2 real.

## Arquitectura y stack

- React 19 + TypeScript + Vite. Frontend MVC pragmático en `models`, `controllers`, `views`, `services` y `components`.
- NestJS + TypeScript. Capas Controller, Service, DTO, Guard/Filter y persistencia.
- PostgreSQL 16 + TypeORM, entidades separadas, migraciones y `synchronize=false`.
- REST + JSON, OpenAPI/Swagger, JWT y bcrypt.

## API REST V2 y versionamiento

`/api/v2` expone Auth, Users, Vehicles, Brands, Vehicle Models, Categories, Locations, Suppliers, Depots, Depot Scores, Favorites, Reservations, Payments, Admin y Health. `/api/v1`, `/autos/v1` y `/swagger/autos` se conservan por compatibilidad. El detalle de vehículo incluye enlaces HATEOAS `self`, `update`, `delete` y `reserve`.

El frontend centraliza toda comunicación en `services/apiClient.ts`. El flujo principal es Home → Catálogo → Detalle → Registro/Login → Reserva → Datos → Pago simulado → Confirmación. El backend calcula el importe y evita solapamientos mediante transacción y bloqueo; el frontend nunca es fuente de verdad del total.

## JWT, roles y seguridad

JWT contiene `sub`, email y rol, y expira mediante `JWT_EXPIRES_IN`. El registro público siempre crea `USER`; solo un ADMIN puede crear otro ADMIN. 401 representa autenticación ausente o inválida y 403 permisos insuficientes. Las contraseñas usan bcrypt y nunca se devuelven. Helmet, rate limiting, CORS explícito, validación DTO con whitelist y SQL parametrizado cubren controles OWASP principales.

La cédula ecuatoriana valida 10 dígitos, provincia 01–24, tercer dígito, repeticiones y checksum Mod10. No consulta Registro Civil ni afirma existencia de una persona.

## Pago simulado

No procesa dinero ni consulta bancos. El número solo se valida por formato y longitud; además se validan titular, expiración y CVV. Solo persiste referencia, reserva, usuario, importe calculado, moneda, estado, método, marca y últimos cuatro dígitos. Nunca almacena, registra ni responde PAN completo, CVV/CVC, PIN o expiración. El frontend tampoco guarda esos datos en almacenamiento web.

## Modelo de datos y persistencia

Users representa clientes y administradores; Orders representa reservas, sin tablas duplicadas. Los catálogos alimentan Vehicles, Favorites relaciona usuarios y vehículos, y Payments conserva únicamente datos no sensibles. Toda evolución usa migraciones TypeORM; `synchronize` permanece desactivado. El seed es local, idempotente y se niega a ejecutar en producción.

## API-first y Swagger

`/swagger` documenta V2 y permite autorizar Bearer JWT. `/swagger/autos` expone el contrato externo `/autos/v1`. `contracts/autos-openapi.yaml` permanece inmutable y su SHA-256 canónico se verifica en tests. `contracts/maneja-de-una-v2-openapi.yaml` describe el marketplace. Booking futuro consumirá APIs y nunca la base de datos.

## Ejecución local

Requiere Node 24 y PostgreSQL 16.

1. Copiar `.env.example` y `apps/api/.env.example` a archivos `.env` locales, completar valores seguros y ejecutar `docker compose up -d`.
2. En `apps/api`: `npm ci`, `npm run migration:run`, `npm run seed`, `npm run start:dev`.
3. En `apps/web`: `npm ci`, copiar `.env.example` si hace falta y ejecutar `npm run dev`.

Web: `http://localhost:5173`. Health V2: `http://localhost:3000/api/v2/health`. Swagger: `http://localhost:3000/swagger`. Swagger Autos: `http://localhost:3000/swagger/autos`.

`CORS_ORIGINS` acepta orígenes separados por comas, nunca comodín en producción. `VITE_API_URL` es la base completa de V2 y se incorpora al compilar. Los `.env` son locales y no se versionan.

## Tests

En `apps/api`: `npm run lint`, `npm run contract:check`, `npm run test:contract`, `npm run build`, `npm test -- --runInBand` y `npm run test:e2e`. E2E crea y elimina únicamente una base aislada. En `apps/web`: `npm run lint` y `npm run build`.

## CI/CD, Render y Azure PostgreSQL

GitHub Actions ejecuta todas las comprobaciones en push y pull request a `main` con PostgreSQL 16 aislado, nunca Azure productivo. `render.yaml` define el backend y el sitio estático; `autoDeployTrigger: checksPass` espera CI verde. `npm run start:render` aplica migraciones, crea de forma idempotente el ADMIN configurado mediante `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`, y después inicia NestJS. Nunca promueve un USER existente ni ejecuta el seed completo. Azure conserva la base y solo admite los rangos salientes del backend Render. Ver `docs/RENDER_DEPLOY.md` y `docs/DEFENSA.md`.

## URLs de producción esperadas

- Web: `https://maneja-de-una-web-mdu.onrender.com`
- API health: `https://maneja-de-una-api-mdu.onrender.com/api/v2/health`
- Swagger: `https://maneja-de-una-api-mdu.onrender.com/swagger`
- Swagger Autos: `https://maneja-de-una-api-mdu.onrender.com/swagger/autos`

## Limitaciones y trabajo futuro

Los pagos son exclusivamente simulados y las imágenes son ilustrativas. No existe integración bancaria ni validación de identidad civil. Actualmente no se usa GraphQL, gRPC, SOAP, microservicios, API Gateway, Kafka, RabbitMQ ni WebSockets; solo se evaluarían en una evolución justificada por escala o integración.
