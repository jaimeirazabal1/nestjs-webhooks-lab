### Módulo de Webhooks

Incluye:

- Entidades `WebhookEndpointEntity` y `WebhookDeliveryEntity` con auditoría.
- Firma HMAC SHA256 con cabeceras `x-webhook-*`.
- Cola Bull `webhook_deliveries` con backoff exponencial.
- Servicio y controlador para registrar endpoints y listar.

Endpoints:
- `POST /webhooks/endpoints` (body: url, secret, subscribedEvents[]) 
- `GET /webhooks/endpoints`


