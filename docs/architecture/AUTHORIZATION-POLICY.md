# Identidad y autorización incremental

Users emite JWT RS256 con kid derivado de la clave pública, iss urn:maneja:internal, aud maneja-web, sub UUID, iat y exp. GET /api/v2/auth/jwks publica exclusivamente la clave pública. Producción exige JWT_PRIVATE_KEY_FILE; Compose de desarrollo permite clave efímera, por lo que reiniciar Users invalida sesiones locales. El bridge HS256 está desactivado por defecto y prohibido en producción. No se ha migrado la sesión de producción.

RBAC: operaciones administrativas consultan identidad y rol actual de Users; un token con rol antiguo no eleva permisos. ABAC: Favorites filtra por el sub autenticado; Webhooks filtra por owner_id y scope autos:webhooks. Las rutas internas de Saga requieren identidad de servicio y no se publican en Kong. Los contratos públicos de reservas todavía requieren política de propietario antes de exponerlos.

OAuth2 externo: Webhooks valida tokens de un emisor externo configurado mediante JWKS HTTPS, issuer/audience y scope. El modo HS256 local es únicamente fixture de pruebas. Users no es un servidor OAuth2 completo; no se afirma emisión de tokens OAuth2, flujo de autorización o refresh tokens.

La compatibilidad de claves, rotación, RBAC/ABAC y credenciales productivas aún requiere pruebas y despliegue autorizado.

## Transporte seguro incremental

`docker-compose.security.yml` habilita HTTPS de Kong (8443), mTLS entre ESB y Availability, y AMQPS con validación del certificado del servidor RabbitMQ. Los certificados locales se generan mediante `bash infrastructure/security/generate-local-certs.sh` y son descartables, no se suben a Git. El perfil conserva HTTP 8000 para pruebas existentes y no cifra todos los saltos HTTP ni PostgreSQL. No es configuración de producción. La verificación mTLS exige certificado de cliente emitido por la CA y clave de servicio; no se declara autorización por SAN ni identidad de malla completa. RabbitMQ exige contraseña y TLS, no certificado cliente. Producción debe usar CA/secretos administrados, TLS en todos los saltos, ACL por servicio y rotación.

Comando local: `docker compose -f docker-compose.microservices.yml -f docker-compose.security.yml --profile full up --build -d`.

## Pruebas

security-smoke verifica criptográficamente RS256 con JWKS, rechaza manipulación de claims y comprueba propietario/rol. distributed-security verifica CA, HTTPS, rechazo gRPC sin certificado de cliente y AMQPS. Sin resultados ejecutados. El perfil no protege todo el tráfico interno y no sustituye una arquitectura productiva de identidad y certificados.
