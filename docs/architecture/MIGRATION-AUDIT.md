# Auditoría de migración: MANEJA DE UNA

**Fecha:** 2026-11-28 (America/Guayaquil)
**Alcance:** auditoría estática y pruebas locales seguras. No se modificaron componentes funcionales, datos ni infraestructura.

## Dictamen

El repositorio ejecuta un **monolito modular NestJS**: un único `AppModule`, un único proceso Node (`apps/api/src/main.ts`) y una sola configuración TypeORM/PostgreSQL. No existen trece procesos, repositorios, bases de datos ni despliegues independientes. Los módulos internos y adaptadores actuales son candidatos de extracción, no microservicios.

La aplicación tiene 107 operaciones HTTP declaradas en 10 controladores, cinco migraciones y 29 tablas creadas por migración. El frontend es una única SPA Vite/React. La infraestructura declarativa solo describe Render y Azure/App Service se usa como despliegue existente; no existe configuración de Kong, GraphQL BFF, Jaeger, Prometheus, Grafana ni un ESB/SOAP.

## Evidencia de la estructura actual

| Área | Evidencia | Estado |
|---|---|---|
| Proceso API | `apps/api/src/main.ts`, `AppModule` | Un proceso NestJS |
| Persistencia | `DatabaseModule`, `database.config.ts`, TypeORM | Una conexión PostgreSQL compartida |
| Frontend | `apps/web` React/Vite | Una SPA, sin BFF |
| CI | `.github/workflows/ci.yml` | CI de monolito; PostgreSQL de prueba único |
| Despliegue declarado | `render.yaml` | Servicios Render, no 13 servicios |
| API contractual | `contracts/autos-openapi.yaml` | 15 operaciones canónicas, 26 schemas |
| Observabilidad | búsquedas de repositorio | No hay SDK/configuración OTel, Jaeger, Prometheus o Grafana |
| Gateway | búsquedas de repositorio | Kong inexistente |
| GraphQL / SOAP / ESB | búsquedas de repositorio | Inexistentes |

## Módulos y capacidades detectadas

| Módulo/capacidad actual | Archivos principales | Estado para extracción |
|---|---|---|
| Usuarios y auth | `auth`, `users`, `v2/v2.service.ts` | Real, mezclado con administración V2 |
| Clientes Booking | `integrations/booking/booking-clients.*` | Real, tabla propia y FK desde `orders` |
| Catálogo | `vehicles`, `brands`, `models`, `categories`, `locations`, `admin`, `v2` | Real, altamente acoplado a SQL compartido |
| Proveedores/sucursales | `suppliers`, `depots`, `locations` dentro de V2/admin | Real, no es servicio separado |
| Búsqueda/disponibilidad | `catalog.service`, `autos-v2.service`, `orders.service` | Real, consulta directa de catálogo y órdenes |
| Reservas y alquiler | `orders`, `rentals`, `autos-v2`, `autos-v3`, `v2` | Real, transacciones locales con locks |
| Pagos | `payments`, reembolso simulado | Parcial: persistencia local, no pasarela externa |
| Favoritos | `favorites` | Real, simple |
| Webhooks | `webhook_*`, `webhooks.service` | Real, outbox local con reintentos |
| Inventario Booking | `inventory/*` | Real como adaptador local; relay desactivable por configuración |
| Check-in Booking | `booking-checkin.*` | Real como adaptador HTTP local; ACK persistido |

## Contratos y versiones

| Superficie | Estado | Notas |
|---|---|---|
| `/api/v1/*` | Real | Prefijo global de API interna |
| `/autos/v1/*` | Real | Contrato Autos externo; 15 operaciones OpenAPI |
| `/api/v2/*` | Real | API administrativa/web y compatibilidad |
| `/api/v3/autos/*` | Real | Fachada de compatibilidad para Booking basada en el servicio V2 |
| `/api/v3/clientes` | Real | Service Merge de clientes Booking |
| V3.1 | Parcialmente materializada | Migración de clientes/check-in, no un runtime o versión aislada |
| Swagger | Real | `/swagger` y `/swagger/autos` configurados |

`npm run test:contract` verificó el contrato actual: SHA-256 `7ef0fd17b82e2fa24e7efb170f2ec833f905e071b1017cc0bf2741393593ed5b`, 15 operaciones y 26 schemas.

## Integración Booking verificada por código

### Reservas, clientes e idempotencia

- `POST /api/v3/autos/orders/create` y `POST /api/v3/autos/reservas` requieren `Idempotency-Key` UUID v4 y usan `idempotency_records` dentro de la transacción.
- `BookingClientsService` serializa la creación/búsqueda por email e identificación mediante advisory locks; `orders.client_id` referencia `booking_clients`.
- Las rutas V3 siguen siendo controladores del mismo proceso y la misma base que V2; no son servicios externos.

