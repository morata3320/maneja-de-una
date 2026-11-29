# Interoperabilidad incremental

GET /api/v2/vehicles y GET /api/v2/vehicles/:id conservan el JSON de V2 por defecto. Negociación optativa por Accept:

- application/hal+json: enlaces self, collection y navegación de páginas, _embedded.vehicles.
- application/ld+json: contexto JSON-LD inline (schema.org + términos urn:maneja:vocab), Vehicle / ItemList, identidad URN estable.
- application/json: respuesta preexistente, sin cambio de forma.

HAL/JSON-LD usan una proyección pública de atributos del catálogo; no incluyen matrícula ni datos privados. No representan una confirmación de inventario ni oferta vinculante. El precio por día es el campo de catálogo, no el precio comercial final. Se define esquema canónico de la proyección pública en contracts/interop/vehicle-canonical.schema.json. Los demás contratos (Autos OpenAPI, Booking, WSDL/XSD, Protobuf) mantienen sus formatos; no se afirma interoperabilidad semántica completa de todos los dominios.

ESB transforma SOAP y JSON canónico en gRPC CheckInterval. Se mantiene el endpoint de stock como consulta de bloqueos, sin prometer disponibilidad comercial.

Prueba preparada en tests/distributed/interoperability-smoke.mjs. No hay resultado de ejecución confirmado.
