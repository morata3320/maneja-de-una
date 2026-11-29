# Inventario de operaciones originales

Se extrajeron 107 declaraciones HTTP de diez archivos fuente (incluyen múltiples clases en V2). La auditoría histórica informó 107; el recuento coincide. No se expanden los recursos dinámicos ni Swagger. Ninguna fila tiene certificación de runtime. No confundir code-present con equivalencia completa. 

| Estado | Declaraciones |
|---|---:|
| code-present | 24 |
| pending-admin | 7 |
| blocked-delete | 1 |
| partial-temporal-logistics | 2 |
| pending-lifecycle | 4 |
| partial-dynamic-resources | 6 |
| pending-public | 60 |
| partial-contract | 3 |

| Método | Ruta original | Propietario previsto | Estado estático |
|---|---|---|---|
| POST | `/api/v1/auth/register` | users | code-present |
| POST | `/api/v1/auth/login` | users | code-present |
| GET | `/api/v1/auth/me` | users | code-present |
| GET | `/api/v1/admin/orders` | domain-specific | pending-admin |
| GET | `/api/v1/admin/:resource` | domain-specific | pending-admin |
| GET | `/api/v1/admin/:resource/:id` | domain-specific | pending-admin |
| POST | `/api/v1/admin/:resource` | domain-specific | pending-admin |
| PATCH | `/api/v1/admin/:resource/:id` | domain-specific | pending-admin |
| DELETE | `/api/v1/admin/:resource/:id` | domain-specific | pending-admin |
| GET | `/api/v1/health` | users | code-present |
| GET | `/api/v1/favorites` | favorites | code-present |
| POST | `/api/v1/favorites/:vehicleId` | favorites | code-present |
| DELETE | `/api/v1/favorites/:vehicleId` | favorites | code-present |
| POST | `/api/v2/auth/register` | users | code-present |
| POST | `/api/v2/auth/login` | users | code-present |
| GET | `/api/v2/auth/me` | users | code-present |
| GET | `/api/v2/users` | users | code-present |
| GET | `/api/v2/users/me` | users | code-present |
| PATCH | `/api/v2/users/me` | users | code-present |
| GET | `/api/v2/users/:id` | users | code-present |
| POST | `/api/v2/users` | users | code-present |
| PUT | `/api/v2/users/:id` | users | code-present |
| PATCH | `/api/v2/users/:id/status` | users | code-present |
| PATCH | `/api/v2/users/:id` | users | code-present |
| DELETE | `/api/v2/users/:id` | users | blocked-delete |
| GET | `/api/v2/vehicles` | catalog | partial-temporal-logistics |
| GET | `/api/v2/vehicles/:id` | catalog | partial-temporal-logistics |
| POST | `/api/v2/vehicles` | catalog | pending-lifecycle |
| PUT | `/api/v2/vehicles/:id` | catalog | pending-lifecycle |
| PATCH | `/api/v2/vehicles/:id` | catalog | pending-lifecycle |
| DELETE | `/api/v2/vehicles/:id` | catalog | pending-lifecycle |
| GET | `/api/v2/:resource` | catalog/suppliers/branches | partial-dynamic-resources |
| GET | `/api/v2/:resource/:id` | catalog/suppliers/branches | partial-dynamic-resources |
| POST | `/api/v2/:resource` | catalog/suppliers/branches | partial-dynamic-resources |
| PUT | `/api/v2/:resource/:id` | catalog/suppliers/branches | partial-dynamic-resources |
| PATCH | `/api/v2/:resource/:id` | catalog/suppliers/branches | partial-dynamic-resources |
| DELETE | `/api/v2/:resource/:id` | catalog/suppliers/branches | partial-dynamic-resources |
| GET | `/api/v2/favorites` | favorites | code-present |
| POST | `/api/v2/favorites/:vehicleId` | favorites | code-present |
| DELETE | `/api/v2/favorites/:vehicleId` | favorites | code-present |
| POST | `/api/v2/reservations` | reservations | pending-public |
| GET | `/api/v2/reservations/my` | reservations | pending-public |
| GET | `/api/v2/reservations` | reservations | pending-public |
| GET | `/api/v2/reservations/:id` | reservations | pending-public |
| PATCH | `/api/v2/reservations/:id` | reservations | pending-public |
| POST | `/api/v2/reservations/:id/cancel` | reservations | pending-public |
| POST | `/api/v2/payments/simulate` | payments | pending-public |
| GET | `/api/v2/payments` | payments | pending-public |
| GET | `/api/v2/admin/dashboard` | domain-specific | pending-admin |
| GET | `/api/v2/health` | users | code-present |
| POST | `/autos/v1/search` | integration/domain-specific | pending-public |
| POST | `/autos/v1/depots` | integration/domain-specific | pending-public |
| POST | `/autos/v1/depots/reviews/scores` | integration/domain-specific | pending-public |
| POST | `/autos/v1/details` | integration/domain-specific | pending-public |
| POST | `/autos/v1/suppliers` | integration/domain-specific | pending-public |
| POST | `/autos/v1/constants` | integration/domain-specific | pending-public |
| POST | `/autos/v1/orders/hold` | integration/domain-specific | pending-public |
| POST | `/autos/v1/orders/preview` | integration/domain-specific | pending-public |
| POST | `/autos/v1/orders/create` | integration/domain-specific | pending-public |
| POST | `/autos/v1/orders/:orderId/modify` | integration/domain-specific | pending-public |
| POST | `/autos/v1/webhooks` | webhooks | partial-contract |
| GET | `/autos/v1/orders/:orderId` | integration/domain-specific | pending-public |
| POST | `/autos/v1/orders/:orderId/cancel` | integration/domain-specific | pending-public |
| GET | `/autos/v1/webhooks` | webhooks | partial-contract |
| DELETE | `/autos/v1/webhooks/:id` | webhooks | partial-contract |
| GET | `/api/v2/autos/health` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/promociones/contrato` | integration/domain-specific | pending-public |
| PUT | `/api/v2/autos/promociones/contrato` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/eventos` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/search` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/flota` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/orders` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/orders/create` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/reservas` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/reservas/:id/checkin` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/orders/:id/checkin-entrega` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/orders/:id/checkin-devolucion` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/orders/:orderId` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/orders/:orderId/cancel` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/:id/coberturas` | integration/domain-specific | pending-public |
| GET | `/api/v2/autos/:id` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/:id/devolucion` | integration/domain-specific | pending-public |
| POST | `/api/v2/autos/:id/mantenimiento/registro` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/health` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/search` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/flota` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/promociones/contrato` | integration/domain-specific | pending-public |
| PUT | `/api/v3/autos/promociones/contrato` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/eventos` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/orders` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/orders/create` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/reservas` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/orders/:orderId` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/orders/:orderId/cancel` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/reservas/:id/checkin` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/orders/:id/checkin-entrega` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/orders/:id/checkin-notification/retry` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/orders/:id/checkin-devolucion` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/:id/coberturas` | integration/domain-specific | pending-public |
| GET | `/api/v3/autos/:id` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/:id/devolucion` | integration/domain-specific | pending-public |
| POST | `/api/v3/autos/:id/mantenimiento/registro` | integration/domain-specific | pending-public |
| GET | `/api/v3/health` | integration/domain-specific | pending-public |
| GET | `/api/v3/clientes` | customers | code-present |
| POST | `/api/v3/clientes` | customers | code-present |

Fuente de cada declaración en ROUTE-COVERAGE.json. Los nuevos endpoints no se cuentan como operaciones originales. Siguiente: completar Booking/Autos y reservas/pagos públicos sin cambiar semántica, luego catálogo con stock y administración.
