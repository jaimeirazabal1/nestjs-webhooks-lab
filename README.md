## Laboratorio de Webhooks con NestJS (Producción y Escalabilidad)

Este laboratorio implementa un sistema de webhooks en un entorno de producción con NestJS, Postgres, Redis y Docker. Incluye:

- API NestJS para gestionar endpoints de webhook, entregar eventos, firma HMAC, reintentos y backoff exponencial.
- Receptor externo (Express) que valida firmas y puede simular fallos/intermitencias.
- Postgres para persistencia de endpoints y entregas.
- Redis y Bull para colas de entrega y reintentos.
- Escenarios reales documentados paso a paso.

### Arquitectura

- `api` (NestJS):
  - Expone endpoints para registrar targets de webhook y suscripciones a tipos de evento.
  - Publica eventos de negocio (p. ej. `order.created`, `invoice.paid`) y encola entregas a los targets suscritos.
  - Firma cada webhook con HMAC SHA256 y cabeceras: `x-webhook-id`, `x-webhook-timestamp`, `x-webhook-signature`.
  - Reintentos automáticos con backoff exponencial y registro de estados.
- `receiver` (Express):
  - Endpoint `/webhook` que valida la firma y opcionalmente simula fallos/latencia.
  - Permite configurar `FAIL_RATE` y `ARTIFICIAL_DELAY_MS` por entorno.
- `postgres` y `redis` como servicios gestionados por Docker Compose.

### Requisitos

- Docker y Docker Compose.

### Puesta en marcha

```bash
docker compose up --build -d
```

Servicios:

- API: http://localhost:3000
- Receiver: http://localhost:4000
- Postgres: localhost:5432 (usuario `webhook`, pass `webhook`, DB `webhooks`)
- Redis: localhost:6379

### Variables de entorno

Revisa `env.sample` en `api/` y `receiver/` y crea tus `.env`:

```bash
cp api/env.sample api/.env
cp receiver/env.sample receiver/.env
```

### Endpoints principales (API)

- `POST /webhooks/endpoints`: Crea un endpoint de webhook (URL objetivo, secreto, eventos).
- `GET /webhooks/endpoints`: Lista endpoints.
- `POST /events/emit`: Publica un evento realista (p. ej. `order.created`).
- `GET /webhooks/deliveries`: Lista entregas con filtros.

### Escenarios prácticos (vida real)

1) Registro de un endpoint de un tercero con validación de firma y prueba de entrega

```bash
curl -X POST http://localhost:3000/webhooks/endpoints \
  -H 'Content-Type: application/json' \
  -d '{
    "url": "http://receiver:4000/webhook",
    "secret": "supersecretoreceptor",
    "subscribedEvents": ["order.created", "invoice.paid"]
  }'

# Emite un evento que genera una entrega firmada
curl -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "order.created",
    "data": {"orderId": "ord_123", "amount": 4990, "currency": "USD"}
  }'
```

2) Simulación de errores intermitentes en el receptor con reintentos y backoff

```bash
# Configura el receptor para fallar el 50% de las veces y añadir 1s de latencia
docker compose exec receiver sh -lc 'export FAIL_RATE=0.5 ARTIFICIAL_DELAY_MS=1000 && kill -HUP 1'

# Emite un evento de facturación
curl -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "invoice.paid",
    "data": {"invoiceId": "inv_987", "total": 12990}
  }'
```

Observa en logs del `api` cómo se programan reintentos con backoff exponencial y cómo se registran los resultados en Postgres.

3) Verificación de firma en el receptor

```bash
# El receptor valida HMAC y responde 2xx/4xx según la firma
curl -X POST http://localhost:4000/webhook \
  -H 'Content-Type: application/json' \
  -H 'x-webhook-id: test' \
  -H 'x-webhook-timestamp: 1717171717' \
  -H 'x-webhook-signature: sha256=invalid' \
  -d '{"hello":"world"}' -i
```

### Buenas prácticas incluidas

- Firma HMAC con timestamp para evitar replays.
- Verificación en receptor con tolerancia de reloj.
- Reintentos con colas Bull y backoff exponencial.
- Persistencia de auditoría de entregas.
- Configuración basada en variables de entorno.

### Estructura del repositorio

```
.
├── api
├── receiver
├── docker-compose.yml
└── README.md
```

Consulta cada subcarpeta para más detalles y variables de entorno.

## Tutorial de demostración (QA end-to-end)

