### Módulo de Events

- Endpoint `POST /events/emit` que acepta `{ type, data }`.
- Publica el evento a los endpoints suscritos y encola entregas.

Ejemplo:

```bash
curl -X POST http://localhost:3000/events/emit \
  -H 'Content-Type: application/json' \
  -d '{"type":"order.created","data":{"orderId":"ord_1","amount":1000}}'
```


