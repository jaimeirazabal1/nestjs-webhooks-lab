import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebhookDeliveryEntity } from '../entities/webhook-delivery.entity';
import axios from 'axios';
import { randomUUID } from 'crypto';
import { DELIVERIES_QUEUE } from '../queues.constants';

@Processor(DELIVERIES_QUEUE)
export class DeliveriesProcessor {
  constructor(
    @InjectRepository(WebhookDeliveryEntity)
    private readonly deliveriesRepo: Repository<WebhookDeliveryEntity>,
  ) {}

  @Process('deliver')
  async handleDeliver(job: Job<{ deliveryId: string }>): Promise<void> {
    const delivery = await this.deliveriesRepo.findOneOrFail({
      where: { id: job.data.deliveryId },
    });

    const endpoint = delivery.endpoint;
    const id = randomUUID();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const payload = JSON.stringify({ type: delivery.eventType, data: delivery.payload });

    const content = `${id}.${timestamp}.${payload}`;
    const crypto = await import('crypto');
    const signature = crypto.createHmac('sha256', endpoint.secret).update(content).digest('hex');

    try {
      const response = await axios.post(endpoint.url, payload, {
        headers: {
          'content-type': 'application/json',
          'x-webhook-id': id,
          'x-webhook-timestamp': timestamp,
          'x-webhook-signature': `sha256=${signature}`,
        },
        timeout: 10000,
        validateStatus: () => true,
      });

      delivery.attempt += 1;
      delivery.responseStatus = `${response.status}`;
      delivery.responseBody = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      delivery.status = response.status >= 200 && response.status < 300 ? 'success' : 'retrying';
      await this.deliveriesRepo.save(delivery);

      if (delivery.status !== 'success') {
        throw new Error(`Non-2xx response: ${response.status}`);
      }
    } catch (err: any) {
      delivery.attempt += 1;
      delivery.responseStatus = 'error';
      delivery.responseBody = err?.message ?? 'unknown error';
      delivery.status = job.attemptsMade + 1 >= (job.opts.attempts || 1) ? 'failed' : 'retrying';
      await this.deliveriesRepo.save(delivery);
      if (delivery.status === 'failed') {
        return;
      }
      throw err;
    }
  }
}


