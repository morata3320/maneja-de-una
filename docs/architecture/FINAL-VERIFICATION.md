# Verificación incremental (no certificación final)

- Rama remota: migration-distributed-foundation. Base subida: ec9aa673.
- 13/13 dominios contienen código con niveles de implementación distintos.
- Perfil de integración parcial: Customers, Users, Suppliers, Branches, Favorites, Catalog, Listings, Search, Availability, Reservations, Payments, Notifications y Webhooks; Availability, Reservations, Payments y Notifications quedan internos. No equivale a una arquitectura final.
- Se prepararon pruebas HTTP, PostgreSQL, RabbitMQ (consumidor de prueba), autorización, favoritos, concurrencia, entrega y cooldown en GitHub Actions.
- No hay resultado confirmado de esas pruebas ni nueva compilación local. Docker local sigue bloqueado según informes previos; el entorno de este chat no puede clonar por red.
- No se migraron datos productivos, ni se cambiaron Azure, Render, Booking o main.
- Cobertura de las 107 operaciones, propiedad/migración de 29 tablas, consumidores restantes, Saga, GraphQL, gRPC, SOAP/ESB, observabilidad y seguridad final: pendientes.
- Los eventos de Suppliers, Customers y Branches tienen outbox y relay; confirmación del broker no demuestra consumo de negocio. La gestión de mensajes sin ruta, reconexión, DLQ y permisos por servicio requiere verificación y mejoras.
- Los valores de acceso en Compose son exclusivamente fixtures de integración local, no secretos productivos. El perfil full actual es parcial.

Checkpoints de ChatGPT:
- 2f09b330: compatibilidad de Favorites.
- e824c857: Branches CRUD V2 y eventos, guardias administrativos.
- 0f3b1db8: compatibilidad de autenticación y readiness.
- 346dd9f2: seis dominios en Kong y Compose, smoke test.
- aee02871: reglas de disponibilidad y entrega.

- Search aplica catalog.vehicle-changed.v1, catalog.reference-changed.v1 y listing.changed.v1 con inbox transaccional y versiones. Se añadió prueba integral publicación/precio/despublicación; todavía no ejecutada. El endpoint comercial no declara disponibilidad confirmada.
- ba7ac6a2: CRUD de referencias y outbox de Catálogo.
- 6cd2ccd9: Publicaciones y proyecciones persistentes de Search.

- a719997: autorización y reembolso simulados idempotentes; guard de comandos internos.
- 421e2f3: Saga orquestada por RabbitMQ con pasos persistentes e idempotencia; no inicia pago automático.
- Se preparó prueba de concurrencia, pago y compensación Saga; CI no verificada. Las rutas públicas de reservas/pagos, validación de cliente, entrega coordinada, datos históricos y recuperación de DLQ siguen pendientes. La cola reservation.lifecycle.pending conserva eventos para futuros consumidores; no es un consumidor de negocio.

- 743614e: runtime Notifications con inbox y adaptador Booking extraído, envío deshabilitado en Compose.
- f29f052: runtime Webhooks con JWT/scope, firma y aislamiento por propietario. Eventos sin owner se conservan como no enrutados, nunca se difunden a todos.
- Pruebas de ACK mediante transporte simulado y webhook local firmadas preparadas; no verificadas. No se contactó Booking ni se cambió producción. Falta conectar la entrega real al check-in y certificar compatibilidad del API de webhooks.

- 28e91c2: 13 runtimes en Compose, 9 servicios con rutas Kong. Se añadió comprobación de persistencia de eventos en Notifications; configuración y pruebas pendientes de ejecutar.

- b850706: servidor gRPC de Disponibilidad con consulta real a inventory_blocks, contrato Protobuf y autenticación interna.
- 6bd3b5f: ESB independiente, SOAP 1.1 con WSDL/XSD, parser XML estricto sin DTD, traducción a gRPC.
- 3b1e98d: GraphQL BFF de lectura (catálogo, búsqueda, perfil, favoritos e intervalos), límites de consulta y autenticación de operaciones privadas.
- Dos componentes de integración añadidos a Compose y Kong, sin bases de datos ni dependencia de apps/api. Prueba cruzada preparada; CI no verificada. CheckInterval informa bloqueo persistido, no stock comercial garantizado. mTLS requiere certificados configurados en producción; fixtures locales no son configuración productiva.

