# Ejecución continua de migración

Rama: migration-distributed-foundation. No modificar producción ni main.

| Dominio | Estado de código remoto | Pendiente verificable |
|---|---|---|
| Customers | Runtime existente, Compose/Kong | Equivalencia y backfill, test real RabbitMQ |
| Users | Auth V1/V2, RS256, identidad y administración V2, health V1/V2 | Eliminación física bloqueada, rotación RS256, migración de sesiones/datos y CI |
| Suppliers | CRUD V2 paginado, consulta Autos V1 suppliers, soft delete, relay y autorización, Compose/Kong | Pruebas, garantías de entrega y backfill |
| Branches | CRUD V2, consultas Autos V1 depots/scores, auth, outbox, relay | V1, reglas y datos históricos, consumidores, CI |
| Favorites | V1 y V2 separados, identidad remota y validación de catálogo | Equivalencia de campos y pruebas integradas |
| Catalog | CRUD de referencias V2, consultas Autos V1 details/constants, paginación, metadata interna, outbox versionado | Stock, ciclo de vida, filtros logísticos/temporales, backfill y pruebas |
| Listings | Runtime, validación remota de vehículos, publicación/precio/visibilidad, outbox, Compose/Kong | Backfill y pruebas, política de precio propietario |
| Search | Runtime, inbox, proyecciones, búsqueda Autos V1 y contextos/holds por HTTP interno | Mantenimiento/stock integral, equivalencia contractual, retries, backfill y CI |
| Availability | Bloqueo transaccional, entrega, cooldown, holds con TTL/precio, conversión atómica, búsqueda por lote | Preview/create, mantenimiento, stock.updated, CI |
| Reservations | Saga, outbox/inbox, creación/consulta/cancelación web V2, dueño autenticado y validación de sucursal | Modificar fechas, conductor, enriquecimiento de clientes, contratos Booking V1/V3, backfill, CI y DLQ |
| Payments | Simulación V2 coordinada por Saga, listado administrativo, autorización/reembolso y metadatos mínimos | Enriquecimiento de cliente, reconciliación, CI y backfill |
| Notifications | Runtime, inbox de ciclo de vida, worker de check-in, contrato Booking V1/V3 y ACK | Integrar entrega real con evento/orden y validar cliente, migrar datos, probar ACK externo |
| Webhooks | Runtime, rutas V1, scope OAuth2, inbox, suscripciones, HMAC, SSRF, entrega/retries | Equivalencia ProblemDetails, backfill, replay y prueba CI |
| Kong/RabbitMQ | Perfil parcial de integración (13 servicios, 11 detrás de Kong) | Ejecutar CI, colas de negocio, permisos, rutas restantes |
| GraphQL/gRPC/SOAP/ESB | GraphQL BFF de lectura, gRPC CheckInterval, ESB SOAP 1.1/WSDL/XSD y adaptación JSON, Compose/Kong | CI, integración de frontend y operaciones adicionales según contratos; no confirma stock comercial |
| Observabilidad/seguridad/interoperabilidad | OTel, W3C en 7 outboxes/4 consumidores, stack de observabilidad, RS256/JWKS, RBAC/ABAC inicial, perfil TLS/mTLS/AMQPS, HAL/JSON-LD de Catálogo | CI, rotación, ACL por servicio, TLS HTTP/DB interno, auditoría PII y cobertura semántica |
| Backfill/reconciliación | Pendiente | Datos productivos intactos |

Siguiente tarea: ejecutar matriz CI real y reparar builds; inventario de 107 declaraciones confirmado (ROUTE-COVERAGE.md). Completar Booking V3/V3.1, Autos V1, disponibilidad comercial y huecos V2 de Reservas/Pagos, recuperación DLQ, backfill y frontend. Seguridad e interoperabilidad parciales implementadas; no declarar certificación. Verificar CI de los 13 runtimes. No exponer Saga o pagos internos por Kong. Search comercial no certifica stock ni reemplaza /autos/v1/search. No publicar rutas internas de inventario por Kong. CI preparada, ejecución aún sin evidencia verificada. Los lockfiles de paquetes con dependencias añadidas deberán regenerarse y verificarse antes de uso de npm ci.

Siguiente checkpoint: preview Autos V1 en Reservas con lectura de hold desde Availability y contexto Search, cotización y expiración; create con consumo atómico de hold, idempotencia, cliente y referencia de pago externa sin cobrar. Luego Booking V2/V3, entrega/devolución y stock. No habilitar producción.
