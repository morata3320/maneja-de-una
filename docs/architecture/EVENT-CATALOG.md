# Catálogo de eventos de migración

## Estado actual

El único bus implementado en el repositorio es un adaptador RabbitMQ interno para inventario. El exchange `booking.events` de tipo `topic`, durable, y la routing key `stock.updated` son reales en `InventoryRabbitMqClient`; el cliente exige AMQPS y confirmación del broker. El relay se apoya en `inventory_stock_outbox` y usa reintentos. El consumo de Booking no forma parte de este repositorio.

`webhook_outbox` es otra outbox local para webhooks HTTP. `booking_checkin_notifications` es una cola persistida de notificaciones HTTP de check-in, con estados `PENDING`, `SENDING`, `ACKNOWLEDGED`.

## Envelope estándar propuesto

Todos los nuevos eventos internos deben usar una envoltura versionada:

```json
{
  "event_id": "uuid",
  "event_type": "reservation.confirmed.v1",
  "occurred_at": "2026-11-28T00:00:00.000Z",
  "producer": "reservas",
  "correlation_id": "string",
  "causation_id": "uuid-or-null",
  "schema_version": 1,
  "data": {}
}
```

`event_id` permite deduplicación del consumidor. No incluir secretos, contraseñas, tokens ni datos de pago completos.

## Eventos reales y propuestos

| Evento | Estado | Productor actual/futuro | Consumidores | Payload/semántica |
|---|---|---|---|---|
| `stock.updated` | **Real** | relay de inventario | Booking Central (externo, no verificable aquí) | `service_id`, `item_id`, `available_units`, `date`, `time_slot`, `timestamp`, `slot_id` |
| Webhook de orden | **Real, nombre depende de flujo** | `OrdersService` / `AutosV2Service` | suscriptores HTTP | `webhook_outbox.data`; entrega con intentos |
| Check-in Booking | **Real HTTP, no evento de bus** | `BookingCheckinService` | Booking Central | POST V1/V3, idempotency key por código, ACK obligatorio |
| `client.upserted.v1` | **Implementado en piloto** | `customers-service` | reservas, BFF | cliente normalizado, versión y envelope JSON Schema; aún sin consumidor extraído |
| `catalog.vehicle-published.v1` | Propuesto | catálogo/publicaciones | búsquedas, disponibilidad | vehículo y versión de catálogo |
| `availability.slot-updated.v1` | Propuesto | disponibilidad | búsquedas, reservas, Booking adapter | unidad, rango/slot, disponibilidad, versión |
| `reservation.requested.v1` | Propuesto | reservas | disponibilidad, pagos | solicitud idempotente y contexto |
| `reservation.confirmed.v1` | Propuesto | reservas | disponibilidad, pagos, notificaciones, webhooks | PNR, vehículo, cliente, periodo, snapshot |
| `reservation.cancelled.v1` | Propuesto | reservas | pagos, disponibilidad, notificaciones, webhooks | razón, PNR, periodo, compensación requerida |
| `rental.delivered.v1` | Propuesto | reservas/alquiler | disponibilidad, notificaciones, webhooks | orden, unidad, operador, timestamp |
| `rental.returned.v1` | Propuesto | reservas/alquiler | disponibilidad, catálogo mantenimiento, webhooks | kilometraje, combustible, cooldown hasta |
| `payment.authorized.v1` | Propuesto | pagos | reservas | referencia no sensible |
| `payment.refund-requested.v1` | Propuesto | reservas | pagos | referencia original, motivo |
| `payment.refunded.v1` | Propuesto | pagos | reservas, webhooks | referencia de compensación |
| `booking.checkin.acknowledged.v1` | Propuesto | notificaciones | reservas, auditoría | ACK, voucher opcional, orden externa |

## Productores/consumidores y garantías

| Flujo | Consistencia objetivo | Compensación | Idempotencia |
|---|---|---|---|
| Crear reserva | Saga orquestada; confirmación tras disponibilidad/pago | liberar hold, anular pago si falla | clave de cliente/operación + hash de request |
| Cancelar reserva | Saga; cancelación local y refund asíncrono | reintentar refund, no reactivar sin política explícita | orden + operation + idempotency key |
| Entrega + Booking | Entrega local durable; notificación eventual | reintento, nunca repetir entrega física | PNR/orden como clave de notificación |
| Devolución + cooldown | Evento de retorno produce bloqueo temporal | reintento de read model | `order_id` único para cooldown |
| Stock Booking | Outbox + confirm broker | reintento exponencial | `service_id:item_id:timestamp` |

## Reglas del bus

1. Productor escribe cambio de dominio y outbox en la misma transacción local.
2. Relay publica al menos una vez; consumidores deben ser idempotentes.
3. ACK del broker significa persistencia en broker, no procesamiento por Booking.
4. Usar DLQ, TTL, alertas y replay auditable antes de operar a escala.
5. Versionar por evento, no mutar esquemas existentes in situ.

## Extracción incremental: eventos comerciales

| Evento | Productor | Consumidor de negocio | Efecto persistente |
|---|---|---|---|
| `catalog.vehicle-changed.v1` | Catalog | Search (`search.projection.v1`) | Proyección por vehículo, versión creciente |
| `catalog.reference-changed.v1` | Catalog | Search | Proyección de marca/modelo/categoría |
| `listing.changed.v1` | Listings | Search | Proyección de precio y visibilidad por vehículo |

Exchange `maneja.domain.events`, ACK tras commit de inbox y proyección, mensajes inválidos a `search.projection.dlq` vía `maneja.dlx`. Código preparado; prueba real CI pendiente. Retries diferidos de consumidor y proyección de disponibilidad pendientes.

## Saga interna incremental

`reservations.saga.v1` (quorum, ACK manual tras commit, inbox, reentrega acotada y DLQ) consume `reservation.requested.v1`, `reservation.payment-requested.v1`, `reservation.cancellation-requested.v1`, `reservation.refund-requested.v1`. El orquestador usa comandos HTTP internos autenticados a Availability y Payments con operaciones idempotentes. Los resultados se registran en la saga y outbox locales; los pagos emiten `payment.authorized.v1` y `payment.refunded.v1`. La reserva no se cobra al crearla; espera una solicitud explícita. Cancelar libera el inventario y, si existe autorización, solicita reembolso antes de finalizar. Un timeout no se interpreta como rechazo definitivo. `reservation.lifecycle.pending` retiene resultados para integración futura de notificaciones/webhooks; no se declara consumo de negocio. Contratos públicos y recuperación operativa de DLQ pendientes.

## Notificaciones y Webhooks

`notifications.lifecycle.v1` consume confirmación/cancelación/rechazo y persiste registro e inbox. Check-in usa cola local por orden y ACK real de Booking solamente cuando se habilita con URL HTTPS explícita. `webhooks.lifecycle.v1` consume confirmación/cancelación y cambios de depósito; traduce a CAR_ORDER_CONFIRMED/CAR_ORDER_CANCELLED/DEPOT_UPDATE. Los eventos de reserva requieren owner_id explícito del productor confiable; si falta se registran como no enrutados. Ambos consumidores tienen colas quorum con reentrega acotada y DLQ. El relay HTTP conserva HMAC SHA-256 y cifrado AES-GCM de secretos. No se declara entrega externa ni ACK real verificado.
