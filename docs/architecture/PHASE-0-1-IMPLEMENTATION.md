# Implementación incremental: fundación y Clientes

Esta entrega implementa el primer corte del Strangler Fig, no la arquitectura final completa.

## Componente real extraído

`services/customers-service` es un runtime NestJS independiente con:

- puerto configurable (3102 por defecto), `main.ts` y `CustomersModule` propios;
- base PostgreSQL propia `customers_db`, usuario `customers` y migración independiente;
- rutas protegidas `GET`/`POST /api/v3/clientes`, compatibles en forma con el contrato existente;
- autenticación local de `X-API-Key` mediante comparación de tiempo constante;
- unicidad por email normalizado e identificación, advisory locks e idempotencia semántica de alta;
- outbox transaccional `outbox_events`, publisher confirms RabbitMQ y retry con backoff;
- endpoints reales de liveness y readiness que comprueban PostgreSQL;
- esquema JSON Schema para `client.upserted.v1`.

El servicio no importa módulos ni repositorios de `apps/api`. Aún no está conectado a tráfico productivo: Kong solo publica esta ruta en el perfil local de la migración. El monolito continúa atendiendo las demás rutas mientras se completa la equivalencia y la migración de datos.

## Cómo validar en entorno aislado

1. Crear las dependencias del servicio: `cd services/customers-service; npm install`.
2. Levantar la fundación: `docker compose -f docker-compose.microservices.yml --profile foundation up --build`.
3. El perfil local ejecuta la migración idempotente antes de iniciar el runtime.
4. Probar `GET /health/ready` y `POST /api/v3/clientes` contra el contenedor, usando una clave de desarrollo.
5. Levantar Kong con `--profile full` y validar la misma ruta por `http://localhost:8000`.

La ejecución de Docker no se hizo en esta fase: no se detectó ni se configuró un entorno Docker aislado durante la auditoría. No se usaron credenciales productivas.

## Evidencia local

- `npm test`: PASS, 2 pruebas del servicio compilado (alta + outbox y representación V3 de consulta).
- `npm run lint`: PASS.
- Docker Engine: no disponible en esta estación; no se declara PASS para PostgreSQL/RabbitMQ/Kong integrados.
