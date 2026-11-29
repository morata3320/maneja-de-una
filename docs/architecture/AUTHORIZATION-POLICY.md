# Identidad y autorización incremental

Users emite JWT RS256 con kid derivado de la clave pública, iss urn:maneja:internal, aud maneja-web, sub UUID, iat y exp. GET /api/v2/auth/jwks publica exclusivamente la clave pública. Producción exige JWT_PRIVATE_KEY_FILE; Compose de desarrollo permite clave efímera, por lo que reiniciar Users invalida sesiones locales. El bridge HS256 está desactivado por defecto y prohibido en producción. No se ha migrado la sesión de producción.

RBAC: operaciones administrativas consultan identidad y rol actual de Users; un token con rol antiguo no eleva permisos. ABAC: Favorites filtra por el sub autenticado; Webhooks filtra por owner_id y scope autos:webhooks. Las rutas internas de Saga requieren identidad de servicio y no se publican en Kong. Los contratos públicos de reservas todavía requieren política de propietario antes de exponerlos.

OAuth2 externo: Webhooks valida tokens de un emisor externo configurado mediante JWKS HTTPS, issuer/audience y scope. El modo HS256 local es únicamente fixture de pruebas. Users no es un servidor OAuth2 completo; no se afirma emisión de tokens OAuth2, flujo de autorización o refresh tokens.

La compatibilidad de claves, rotación, RBAC/ABAC y credenciales productivas aún requiere pruebas y despliegue autorizado.
