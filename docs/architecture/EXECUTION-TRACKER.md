# Ejecución continua de migración

Rama: migration-distributed-foundation. No modificar producción ni main.

| Dominio | Estado de código remoto | Pendiente verificable |
|---|---|---|
| Customers | Runtime existente, Compose/Kong | Equivalencia y backfill, test real RabbitMQ |
| Users | Login/register/me alineados con V2, validación JWT y rol vigente | CRUD de usuarios, RS256, migración de sesiones y datos |
| Suppliers | Runtime, relay, autorización, Compose/Kong | Equivalencia CRUD V2, pruebas, garantías de entrega |
| Branches | CRUD V2 de locations/depots/depot-scores, auth, outbox, relay | V1, reglas y datos históricos, consumidores, CI |
| Favorites | V1 y V2 separados, identidad remota y validación de catálogo | Equivalencia de campos y pruebas integradas |
| Catalog | CRUD de referencias V2, paginación, metadata interna, outbox versionado | Stock, ciclo de vida, filtros logísticos/temporales, backfill y pruebas |
| Listings | Runtime, validación remota de vehículos, publicación/precio/visibilidad, outbox, Compose/Kong | Backfill y pruebas, política de precio propietario |
| Search | Runtime, inbox, proyecciones persistentes de Catálogo y Publicaciones, DLQ y endpoint comercial | Disponibilidad, búsqueda Autos V1, holds por contrato, retries y backfill |
| Availability | Bloqueo transaccional, entrega, cooldown, Compose interno | holds, mantenimiento, inventario Booking, mensajería, integración |
| Reservations | Código inicial | Idempotencia, contratos públicos, Saga persistente, eventos, datos |
| Payments | Código inicial | Idempotencia, pagos V2, compensación, eventos, datos |
| Notifications | No implementado | Check-in, ACK, consumidor |
| Webhooks | No implementado | Suscripciones, consumidor, entrega, retries |
| Kong/RabbitMQ | Perfil parcial de integración (9 servicios, 8 detrás de Kong) | Ejecutar CI, colas de negocio, permisos, rutas restantes |
| GraphQL/gRPC/SOAP/ESB | Pendiente | Implementación real |
| Observabilidad/seguridad/interoperabilidad | Pendiente parcial | Completar requisitos y pruebas |
| Backfill/reconciliación | Pendiente | Datos productivos intactos |

Siguiente tarea: completar Saga Reservations/Availability/Payments con consumidores persistentes, idempotencia y compensaciones; luego Notifications/Webhooks y contratos públicos. Search comercial no certifica stock ni reemplaza /autos/v1/search. No publicar rutas internas de inventario por Kong. CI preparada, ejecución aún sin evidencia verificada. Los lockfiles de paquetes con dependencias añadidas deberán regenerarse y verificarse antes de uso de npm ci.
