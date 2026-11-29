# Ejecución continua de migración

Estados: `IMPLEMENTADO`, `COMPILADO`, `PROBADO UNITARIAMENTE`, `INTEGRADO`, `CERTIFICADO`, `PENDING`, `BLOCKED`.

| Tarea | Estado | Evidencia / siguiente acción |
|---|---|---|
| Customers service | IMPLEMENTADO, COMPILADO, PROBADO UNITARIAMENTE | `153640f`; integración Docker PENDING |
| Users service | IMPLEMENTADO, COMPILADO | `95adfae`; añadir pruebas unitarias y transición RS256 |
| Suppliers service | IMPLEMENTADO, COMPILADO | `390a64d`; siguiente: outbox, `supplier.changed.v1`, pruebas y Kong/Compose |
| Branches service | PENDING | Extraer locations, depots y depot_scores |
| Favorites service | PENDING | Extraer favoritos y contratos de identidad/catálogo |
| Catalog/Listings/Search | PENDING | No iniciar hasta completar bloque inicial |
| Availability/Reservations/Payments | PENDING | Requiere eventos y Saga persistente |
| Notifications/Webhooks | PENDING | Requiere consumidores de dominio |
| Kong/RabbitMQ integrados | BLOCKED | Docker/WSL local inaccesible; CI preparado, no ejecutado |
| GraphQL, gRPC, SOAP/ESB | PENDING | Posterior a servicios propietarios |
| Observabilidad/seguridad/interoperabilidad | PENDING | Posterior a runtimes integrados |
| Migración/backfill/reconciliación | PENDING | No ejecutar sobre producción |
