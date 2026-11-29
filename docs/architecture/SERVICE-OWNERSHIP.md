# Propiedad propuesta de servicios y datos

## Estado de referencia

Esta matriz es el **objetivo de extracción**. Actualmente todas las tablas listadas viven en una base PostgreSQL compartida y son accedidas por el monolito NestJS. Ninguna fila implica que ya exista un microservicio independiente.

| Servicio objetivo | Tablas candidatas propietarias | Endpoints actuales a preservar/migrar | Dependencias actuales | Patrón de separación |
|---|---|---|---|---|
| Usuarios | `users` | `/api/v2/auth/*`, `/api/v2/users/*` | pagos, favoritos, órdenes por `owner_id` | Identidad como servicio; publicar `user.*`; sustituir FKs externas por IDs inmutables |
| Clientes | `booking_clients` | `/api/v3/clientes` | `orders.client_id`, check-in | **Piloto extraído:** `customers-service` usa su propia tabla `customers`; requiere backfill/reconciliación antes del corte |
| Proveedores | `suppliers` | recurso genérico V2 `suppliers` | vehículos, depósitos | CRUD propietario; eventos `supplier.changed` |
| Sucursales | `depots`, `depot_scores`, `locations` | recursos V2 de depots/locations y `/autos/v1/depots*` | vehículos, rutas de órdenes | Servicio de red de sucursales; publicar read model de cobertura |
| Catálogo | `brands`, `vehicle_models`, `categories`, `vehicles` (atributos estáticos) | `/api/v2/vehicles`, recursos catálogo, `/autos/v1/details` | proveedor, sucursal, disponibilidad | Catálogo dueño de metadatos; disponibilidad deja de mutar catálogo directamente |
| Publicaciones | actualmente inexistente como tabla/módulo propio | ninguno específico | catálogo | Crear solo en fase posterior; no reutilizar `vehicles` para publicación |
| Búsquedas | `search_contexts`, `holds` | `/autos/v1/search`, hold/preview | catálogo, disponibilidad, precio | Servicio de consulta/hold; materialización de catálogo y disponibilidad |
| Favoritos | `favorites` | `/api/v2/favorites/*`, `/api/v1/favorites/*` | usuarios, vehículos | Servicio pequeño; IDs externos, sin FK física cross-service |
| Disponibilidad | `vehicle_cooldowns`, proyección propia; consume eventos de reserva/devolución | `/api/v3/autos/search`, consultas de inventario | vehículos, órdenes, holds, mantenimiento | Read/write model propio; reserva requiere confirmación/saga |
| Reservas | `orders`, `order_previews`, `reservation_status_history`, `rental_inspections` | `/api/v3/autos/orders*`, `/reservas*`, V1 orders | disponibilidad, clientes, pagos, check-in | Dueño del lifecycle y orquestador Saga |
| Pagos | `payments` | `/api/v2/payments/*` | órdenes, usuarios | Servicio separado; `payment.authorized/refunded` por evento |
| Notificaciones | `booking_checkin_notifications`, una futura outbox de notificaciones | retry check-in; webhook delivery | reservas, clientes, Booking | Worker independiente; idempotencia por orden y destino |
| Webhooks | `webhook_subscriptions`, `webhook_outbox`, `webhook_delivery_attempts` | `/autos/v1/webhooks*` | todos los productores de eventos | Servicio de suscripciones/entrega; consumir integration events |

## Inventario de tablas real (29)

| Grupo actual | Tablas |
|---|---|
| Identidad | `users` |
| Catálogo y geografía | `brands`, `vehicle_models`, `categories`, `locations`, `suppliers`, `depots`, `depot_scores`, `vehicles` |
| Búsqueda/hold | `search_contexts`, `holds`, `order_previews` |
| Alquiler/reserva | `orders`, `reservation_status_history`, `rental_inspections`, `vehicle_cooldowns`, `maintenance_records`, `coverage_plans`, `promotion_agreements` |
| Pagos | `payments` |
| Usuario | `favorites` |
| Idempotencia | `idempotency_records` |
| Webhooks | `webhook_subscriptions`, `webhook_outbox`, `webhook_delivery_attempts` |
| Inventario Booking | `inventory_stock_monotonic`, `inventory_stock_outbox` |
| Booking V3.1 | `booking_clients`, `booking_checkin_notifications` |

## Relaciones críticas actuales

| Relación | PK/FK actual | Regla de negocio afectada | Sustitución propuesta |
|---|---|---|---|
| modelo → marca | `vehicle_models.brand_id → brands.id`, FK compuesta desde vehículo | modelo solo pertenece a su marca | Validación síncrona catálogo; IDs de marca/modelo inmutables |
| vehículo → proveedor/sucursal/ubicación | FKs de `vehicles` hacia `suppliers`, `depots`, `locations` | compatibilidad logística y búsqueda | Snapshot/versionado de catálogo en reserva; read model disponibilidad |
| orden → vehículo | `orders.vehicle_id → vehicles.id` | exclusión temporal, entrega, devolución | Reserva almacena `vehicle_id` y snapshot; disponibilidad confirma/rechaza |
| orden → cliente Booking | `orders.client_id → booking_clients.id` | check-in requiere licencia/identificación | Cliente emite evento/version; reserva guarda ID y snapshot mínimo |
| pago → orden/usuario | `payments.order_id`, `payments.user_id` | cancelación/refund | Pagos conserva referencias lógicas, no FKs remotas |
| cooldown → vehículo/orden | `vehicle_cooldowns.vehicle_id/order_id` | bloqueo por dos horas tras retorno | Disponibilidad consume `rental.returned` con duración explícita |
| notificación → orden/cliente | `booking_checkin_notifications.*` | ACK y reintento seguro | Notificaciones conserva `order_id`/`client_id` como referencias, no FKs |

## Mapa de endpoints y futuro gateway Kong

| Ruta pública actual | Dueño futuro | Política Kong inicial |
|---|---|---|
| `/api/v2/auth/*`, `/api/v2/users/*` | usuarios | JWT, rate limit, CORS, request ID |
| `/api/v3/clientes` | clientes | X-API-Key de socio, idempotencia POST |
| `/api/v2/vehicles*`, marcas/modelos/categorías | catálogo | JWT admin para escritura; caché GET |
| `/api/v3/autos/search`, `/autos/v1/search` | búsquedas + disponibilidad | rate limit, caché corta, correlation ID |
| `/api/v3/autos/orders*`, `/reservas*` | reservas | X-API-Key/JWT según consumidor, idempotencia obligatoria |
| `/api/v2/payments/*` | pagos | JWT, aislamiento PCI/secretos fuera de catálogo |
| `/api/v3/autos/*checkin*`, devolución | reservas + notificaciones | scopes administrativos, idempotencia, auditoría |
| `/autos/v1/webhooks*` | webhooks | OAuth/JWT, SSRF protection, firma de entrega |
| `/graphql` (nuevo) | GraphQL BFF | Solo frontend; no exponer mutaciones de socio sin políticas explícitas |

## Reglas de extracción

1. Un servicio es dueño de sus datos y migraciones; los demás no consultan sus tablas.
2. Mantener UUIDs, PNR/locator, códigos HTTP y contratos publicados durante toda la transición.
3. Ningún join de red en el camino crítico de búsqueda: usar read models/eventos.
4. Reemplazar FKs entre servicios por referencias lógicas, snapshots y validación/saga.
5. Migrar tablas por copia verificable + dual read/dual write temporal, nunca por corte directo sin reconciliación.