### Disponibilidad y fechas

- La disponibilidad usa intervalos semiabiertos mediante `starts_at < requestedEnd` y fin bloqueante `> requestedStart`.
- Reservas `CANCELLED` no bloquean. Entregas (`delivered_at` sin `returned_at`) permanecen bloqueadas hasta devolución real.
- `vehicle_cooldowns` bloquea solo rangos superpuestos. La devolución crea un cooldown de dos horas.
- `ecuador-date-time.ts` convierte fecha/hora local con `America/Guayaquil`; evita la interpretación accidental de `YYYY-MM-DD` como UTC medianoche.

### Check-in / ACK externo

- La entrega local prepara `booking_checkin_notifications` en la transacción; la notificación se intenta después sin revertir la entrega local.
- `BookingCheckinClient` soporta el destino V3 `/reservas/{codigo}/checkin` y variantes V1 `/autos/orders/{codigo}/checkin[-entrega]` según configuración.
- Exige HTTPS, `X-API-Key`, `X-Correlation-Id`, `Idempotency-Key`, HTTP exitoso y `acknowledged: true` con `CONFIRMADO_ASISTIDO`; el ACK y el voucher se persisten.

### Stock y RabbitMQ

- `inventory_stock_outbox` implementa outbox local con `FOR UPDATE SKIP LOCKED`, contador de intentos y ACK.
- El cliente RabbitMQ exige `amqps:`, declara `booking.events` como `topic` durable y publica `stock.updated` persistente a un confirm channel.
- El publisher devuelve confirmación de broker, **no** prueba por sí mismo que Booking consumió el mensaje. El consumidor de Booking no está en este repositorio.

## Transacciones, joins y acoplamientos que bloquean una extracción directa

| Caso | Implementación actual | Implicación de migración |
|---|---|---|
| Crear orden | `vehicles`, `booking_clients`, `orders`, historial, outbox e idempotencia en una transacción | Saga Reserva + Cliente + Disponibilidad; outbox por servicio |
| Disponibilidad | joins de `vehicles`, marcas, modelo, categoría, ubicación, órdenes, holds y cooldown | Read model/materialización de disponibilidad; no join remoto por solicitud |
| Entrega | orden, vehículo, inspección, cliente y notificación | Saga de entrega; evento `rental.delivered` y handler de notificación |
| Devolución | orden, vehículo, inspección, cooldown, mantenimiento e inventario | Servicio de alquiler dueño de estado; evento de cooldown/inventario |
| Cancelación | orden, vehículo, disponibilidad, reembolso y outbox | Saga de cancelación con compensación de pago |
| Administración | CRUD genérico V2 sobre múltiples tablas | Debe dividirse; no migrar el endpoint genérico sin políticas de ownership |

## Pruebas ejecutadas durante esta auditoría

| Ejecución | Resultado | Límites |
|---|---|---|
| 18 suites backend focalizadas | PASS: 147 pruebas | Mocks/DB simulada; no modifica producción |
| `npm run test:contract` | PASS: 5/5 | Contrato estático |
| Lint API | PASS con 7 advertencias existentes de métodos no enlazados en specs | Sin error de lint |
| `VehicleDetail.test.ts` | PASS: 1/1 | Confirma fechas futuras Ecuador en la SPA |
| Vitest web completo | No concluido en el límite de 30 s de la consola | No se declara PASS en esta auditoría |

No se corrieron E2E que crean/eliminan una BD temporal ni operaciones reales contra Booking/RabbitMQ. Eso está prohibido por el alcance seguro de esta fase.

## Riesgos y bloqueadores

1. **Propiedad compartida de PostgreSQL:** los módulos acceden a las mismas tablas y hacen joins/transacciones cruzadas.
2. **Contratos duplicados:** V1, V2 y V3 comparten servicios internos; extraer uno sin una capa anti-corrupción puede romper compatibilidad.
3. **Seguridad distribuida inexistente:** hoy hay guards locales/JWT/API key, no validación central en Kong ni propagación de identidad servicio-a-servicio.
4. **Observabilidad inexistente:** faltan trazas distribuidas, métricas y correlación transversal fuera de los headers y tablas existentes.
5. **Pagos simulados:** no hay integración externa de pago que permita validar una Saga real con compensación financiera.
6. **Booking es externo:** ACK de broker, HTTP ACK y consumo final son evidencias distintas; la última requiere colaboración de Booking Central.

Consulte también [SERVICE-OWNERSHIP.md](SERVICE-OWNERSHIP.md), [EVENT-CATALOG.md](EVENT-CATALOG.md) y [MIGRATION-PLAN.md](MIGRATION-PLAN.md).