Este tutorial reproduce escenarios reales, con pasos, comandos y resultados esperados. La API envia webhooks al `receiver`; ambos corren en la misma red de Docker, por eso el target usa `http://receiver:4000/webhook` (resoluble solo desde contenedores).

### 0) Preparación

```bash
# 1) Crear .env desde plantillas
cp api/env.sample api/.env
cp receiver/env.sample receiver/.env

# 2) Construir y levantar
docker compose up --build -d

# 3) Ver logs
docker compose logs -f api receiver
```

Espera a ver en logs de `api` que esté "escuchando" en el puerto 3000.

### 1) Registrar un endpoint (tercero) y validar su recepción

Acción:

```bash
curl -s -X POST http://localhost:3000/webhooks/endpoints \
  -H 'Content-Type: application/json' \
  -d '{
    "url": "http://receiver:4000/webhook",
    "secret": "supersecretoreceptor",
    "subscribedEvents": ["order.created", "invoice.paid"]
  }' | jq
```

Resultado esperado (ejemplo):

```json
{
  "id": "0f97a2b8-...",
  "url": "http://receiver:4000/webhook",
  "secret": "supersecretoreceptor",
  "subscribedEvents": ["order.created", "invoice.paid"],
  "enabled": true,
  "createdAt": "2025-10-19T...Z"
}
```

### 2) Emitir un evento de negocio y verificar entrega

Acción:

```bash
curl -s -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "order.created",
    "data": {"orderId": "ord_123", "amount": 4990, "currency": "USD"}
  }' | jq
```

Resultado esperado:

```json
{ "ok": true }
```

Verificar entregas:

```bash
curl -s 'http://localhost:3000/webhooks/deliveries?limit=5' | jq
```

Resultado esperado: la última entrega con `status` "success" y `responseStatus` "200".

### 3) Validación de firma en el receptor (caso negativo)

Acción: registrar endpoint con secreto incorrecto y emitir evento.

```bash
curl -s -X POST http://localhost:3000/webhooks/endpoints \
  -H 'Content-Type: application/json' \
  -d '{
    "url": "http://receiver:4000/webhook",
    "secret": "secreto-equivocado",
    "subscribedEvents": ["order.created"]
  }' | jq

curl -s -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{"type": "order.created", "data": {"orderId": "ord_bad"}}' | jq

sleep 3
curl -s 'http://localhost:3000/webhooks/deliveries?limit=5' | jq
```

Resultado esperado: entregas con `status` avanzando a "retrying" y finalmente "failed" tras agotar intentos; en logs del `receiver` verás 400 `invalid_signature`.

### 4) Errores intermitentes y backoff exponencial

Acción: forzar fallos/latencia en el receptor y observar reintentos.

```bash
# Edita receiver/.env (FAIL_RATE=0.5 y ARTIFICIAL_DELAY_MS=1000) y reinicia el receptor
sed -i '' 's/^FAIL_RATE=.*/FAIL_RATE=0.5/' receiver/.env
sed -i '' 's/^ARTIFICIAL_DELAY_MS=.*/ARTIFICIAL_DELAY_MS=1000/' receiver/.env
docker compose restart receiver

# Emite evento de facturación
curl -s -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{"type":"invoice.paid","data":{"invoiceId":"inv_987","total":12990}}' | jq

# Observa reintentos en logs
docker compose logs -f api
```

Resultado esperado: reintentos con backoff (2s, 4s, 8s, ...) hasta éxito o fallo, `status` final acorde.

### 5) Troubleshooting y verificación de datos en Postgres

Inspección rápida:

```bash
docker compose exec postgres psql -U webhook -d webhooks -c "\dt"
docker compose exec postgres psql -U webhook -d webhooks -c "SELECT id, status, event_type, attempt, created_at FROM webhook_deliveries ORDER BY created_at DESC LIMIT 10;"
```

### Buenas prácticas aplicadas

- Seguridad: firma HMAC con timestamp y tolerancia temporal.
- Fiabilidad: colas Bull, backoff exponencial, auditoría de entregas.
- Operación: configuración por entorno, servicios independientes, logs visibles.
- Escalabilidad: Redis como backend de colas, servicios desacoplados.

### Notas importantes

- El `url` del endpoint debe ser accesible desde el contenedor `api`. Usamos `http://receiver:4000/webhook` porque ambos comparten red de Docker.
- Para cambiar comportamiento del receptor, edita `receiver/.env` y reinicia ese servicio.


