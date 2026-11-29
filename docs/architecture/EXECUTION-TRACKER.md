# Ejecución continua de migración

Rama: migration-distributed-foundation. No modificar producción ni main.

| Dominio | Estado de código remoto | Pendiente verificable |
|---|---|---|
| Customers | Runtime existente, Compose/Kong | Equivalencia y backfill, test real RabbitMQ |
| Users | Login/register/me alineados con V2, validación JWT y rol vigente | CRUD de usuarios, RS256, migración de sesiones y datos |
| Suppliers | Runtime, relay, autorización, Compose/Kong | Equivalencia CRUD V2, pruebas, garantías de entrega |
| Branches | CRUD V2 de locations/depots/depot-scores, auth, outbox, relay | V1, reglas y datos históricos, consumidores, CI |
| Favorites | V1 y V2 separados, identidad remota y validación de catálogo | Equivalencia de campos y pruebas integradas |
| Catalog | Runtime, health, auth en escrituras existentes, Compose/Kong | CRUD completo vehículos/marcas/modelos/categorías, migraciones de atributos y outbox |
| Listings | Código inicial | Validación, seguridad, eventos, Compose, pruebas |
| Search | No implementado | Proyecciones y consultas |
| Availability | Bloqueo transaccional, entrega, cooldown, Compose interno | holds, mantenimiento, inventario Booking, mensajería, integración |
| Reservations | Código inicial | Idempotencia, contratos públicos, Saga persistente, eventos, datos |
| Payments | Código inicial | Idempotencia, pagos V2, compensación, eventos, datos |
| Notifications | No implementado | Check-in, ACK, consumidor |
| Webhooks | No implementado | Suscripciones, consumidor, entrega, retries |
| Kong/RabbitMQ | Perfil parcial de integración (7 servicios, 6 detrás de Kong) | Ejecutar CI, colas de negocio, permisos, rutas restantes |
| GraphQL/gRPC/SOAP/ESB | Pendiente | Implementación real |
| Observabilidad/seguridad/interoperabilidad | Pendiente parcial | Completar requisitos y pruebas |
| Backfill/reconciliación | Pendiente | Datos productivos intactos |

Siguiente tarea: completar contratos de Catalog/Suppliers y construir proyecciones de Search y consumidores persistentes; continuar en paralelo con Saga Reservations/Availability/Payments. No publicar rutas internas de inventario por Kong. CI preparada, ejecución aún sin evidencia verificada. Los lockfiles de paquetes con dependencias añadidas deberán regenerarse y verificarse antes de uso de npm ci.
