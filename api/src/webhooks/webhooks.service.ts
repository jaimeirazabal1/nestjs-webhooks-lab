import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebhookEndpointEntity } from './entities/webhook-endpoint.entity';
import { WebhookDeliveryEntity } from './entities/webhook-delivery.entity';
import { CreateEndpointDto } from './dto/create-endpoint.dto';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { randomUUID, createHmac } from 'crypto';
import { DELIVERIES_QUEUE } from './queues.constants';
import { ListDeliveriesQuery } from './dto/list-deliveries.query';

type EmitEventInput = { type: string; data: Record<string, unknown> };

@Injectable()
export class WebhooksService {
  constructor(
    @InjectRepository(WebhookEndpointEntity)
    private readonly endpointsRepo: Repository<WebhookEndpointEntity>,
    @InjectRepository(WebhookDeliveryEntity)
    private readonly deliveriesRepo: Repository<WebhookDeliveryEntity>,
    @InjectQueue(DELIVERIES_QUEUE)
    private readonly deliveriesQueue: Queue,
  ) {}

  async createEndpoint(dto: CreateEndpointDto): Promise<WebhookEndpointEntity> {
    const endpoint = this.endpointsRepo.create({ ...dto, enabled: dto.enabled ?? true });
    return this.endpointsRepo.save(endpoint);
  }

  async listEndpoints(): Promise<WebhookEndpointEntity[]> {
    return this.endpointsRepo.find();
  }

  async emitEvent({ type, data }: EmitEventInput): Promise<void> {
    const endpoints = await this.endpointsRepo.find({ where: { enabled: true } });
    await Promise.all(
      endpoints
        .filter((e) => e.subscribedEvents.includes(type))
        .map(async (endpoint) => {
          const delivery = await this.deliveriesRepo.save(
            this.deliveriesRepo.create({ endpoint, eventType: type, payload: data }),
          );
          await this.deliveriesQueue.add(
            'deliver',
            { deliveryId: delivery.id },
            {
              attempts: 6,
              backoff: { type: 'exponential', delay: 2000 },
              removeOnComplete: true,
              removeOnFail: false,
            },
          );
        }),
    );
  }

  signPayload(payload: string, secret: string, timestamp: string, id: string): string {
    const content = `${id}.${timestamp}.${payload}`;
    const signature = createHmac('sha256', secret).update(content).digest('hex');
    return `sha256=${signature}`;
  }

  async listDeliveries(query: ListDeliveriesQuery): Promise<WebhookDeliveryEntity[]> {
    const qb = this.deliveriesRepo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.endpoint', 'e')
      .orderBy('d.createdAt', 'DESC')
      .limit(query.limit && query.limit > 0 ? query.limit : 50);

    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.eventType) qb.andWhere('d.eventType = :eventType', { eventType: query.eventType });
    if (query.endpointId) qb.andWhere('e.id = :endpointId', { endpointId: query.endpointId });

    return qb.getMany();
  }
}


