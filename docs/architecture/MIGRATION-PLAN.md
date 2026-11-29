# Plan incremental Strangler Fig: monolito a 13 servicios

## Principios no negociables

- No cortar el monolito de golpe ni cambiar los contratos publicados V1/V2/V3/V3.1.
- No compartir tablas entre servicios una vez extraído un dominio.
- Mantener IDs UUID, PNR/locator, cabeceras `X-Correlation-Id`, `X-API-Key` e `Idempotency-Key`.
- Cada extracción se valida con shadow traffic/read-only, reconciliación y rollback.
- El monolito queda temporalmente como fachada/compatibilidad; al final se retira tras migrar cada ruta y tabla.

## Fase 0 — Fundaciones (sin extracción de dominio)

1. Crear repositorio/paquete de infraestructura para Kong, RabbitMQ, OpenTelemetry Collector, Jaeger, Prometheus, Grafana y secretos por entorno.
2. Definir JWT/OAuth de servicio, mTLS donde aplique, scopes y rotación de claves. Kong valida autenticación, rate limits, CORS y correlation ID.
3. Establecer envelope del [catálogo de eventos](EVENT-CATALOG.md), schema registry/versionado, DLQ y trazabilidad.
4. Añadir instrumentación OTel a monolito y adaptadores; publicar métricas RED, outbox lag y fallos de Saga.
5. Crear GraphQL BFF únicamente para la SPA; el BFF nunca accede a bases de datos de dominio.

**Bloqueador:** hoy ninguno de estos componentes está configurado en el repositorio.

## Fase 1 — Servicios de bajo acoplamiento

1. **Usuarios:** extraer auth/usuarios, conservar endpoints V2 detrás de Kong/BFF; emitir `user.*`.
2. **Favoritos:** mover `favorites`; consumir identidad/catálogo por ID y cache.
3. **Proveedores, sucursales y clientes:** extraer propietarios de `suppliers`, `depots/locations` y `booking_clients` respectivamente. Mantener adaptador de clientes V3.
4. **Webhooks:** extraer suscripciones, outbox y workers HTTP. Los demás servicios publican integration events.

**Criterio de salida:** migraciones propias, no acceso directo a tablas del monolito, shadow read reconciliado y contratos externos sin cambios.

## Fase 2 — Catálogo, publicaciones y búsqueda

1. Separar **Catálogo**: marcas, modelos, categorías y atributos estáticos de vehículos.
2. Crear **Publicaciones** como dueño de visibilidad comercial y precio publicado; hoy no existe como dominio separado.
3. Crear **Búsquedas** con read model de catálogo/publicaciones/disponibilidad, `search_contexts` y holds.
4. Implementar cache/versionado; evitar joins remotos por cada búsqueda.

**Strangler:** Kong enruta lecturas progresivamente a BFF/Búsquedas. El monolito queda como fallback canary hasta alcanzar equivalencia de resultados.

## Fase 3 — Disponibilidad y reservas

1. Extraer **Disponibilidad** como dueño de slots, unidades físicas, cooldown y proyección de ocupación.
2. Extraer **Reservas** como dueño de `orders`, historial, inspecciones y lifecycle de alquiler.
3. Implementar Saga `reservation.requested → availability.reserved → payment.authorized → reservation.confirmed`; compensar hold y pago ante fallos.
4. Migrar entrega/devolución: `rental.delivered`, `rental.returned`, creación de cooldown e inventario como eventos.
5. Ejecutar dual write temporal desde monolito con reconciliación, luego invertir la fuente de verdad por endpoint.

**Riesgo principal:** hoy el flujo depende de locks PostgreSQL y transacciones con joins. La Saga debe reemplazarlo sin perder exclusión de unidad física.

## Fase 4 — Pagos y notificaciones

1. Extraer **Pagos**, reemplazando el pago/reembolso simulado por un anti-corruption layer hacia la pasarela aprobada.
2. Extraer **Notificaciones**: `booking_checkin_notifications`, reintentos, ACK y voucher.
3. Integrar adaptador Booking Central: REST para check-in, RabbitMQ/REST/gRPC para stock según contrato. El adaptador es consumidor/productor, no dueño de reservas.

**Criterio de salida:** compensaciones auditables, ACK externo persistido y una prueba de recuperación de relay por evento.

## Fase 5 — Retiro del monolito

1. Kong pasa cada ruta a su servicio dueño; el BFF sustituye agregación frontend.
2. Retirar dual writes una vez conciliados datos y migradas dependencias.
3. Congelar y decomisionar tablas/módulos monolíticos por dominio, con backup y periodo de retención aprobado.
4. Retirar el runtime `apps/api` solo después de que no atienda rutas ni procese outbox.

## Mapa de despliegue objetivo

```text
SPA React ── GraphQL BFF ── Kong ─┬─ usuarios / clientes / favoritos
                                  ├─ catálogo / publicaciones / búsquedas
                                  ├─ disponibilidad / reservas / pagos
                                  └─ notificaciones / webhooks / Booking adapter

Servicios ── PostgreSQL por servicio
          ── RabbitMQ (integration events)
          ── OTel Collector → Jaeger / Prometheus → Grafana
```

## Plan de pruebas y rollback por extracción

| Paso | Validación | Rollback |
|---|---|---|
| Nueva ruta Kong | contratos, auth, cabeceras, canary | peso 0 hacia servicio nuevo |
| Migración de datos | conteo, checksums, IDs, integridad | fuente de verdad sigue monolito hasta corte |
| Dual write | outbox/reconciliación y alertas | detener writer nuevo; re-procesar outbox |
| Saga | fallos inyectados y compensación | comandos compensatorios idempotentes |
| Booking adapter | HTTP ACK y consumo stock confirmado por socio | mantener notificación/outbox pendiente, no repetir efecto físico |

## Dependencias obligatorias antes de empezar extracción

1. Decisión de plataforma de despliegue y presupuesto para 13 runtimes, brokers y observabilidad.
2. Propiedad de contratos y política formal de compatibilidad/versionado.
3. Entorno de integración con Booking que permita pruebas no productivas y pruebas de consumo real.
4. Base de datos por servicio y estrategia de migración/reconciliación aprobada.
5. Runbooks de incidentes, DLQ, replay, rotación de secretos y rollback.
