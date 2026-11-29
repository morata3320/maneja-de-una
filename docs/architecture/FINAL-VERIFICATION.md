# Verificación final de migración — estado incremental

**No es una certificación final.** Actualizado 2026-11-28.

| Indicador | Evidencia actual |
|---|---|
| Servicios reales extraídos | 3/13: `customers-service`, `users-service`, `suppliers-service` |
| Runtimes integrados ejecutados | 0; Docker Desktop no inició en esta estación |
| Endpoints migrados de 107 | 9 rutas operativas preparadas: Clientes GET/POST, Auth register/login/me y Suppliers list/get/create/update; aún no cortadas desde producción |
| Tablas migradas de 29 | 0 tablas productivas; esquema aislado `customers` preparado |
| Eventos reales implementados | `client.upserted.v1` con outbox y publisher confirm; no publicado contra broker local aún |
| Consumidores de negocio reales | 0; no se confunde la futura prueba con consumidor de negocio |
| Pruebas ejecutadas | customers build/lint + 2 unitarias PASS; users build/lint PASS; suppliers build/lint PASS |
| Pruebas pendientes | users/suppliers unitarias e integración; Docker Compose, Postgres/RabbitMQ/Kong, outbox Suppliers, backfill, consumidores, equivalencia y 10 servicios |
| Checkpoint | `153640f` |
| Dependencia final del monolito | Sí: 105 operaciones permanecen en `apps/api` |

El socket `npipe://./pipe/dockerDesktopLinuxEngine` devuelve acceso denegado y Docker Desktop no mantiene proceso activo tras el intento de inicio. No se eliminaron volúmenes ni se realizaron cambios en Azure, Render o Booking.
