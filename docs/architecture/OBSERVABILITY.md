# Observabilidad distribuida (integración local)

Iniciar con:
```sh
docker compose -f docker-compose.microservices.yml -f docker-compose.observability.yml --profile full --profile observability up --build -d
```
Añadir `--profile logs` para ELK (requiere más memoria). Sin ELK el transporte de logs es best effort y conserva stdout.

- Jaeger: http://localhost:16686
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3000 (credencial exclusivamente local, en Compose)
- Kibana: http://localhost:5601 (crear data view maneja-logs-*)
- Kong: http://localhost:8000

El preload se carga antes de los módulos Node mediante NODE_OPTIONS. OTLP/HTTP hacia Collector, exportación Jaeger y métricas Prometheus. Kong instrumentado mediante plugin OTel. Logs HTTP estructurados con trace_id/span_id, enviados a Logstash -> Elasticsearch -> Kibana, sin incluir cuerpo ni tokens. Redacción inicial en Collector; requiere auditoría de PII antes de producción. Grafana tiene dashboard provisionado; nombres de series y resultados deben validarse con ejecución real.

La instrumentación AMQP automática se deshabilita en favor de propagación explícita: los siete outboxes guardan traceparent en la misma transacción, el relay crea un span PRODUCER con ese contexto, y los cuatro consumidores restauran la cabecera y crean un span CONSUMER. No se propaga baggage. CI de observabilidad verifica el mismo trace_id, el contador Prometheus y el documento Elasticsearch. No afirmar trazabilidad completa hasta ejecutar esa prueba.

Perfil exclusivamente local, sin seguridad productiva de ELK, sin certificados, sin garantías de entrega de logs. No abrir puertos fuera de loopback. Las versiones y dependencias requieren comprobación de build y compatibilidad.
