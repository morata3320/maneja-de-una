# Matriz de certificación funcional RDA3

Fecha de verificación: 2026-11-30. Base configurada: `https://maneja-de-una-autos-api.azurewebsites.net`.

| Requisito | Estado | Evidencia |
|---|---|---|
| Rutas, DTOs y respuestas reales | PASS | `ENDPOINTS.md`, contrastado con `apps/api/src/v2/v2.controller.ts` y `dto.ts` en solo lectura. |
| Catálogo Azure en APK release | PASS | APK instalado en `emulator-5554`; árbol de accesibilidad mostró RAV4, Mazda 3, Accent, precios y estado `AVAILABLE`. |
| Autenticación JWT y persistencia de sesión | PASS (código) / PENDIENTE (sesión real) | Login usa `POST /api/v2/auth/login`, Bearer y `SharedPreferences`; no se introdujeron credenciales de prueba. |
| Detalle y disponibilidad por rango | PASS (código) / PENDIENTE (flujo manual) | Consulta `GET /api/v2/vehicles/{id}?startDate&endDate`, usa `stockAvailable` y timestamps de cooldown. |
| Fechas, horas, días y tarifa | PASS | Validación de devolución posterior; total por días y precio real. Recargos: BLOQUEADO, la API consumida no los expone. |
| Reserva atómica, UUID e idempotencia | PASS (prueba aislada) / PENDIENTE (Azure) | Una clave por intención, 45 s y doble clic bloqueado; no se hizo POST productivo. |
| Voucher QR | PASS (código) / PENDIENTE (Azure) | Usa PNR/locator/id devuelto, sin valores inventados. |
| Mis reservas y cancelación ≥24 h | PASS (prueba aislada) / PENDIENTE (Azure) | Estados cancelado/asistido bloquean el botón; no se hizo cancelación productiva. |
| Pull-to-refresh, sondeo y anti-stale | PASS | Sondeo 12 s, cancelación en `dispose`, control de epoch probado. |
| Errores, timeout y estados vacíos | PASS | Pruebas aisladas para ProblemDetails, timeout; UI con error/vacío/reintento. |
| Secretos privados en APK | PASS | Búsqueda estática: solo input de contraseña; no hay claves, tokens ni variables privadas embebidas. |
| INTERNET en release | PASS | `android/app/src/main/AndroidManifest.xml`. |
