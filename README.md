# Maneja de Una — integración operativa y defensa RDA3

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
