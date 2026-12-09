# Maneja de Una — arquitectura distribuida y guía de defensa

## PATHS DIRECTOS — localizador de código para la defensa

**Primero elige la rama indicada.** Los paths de las tablas son completos desde la raíz del repositorio, no nombres abreviados. En GitHub, pulsa el path para abrirlo; en VS Code usa Ctrl+P y pega el path, luego Ctrl+F con el nombre de la función. Para abrir una línea exacta usa Ctrl+G en VS Code. Las tablas distinguen la aplicación operativa de la arquitectura distribuida no certificada.

### Arquitectura distribuida — rama `migration-distributed-foundation`

| Tema | Path completo desde la raíz del repositorio | Qué buscar con Ctrl+F |
|---|---|---|
| 13 runtimes y bases | [`docker-compose.microservices.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docker-compose.microservices.yml) | services, build, dependencias |
| Gateway Kong | [`infrastructure/kong/kong.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/infrastructure/kong/kong.yml) | services, routes, plugins |
| BFF GraphQL | [`services/graphql-bff/src/server.mjs`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/graphql-bff/src/server.mjs) | buildSchema, upstream, root, budget |
| Schema GraphQL | [`services/graphql-bff/contracts/schema.graphql`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/graphql-bff/contracts/schema.graphql) | Query y tipos |
| ESB | [`services/integration-esb/src/server.mjs`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/integration-esb/src/server.mjs) | check, cliente gRPC, SOAP |
| Transformación SOAP/XML | [`services/integration-esb/src/soap.mjs`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/integration-esb/src/soap.mjs) | parseSoap, soapResult, soapFault |
| WSDL | [`services/integration-esb/contracts/inventory.v1.wsdl`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/integration-esb/contracts/inventory.v1.wsdl) | operation, binding, service |
| XSD | [`services/integration-esb/contracts/inventory.v1.xsd`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/integration-esb/contracts/inventory.v1.xsd) | Elementos y tipos XML |
| Protobuf | [`services/integration-esb/contracts/inventory.v1.proto`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/integration-esb/contracts/inventory.v1.proto) | InventoryService.CheckInterval |
| Servidor gRPC | [`services/availability-service/src/grpc.server.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/availability-service/src/grpc.server.ts) | startGrpc |
| Disponibilidad | [`services/availability-service/src/service.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/availability-service/src/service.ts) | checkInterval, free, hold |
| Saga | [`services/reservations-service/src/saga.consumer.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/reservations-service/src/saga.consumer.ts) | apply, coordinación por eventos |
| Lógica de reservas | [`services/reservations-service/src/service.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/reservations-service/src/service.ts) | request, cancel |
| Consumer RabbitMQ / proyección | [`services/search-service/src/projection.consumer.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/search-service/src/projection.consumer.ts) | consume, inbox |
| HAL / JSON-LD | [`services/catalog-service/src/representations.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/catalog-service/src/representations.ts) | representation, vehicleView |
| Inicio independiente | [`services/users-service/src/main.ts`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/services/users-service/src/main.ts) | NestFactory.create(UsersModule) |
| Observabilidad | [`docker-compose.observability.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docker-compose.observability.yml) | Jaeger, Prometheus, Grafana, ELK opcional |
| OpenTelemetry | [`infrastructure/observability/otel-collector.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/infrastructure/observability/otel-collector.yml) | receivers, exporters, pipelines |
| Prometheus | [`infrastructure/observability/prometheus.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/infrastructure/observability/prometheus.yml) | scrape_configs |
| Grafana | [`infrastructure/observability/grafana/dashboards/maneja.json`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/infrastructure/observability/grafana/dashboards/maneja.json) | Dashboard distribuido |
| TLS / mTLS | [`docker-compose.security.yml`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docker-compose.security.yml) | Perfil de seguridad |
| RBAC / ABAC | [`docs/architecture/AUTHORIZATION-POLICY.md`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docs/architecture/AUTHORIZATION-POLICY.md) | Políticas y roles |
| Prueba SOAP/gRPC/GraphQL | [`tests/distributed/protocols-smoke.mjs`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/tests/distributed/protocols-smoke.mjs) | Smoke de integración |
| Cobertura y pendientes | [`docs/architecture/ROUTE-COVERAGE.md`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docs/architecture/ROUTE-COVERAGE.md) | 107 declaraciones; estados |
| Certificación | [`docs/architecture/FINAL-VERIFICATION.md`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docs/architecture/FINAL-VERIFICATION.md) | Evidencia y limitaciones |
| Flujo de protocolos | [`docs/architecture/PROTOCOL-INTEGRATION.md`](https://github.com/morata3320/maneja-de-una/blob/migration-distributed-foundation/docs/architecture/PROTOCOL-INTEGRATION.md) | Rutas y mediación |

### Carpetas de los 13 microservicios

| Tema | Path completo desde la raíz del repositorio | Qué buscar con Ctrl+F |
|---|---|---|
| users | [`services/users-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/users-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| customers | [`services/customers-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/customers-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| suppliers | [`services/suppliers-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/suppliers-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| branches | [`services/branches-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/branches-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| catalog | [`services/catalog-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/catalog-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| listings | [`services/listings-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/listings-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| search | [`services/search-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/search-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| favorites | [`services/favorites-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/favorites-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| availability | [`services/availability-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/availability-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| reservations | [`services/reservations-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/reservations-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| payments | [`services/payments-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/payments-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| notifications | [`services/notifications-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/notifications-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |
| webhooks | [`services/webhooks-service/`](https://github.com/morata3320/maneja-de-una/tree/migration-distributed-foundation/services/webhooks-service/) | Código del dominio; revisar src, Dockerfile y package.json según el servicio |


---

> **Rama `migration-distributed-foundation`.** Base de código para la extracción de microservicios. No sustituye todavía al backend operativo de Azure. Los 13 dominios tienen runtimes definidos, pero la migración de contratos, datos y pruebas de extremo a extremo continúa pendiente. No afirmar que todos los componentes están desplegados.

- [Integración operativa y cliente Flutter](https://github.com/morata3320/maneja-de-una/tree/feature/rda2-v2-integracion)
- [Guía de Flutter RDA3](https://github.com/morata3320/maneja-de-una/blob/feature/rda2-v2-integracion/mobile_flutter/README.md)
- [Verificación incremental](docs/architecture/FINAL-VERIFICATION.md)
- [Cobertura de rutas](docs/architecture/ROUTE-COVERAGE.md)
- [Integración de protocolos](docs/architecture/PROTOCOL-INTEGRATION.md)

## 1. Mapa general de arquitectura

```mermaid
flowchart TD
 U["Consumidor REST"] --> K["Kong: API Gateway"]
 G["Consumidor GraphQL"] --> K
 S["Consumidor SOAP"] --> K
 K -->|REST| C["Servicios de negocio expuestos"]
 K -->|/graphql| B["GraphQL BFF: lectura y agregación"]
 K -->|/soap/inventory| E["Integration ESB"]
 B -->|REST| C
 B -->|JSON interno para intervalCheck| E
 E -->|gRPC CheckInterval| A["Availability Service"]
 C --> D[("Bases propias de cada dominio")]
 A --> AD[("Availability DB")]
 C <-->|Eventos| R["RabbitMQ: maneja.domain.events"]
 R <--> A
 R <--> RS["Reservations / Payments / Notifications"]
 RS --> RD[("Bases por dominio")]
 C -.-> O["OpenTelemetry"]
 A -.-> O
 RS -.-> O
 O --> J["Jaeger / Prometheus / Grafana / ELK opcional"]
```

Diagrama de la arquitectura de integración definida en código y Compose, no evidencia de despliegue. El BFF y ESB son componentes de integración adicionales a los 13 dominios. La APK actual consume REST del backend operativo en otra rama.

## 2. Ubicaciones principales

| Tema | Ruta | Qué buscar |
|---|---|---|
| Microservicios y bases | [docker-compose.microservices.yml](docker-compose.microservices.yml) | Servicios, builds, bases y dependencias |
| API Gateway | [infrastructure/kong/kong.yml](infrastructure/kong/kong.yml) | services, routes, plugins |
| BFF | [graphql-bff/src/server.mjs](services/graphql-bff/src/server.mjs) | buildSchema, upstream, root, budget |
| ESB | [integration-esb/src/server.mjs](services/integration-esb/src/server.mjs) | check, gRPC client, endpoint SOAP |
| Transformación XML | [integration-esb/src/soap.mjs](services/integration-esb/src/soap.mjs) | parseSoap, soapResult, soapFault |
| Protobuf | [inventory.v1.proto](services/integration-esb/contracts/inventory.v1.proto) | InventoryService, CheckInterval |
| WSDL | [inventory.v1.wsdl](services/integration-esb/contracts/inventory.v1.wsdl) | operation, binding, service |
| XSD | [inventory.v1.xsd](services/integration-esb/contracts/inventory.v1.xsd) | elementos y tipos XML |
| Servidor gRPC | [grpc.server.ts](services/availability-service/src/grpc.server.ts) | startGrpc, checkInterval |
| Disponibilidad | [availability-service/src/service.ts](services/availability-service/src/service.ts) | checkInterval, free, hold |
| Saga | [reservations-service/src/saga.consumer.ts](services/reservations-service/src/saga.consumer.ts) | Procesamiento de eventos y compensaciones |
| Reservas | [reservations-service/src/service.ts](services/reservations-service/src/service.ts) | Coordinación de operaciones |
| Consumer RabbitMQ | [search-service/src/projection.consumer.ts](services/search-service/src/projection.consumer.ts) | Proyección de eventos de catálogo |
| Representaciones | [catalog-service/src/representations.ts](services/catalog-service/src/representations.ts) | HAL, JSON-LD y JSON |
| Observabilidad | [docker-compose.observability.yml](docker-compose.observability.yml) | Collector, Jaeger, Prometheus, Grafana y ELK |
| Configuración telemetría | [infrastructure/observability/](infrastructure/observability/) | Configuraciones y dashboards |
| Seguridad | [docker-compose.security.yml](docker-compose.security.yml) | TLS, AMQPS y mTLS |
| Autorización | [AUTHORIZATION-POLICY.md](docs/architecture/AUTHORIZATION-POLICY.md) | JWT, RBAC y ABAC |
| Pruebas distribuidas | [tests/distributed/](tests/distributed/) | Smoke y verificaciones de integración |

## 3. Los trece dominios

| Servicio | Responsabilidad |
|---|---|
| [users-service](services/users-service/) | Usuarios y autenticación |
| [customers-service](services/customers-service/) | Clientes Booking |
| [suppliers-service](services/suppliers-service/) | Proveedores |
| [branches-service](services/branches-service/) | Sucursales y depósitos |
| [catalog-service](services/catalog-service/) | Catálogo y referencias |
| [listings-service](services/listings-service/) | Publicaciones y precios |
| [search-service](services/search-service/) | Búsqueda y proyecciones |
| [favorites-service](services/favorites-service/) | Favoritos |
| [availability-service](services/availability-service/) | Bloqueos y retenciones |
| [reservations-service](services/reservations-service/) | Reservas y Saga |
| [payments-service](services/payments-service/) | Pago simulado y compensaciones |
| [notifications-service](services/notifications-service/) | Notificaciones e integración |
| [webhooks-service](services/webhooks-service/) | Eventos a suscriptores |

Para demostrar independencia, abrir [users-service/src/main.ts](services/users-service/src/main.ts), el Dockerfile y package.json del servicio y su definición en Compose. Database per Service implica propiedad de datos; la migración real de datos históricos sigue pendiente. No todos los endpoints están publicados por Kong.

## 4. Gateway, BFF y ESB: diferencias

```mermaid
flowchart LR
 U["Cliente"] --> K["Kong"]
 K -->|Enrutar REST| C["Servicio REST"]
 K -->|GraphQL| B["BFF"]
 B -->|Agregar consultas| C
 B -->|Consultar intervalo| E["ESB"]
 S["Consumidor SOAP"] --> K
 K -->|SOAP| E
 E -->|Adaptar XML a gRPC| A["Availability"]
```

Gateway: enrutamiento y políticas de entrada. BFF: adaptación y agregación para un frontend. ESB: mediación y transformación entre protocolos. RabbitMQ: mensajería asíncrona; no es lo mismo que un ESB. Los tres primeros no sustituyen al dominio propietario de la lógica de negocio.

## 5. SOAP, XSD, WSDL y gRPC

```mermaid
sequenceDiagram
 participant C as Cliente SOAP
 participant K as Kong
 participant E as ESB
 participant A as Availability gRPC
 participant D as Availability DB
 C->>K: POST /soap/inventory
 K->>E: SOAP XML
 Note over E: parseSoap: vehicleId a vehicle_id
 Note over E: validate: intervalo y UTC
 E->>A: InventoryService.CheckInterval
 A->>D: Consultar inventory_blocks e inventory_holds
 D-->>A: blocked
 A-->>E: blocked, checked_at
 E-->>K: soapResult XML
 K-->>C: CheckIntervalResponse
```

El WSDL describe la operación y dirección, XSD la estructura XML, y Protobuf los mensajes y método RPC. El parser de soap.mjs y validate de server.mjs realizan las validaciones efectivas; no se afirma validación directa por un motor XSD. CheckInterval solo comprueba bloqueos persistidos: blocked=false no garantiza stock comercial, existencia ni mantenimiento. availabilityVerified=false expresa esa limitación. No crea una reserva.

## 6. Eventos, Outbox y Saga

```mermaid
flowchart TD
 C["Catálogo: cambio de negocio"] --> T["Transacción local"]
 T --> D[("Datos + Outbox")]
 D --> R["Relay de publicación"]
 R --> M["RabbitMQ: maneja.domain.events"]
 M --> P["Search: consumer"]
 P --> I[("Inbox y proyección propia")]
```

```mermaid
flowchart TD
 R["Reservations: coordinar Saga"] --> A["Availability: retener unidad"]
 A --> Q{"Retención válida"}
 Q -->|No| X["Rechazar"]
 Q -->|Sí| P["Payments: autorización solicitada"]
 P --> F{"Resultado"}
 F -->|Éxito| C["Confirmar reserva"]
 F -->|Fallo| L["Compensar: liberar retención"]
```

Diagramas conceptuales basados en el diseño de coordinación persistida y eventos. No implican pago automático ni que todas las compensaciones estén certificadas. Outbox persiste el evento con el cambio local; relay publica; inbox ayuda a deduplicar el consumo. ACK del broker no prueba ejecución del consumidor.

## 7. Observabilidad, seguridad y teoría RDA3

```mermaid
flowchart LR
 S["Servicios instrumentados"] --> O["OTel Collector"]
 O --> J["Jaeger: trazas"]
 O --> P["Prometheus: métricas"]
 P --> G["Grafana: dashboards"]
 O -.-> L["ELK: logs, perfil opcional"]
```

Trace: recorrido completo. Span: etapa de una operación. Métricas: medidas cuantitativas. Logs: sucesos. Hay instrumentación y configuraciones; no está certificada la ejecución integral ni centralización completa de logs.

| Semana | Conceptos a defender | Evidencia |
|---|---|---|
| 12 | Interoperabilidad técnica, sintáctica y semántica; modelo canónico; HAL, JSON-LD, XSD | ESB, contratos y representations.ts |
| 13 | ESB vs microservicios; arquitectura híbrida; BFF, Gateway | Kong, Compose y servicios de integración |
| 14 | ETL, ELT, CDC, DAG, calidad de datos | Proyecciones e inbox/outbox como mecanismos de integración; no equivalen a un ETL/CDC completo |
| 15 | Retry, timeout, idempotencia, fallback, Circuit Breaker | Saga, relay y cliente Flutter operativo; Circuit Breaker integral no certificado |
| 16 | Integración multi-dominio, seguridad, observabilidad, pruebas | Compose, contratos, tests y guía móvil de la otra rama |

### ETL / ELT y CDC (propuesta conceptual)

```mermaid
flowchart LR
 A["Fuentes: APIs / datos autorizados"] --> E["Extraer"]
 E --> T["Transformar: calidad y normalización"]
 T --> L["Cargar en almacén analítico"]
```

ELT invierte carga y transformación. CDC captura cambios en origen, por ejemplo mediante WAL de PostgreSQL y Debezium; Airflow/Dagster orquestan pipelines, Kafka Connect integra fuentes y destinos. No se ha comprobado un pipeline de estas tecnologías en producción. No confundir polling de Flutter ni RabbitMQ con CDC log-based.

## 8. Estado y orden para mostrar al profesor

Abrir Compose, Kong, BFF, ESB, contratos, gRPC, Saga/consumer, observabilidad y la guía Flutter. Según [ROUTE-COVERAGE.md](docs/architecture/ROUTE-COVERAGE.md) en b70fe37: 107 declaraciones HTTP originales, 29 code-present y 0 certificadas en runtime por la matriz. Las restantes tienen distintos estados parciales, pendientes o bloqueados. No realizar un merge hacia producción basándose en esta documentación.

## Documentación original de la base del proyecto

Se conserva el texto histórico del backend inicial. No representa por sí mismo el runtime distribuido ni una certificación de la migración.

## Descripción

Marketplace de alquiler de vehículos construido como monolito modular. La experiencia pública permite buscar, comparar, guardar favoritos, reservar y completar un pago simulado; el panel ADMIN gestiona la operación mediante API V2 real.

## Arquitectura y stack

- React 19 + TypeScript + Vite. Frontend MVC pragmático en `models`, `controllers`, `views`, `services` y `components`.
- NestJS + TypeScript. Capas Controller, Service, DTO, Guard/Filter y persistencia.
- PostgreSQL 16 + TypeORM, entidades separadas, migraciones y `synchronize=false`.
- REST + JSON, OpenAPI/Swagger, JWT y bcrypt.

## API REST V2 y versionamiento

`/api/v2` expone Auth, Users, Vehicles, Brands, Vehicle Models, Categories, Locations, Suppliers, Depots, Depot Scores, Favorites, Reservations, Payments, Admin y Health. `/api/v1`, `/autos/v1` y `/swagger/autos` se conservan por compatibilidad. El detalle de vehículo incluye enlaces HATEOAS `self`, `update`, `delete` y `reserve`.

El frontend centraliza toda comunicación en `services/apiClient.ts`. El flujo principal es Home → Catálogo → Detalle → Registro/Login → Reserva → Datos → Pago simulado → Confirmación. El backend calcula el importe y evita solapamientos mediante transacción y bloqueo; el frontend nunca es fuente de verdad del total.

## JWT, roles y seguridad

JWT contiene `sub`, email y rol, y expira mediante `JWT_EXPIRES_IN`. El registro público siempre crea `USER`; solo un ADMIN puede crear otro ADMIN. 401 representa autenticación ausente o inválida y 403 permisos insuficientes. Las contraseñas usan bcrypt y nunca se devuelven. Helmet, rate limiting, CORS explícito, validación DTO con whitelist y SQL parametrizado cubren controles OWASP principales.

La cédula ecuatoriana valida 10 dígitos, provincia 01–24, tercer dígito, repeticiones y checksum Mod10. No consulta Registro Civil ni afirma existencia de una persona.

## Pago simulado

No procesa dinero ni consulta bancos. El número solo se valida por formato y longitud; además se validan titular, expiración y CVV. Solo persiste referencia, reserva, usuario, importe calculado, moneda, estado, método, marca y últimos cuatro dígitos. Nunca almacena, registra ni responde PAN completo, CVV/CVC, PIN o expiración. El frontend tampoco guarda esos datos en almacenamiento web.

## Modelo de datos y persistencia

Users representa clientes y administradores; Orders representa reservas, sin tablas duplicadas. Los catálogos alimentan Vehicles, Favorites relaciona usuarios y vehículos, y Payments conserva únicamente datos no sensibles. Toda evolución usa migraciones TypeORM; `synchronize` permanece desactivado. El seed es local, idempotente y se niega a ejecutar en producción.

## API-first y Swagger

`/swagger` documenta V2 y permite autorizar Bearer JWT. `/swagger/autos` expone el contrato externo `/autos/v1`. `contracts/autos-openapi.yaml` permanece inmutable y su SHA-256 canónico se verifica en tests. `contracts/maneja-de-una-v2-openapi.yaml` describe el marketplace. Booking futuro consumirá APIs y nunca la base de datos.

## Ejecución local

Requiere Node 24 y PostgreSQL 16.

1. Copiar `.env.example` y `apps/api/.env.example` a archivos `.env` locales, completar valores seguros y ejecutar `docker compose up -d`.
2. En `apps/api`: `npm ci`, `npm run migration:run`, `npm run seed`, `npm run start:dev`.
3. En `apps/web`: `npm ci`, copiar `.env.example` si hace falta y ejecutar `npm run dev`.

Web: `http://localhost:5173`. Health V2: `http://localhost:3000/api/v2/health`. Swagger: `http://localhost:3000/swagger`. Swagger Autos: `http://localhost:3000/swagger/autos`.

`CORS_ORIGINS` acepta orígenes separados por comas, nunca comodín en producción. `VITE_API_URL` es la base completa de V2 y se incorpora al compilar. Los `.env` son locales y no se versionan.

## Tests

En `apps/api`: `npm run lint`, `npm run contract:check`, `npm run test:contract`, `npm run build`, `npm test -- --runInBand` y `npm run test:e2e`. E2E crea y elimina únicamente una base aislada. En `apps/web`: `npm run lint` y `npm run build`.

## CI/CD, Render y Azure PostgreSQL

GitHub Actions ejecuta todas las comprobaciones en push y pull request a `main` con PostgreSQL 16 aislado, nunca Azure productivo. `render.yaml` define el backend y el sitio estático; `autoDeployTrigger: checksPass` espera CI verde. `npm run start:render` aplica migraciones, crea de forma idempotente el ADMIN configurado mediante `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`, y después inicia NestJS. Nunca promueve un USER existente ni ejecuta el seed completo. Azure conserva la base y solo admite los rangos salientes del backend Render. Ver `docs/RENDER_DEPLOY.md` y `docs/DEFENSA.md`.

## URLs de producción esperadas

- Web: `https://maneja-de-una-web-mdu.onrender.com`
- API health: `https://maneja-de-una-api-mdu.onrender.com/api/v2/health`
- Swagger: `https://maneja-de-una-api-mdu.onrender.com/swagger`
- Swagger Autos: `https://maneja-de-una-api-mdu.onrender.com/swagger/autos`

## Limitaciones y trabajo futuro

Los pagos son exclusivamente simulados y las imágenes son ilustrativas. No existe integración bancaria ni validación de identidad civil. Actualmente no se usa GraphQL, gRPC, SOAP, microservicios, API Gateway, Kafka, RabbitMQ ni WebSockets; solo se evaluarían en una evolución justificada por escala o integración.
