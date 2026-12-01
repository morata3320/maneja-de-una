# Contrato real consumido por `mobile_flutter`

Base: `https://maneja-de-una-autos-api.azurewebsites.net` (configurable mediante `--dart-define=API_URL=...`).

| Función | Método y ruta real | Entrada | Respuesta utilizada |
|---|---|---|---|
| Catálogo y disponibilidad por periodo | `GET /api/v2/vehicles` | `startDate`, `endDate` opcionales y filtros del catálogo | `{ data: Vehicle[] }`; el cliente también tolera `items`, `results` y `content` |
| Detalle/disponibilidad de un vehículo | `GET /api/v2/vehicles/{id}` | `startDate`, `endDate` | objeto `VehicleStockDto`, incluyendo `stockAvailable` cuando la API lo informa |
| Inicio de sesión | `POST /api/v2/auth/login` | `{ email, password }` | `{ accessToken, user }` |
| Crear reserva individual | `POST /api/v2/reservations` | `{ vehicleId, startDate, endDate, startTime, endTime }`; `Authorization: Bearer`, `Idempotency-Key` UUIDv4 | reserva con `id`, `pnr`/`locator` y estado |
| Mis reservas | `GET /api/v2/reservations/my` | `Authorization: Bearer` | lista o envoltorio de reservas |
| Cancelar reserva | `POST /api/v2/reservations/{id}/cancel` | `Authorization: Bearer`, `Idempotency-Key` UUIDv4 | reserva/estado actualizado |

Las rutas fueron verificadas por lectura de `apps/api/src/v2/v2.controller.ts` y sus DTOs. La aplicación no usa rutas inventadas ni rutas de administración.
