# Contrato real consumido por `mobile_flutter`

Base: `https://maneja-de-una-autos-api.azurewebsites.net` (configurable mediante `--dart-define=API_URL=...`).

| Función | Método y ruta real | Entrada | Respuesta utilizada |
|---|---|---|---|
| Catálogo y disponibilidad por periodo | `GET /api/v2/vehicles` | Filtros opcionales: `search`, `brand`, `model`, `category`, `transmission`, `fuelType`, `location`, `supplier`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `sort` | `{ data: VehicleStockDto[] }`; el cliente además tolera `items`, `results` y `content` |
| Detalle/disponibilidad de un vehículo | `GET /api/v2/vehicles/{id}` | `startDate`, `endDate` opcionales (`YYYY-MM-DD`) | `VehicleStockDto`, con `quantity`, `stockTotal`, `stockAvailable` |
| Inicio de sesión | `POST /api/v2/auth/login` | `LoginV2Dto`: `{ email, password }` | HTTP 200: `{ accessToken, user }` |
| Restaurar sesión del token | `GET /api/v2/auth/me` | `Authorization: Bearer <JWT>` | usuario autenticado; disponible en contrato, no se usa para alterar sesión local |
| Crear reserva individual | `POST /api/v2/reservations` | `ReservationDto`: `{ vehicleId(UUID), startDate, endDate, startTime?(HH:mm), endTime?(HH:mm), pickupDepotId?, pickupLocation?, dropoffLocation?, extras?, driver? }`; Bearer e `Idempotency-Key` | objeto de reserva con identificador/código y estado |
| Mis reservas | `GET /api/v2/reservations/my` | Bearer; query de paginación opcional | lista o envoltorio de reservas del JWT |
| Cancelar reserva | `POST /api/v2/reservations/{id}/cancel` | Bearer e `Idempotency-Key`; el contrato no define body | HTTP 200, reserva/estado actualizado |

Las rutas y DTOs fueron verificados por lectura de `apps/api/src/v2/v2.controller.ts` y `apps/api/src/v2/dto.ts`. La aplicación no usa rutas inventadas ni rutas de administración.
