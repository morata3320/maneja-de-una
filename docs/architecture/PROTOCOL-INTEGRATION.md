# Integración de protocolos

Los 13 dominios mantienen propiedad de datos. GraphQL BFF e Integration ESB son componentes adicionales de integración, no dominios de negocio.

| Entrada | Protocolo | Flujo |
|---|---|---|
| POST /graphql | GraphQL sobre HTTP | Kong → BFF → REST de Catálogo, Search, Usuarios, Favoritos |
| intervalCheck | GraphQL | BFF → JSON interno ESB → gRPC InventoryService.CheckInterval → Availability DB |
| POST /soap/inventory | SOAP 1.1 document/literal | Kong → ESB → gRPC CheckInterval → Availability DB |
| GET /soap/inventory?wsdl / ?xsd | XML | Contrato de integración |

CheckInterval solo consulta bloqueos existentes, intervalos semiabiertos, entrega pendiente y cooldown. No es confirmación de stock, ni crea holds, ni sustituye las reservas. Se devuelve availabilityVerified=false de forma explícita. Los contratos públicos Autos/Booking existentes no fueron modificados.

GraphQL exige Bearer para perfil, favoritos e intervalos, y limita profundidad, cantidad de selecciones, tamaño y paginación. SOAP exige Bearer válido, verifica namespace y estructura y rechaza DTD. El ESB no acepta destinos arbitrarios. gRPC y JSON interno requieren clave de servicio; gRPC falla cerrado en producción sin mTLS. Los valores de Compose son exclusivamente de integración.

El frontend original permanece intacto. No se declara que ya consume GraphQL. Pruebas de protocolo en tests/distributed/protocols-smoke.mjs; sin resultado de ejecución confirmado.
