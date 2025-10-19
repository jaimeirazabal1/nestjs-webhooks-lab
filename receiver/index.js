const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json({ type: 'application/json' }));

const DEFAULT_SECRET = process.env.WEBHOOK_DEFAULT_SECRET || 'supersecretoreceptor';
const TOLERANCE_SECONDS = parseInt(process.env.WEBHOOK_TOLERANCE_SECONDS || '300', 10);

function verifySignature(req, body) {
  const id = req.header('x-webhook-id');
  const ts = req.header('x-webhook-timestamp');
  const sig = req.header('x-webhook-signature');
  if (!id || !ts || !sig) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', DEFAULT_SECRET).update(`${id}.${ts}.${body}`).digest('hex');
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(ts, 10)) > TOLERANCE_SECONDS) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

app.post('/webhook', async (req, res) => {
  const raw = JSON.stringify(req.body);
  if (!verifySignature(req, raw)) {
    return res.status(400).json({ ok: false, error: 'invalid_signature' });
  }

  const delayMs = parseInt(process.env.ARTIFICIAL_DELAY_MS || '0', 10);
  const failRate = parseFloat(process.env.FAIL_RATE || '0');
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
  if (Math.random() < failRate) {
    return res.status(500).json({ ok: false, error: 'simulated_failure' });
  }

  return res.json({ ok: true, received: req.body });
});

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
app.listen(port, () => {
  console.log(`Receiver escuchando en http://0.0.0.0:${port}`);
});