- 6ebe23a / 829615d: SDK OpenTelemetry en 15 runtimes y preload común. Overlay de observabilidad con Collector, Jaeger, Prometheus, Grafana y ELK, perfil local opcional. Sin prueba de ejecución; propagación persistente AMQP aún pendiente. Logs HTTP best effort; no afirmar centralización de todos los logs ni seguridad productiva.

- f30fb30: overlay de observabilidad, configuración de herramientas y dashboard.
- 712ccb6 / 3cf3440: propagación W3C persistida en siete outboxes, spans productor/consumidor en cuatro consumidores y relay con mandatory/confirm. Prueba CI de trazabilidad HTTP/AMQP, métricas y logs añadida; no ejecutada ni certificada. La entrada anterior sobre propagación pendiente queda superada por estos commits, a nivel de código.

- 3a2893b: emisión/verificación RS256 y JWKS público de Users; clave efímera solo desarrollo, producción requiere clave externa.
- 4490332: identidad mínima para guards y pruebas de RBAC/ABAC y firma. OAuth2 externo sigue validado por JWKS, no se implementó IdP.
- 04f8d35: perfil de HTTPS Kong, AMQPS RabbitMQ y mTLS ESB/Availability; certificados descartables no versionados. HTTP interno/DB, ACL por servicio y rotación siguen pendientes.
- dd6671f: HAL/JSON-LD opcionales en dos GET de catálogo, esquema público y pruebas; JSON por defecto preservado a nivel de código. Pruebas de transporte seguro preparadas. Ninguna prueba nueva verificada por CI; no habilitar producción.

- 5d610d8: administración Users V2, RBAC y self-service; DELETE físico bloqueado (409) hasta certificar referencias distribuidas, no se afirma equivalencia.
- 12f5da7: Suppliers V2, paginación, PATCH y borrado lógico.
- cdf849a: Auth V1 y health V1/V2.
- 177b78a: inventario estático exacto de 107 declaraciones de diez archivos fuente, sin expandir recursos dinámicos; 24 con código candidato, 11 parciales, 1 bloqueada, 71 pendientes. 0 certificadas. Matriz de compilación aislada de 15 runtimes, lockfiles como artefactos CI. La consulta del conector GitHub solo incluye ejecuciones activadas por PR; respuesta vacía no demuestra ausencia de ejecuciones push. No hay evidencia de resultados de compilación en esta sesión.
- Smoke de compatibilidad preparado, no ejecutado. No se tocó apps/api, main ni producción.

- a93d8b7: Reservas públicas V2, creación web con identidad, fechas Ecuador y depósito validado; cambio de fechas bloqueado, enriquecimiento y datos de conductor pendientes.
- c09cdec: pagos simulados V2 con Saga, referencias persistidas y metadatos de tarjeta reducidos. Listado admin parcial. No se realiza cobro real.
- Kong y Compose integran los dos servicios públicos; rutas internas excluidas. Sin ejecución confirmada. Cuando una Saga supera 8 segundos, respuesta 503 con identificador de reserva para reconciliar; no se declara equivalencia total. Idempotency-Key opcional para web legado, recomendado para reintentos. No se cambió producción.

- Smoke público V2 añadido: fechas Ecuador, precio, idempotencia, colisión de intervalos, autorización y cancelación/reutilización de inventario. La simulación de pago pública todavía requiere una prueba de su contrato específica; el smoke interno de Saga cubre autorización y reembolso. Sin ejecución confirmada.

- b633496: cinco consultas Autos V1 recuperadas en servicios propietarios; paginación HMAC ligada a afiliado y filtros. Contrato OpenAPI canónico intacto. Validación manual parcial; no certificada.
- c6a1415: holds internos con expiración y conversión atómica bajo el bloqueo de Availability; el check de intervalos considera holds. No publicar hold V1 hasta validar search_token en Search. Las pruebas preparadas no se han ejecutado.
- Kong/Compose y smoke de consultas/holds añadidos. PAGINATION_SECRET de desarrollo debe sustituirse por secreto de despliegue. No se tocó producción.

- b4ed57d: consultas internas de sucursales, proveedores, catálogo y disponibilidad por lote; no acceso SQL entre dominios.
- 19cbc55: search y hold V1 con contexto persistido, token opaco, Bearer y scope autos:book; sin validación completa OpenAPI ni mantenimiento/stock integral.
- aec1c78: rutas Kong/Compose y precio/currency en hold persistidos. Solo USD; precio se reconsulta al crear hold. No se habilita preview/create. Smoke de búsqueda/hold añadido, no ejecutado. Sin cambios en main ni producción.
