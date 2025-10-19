import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WebhookEndpointEntity } from './webhook-endpoint.entity';

export type DeliveryStatus = 'pending' | 'success' | 'failed' | 'retrying';

@Entity('webhook_deliveries')
export class WebhookDeliveryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => WebhookEndpointEntity, { eager: true, onDelete: 'CASCADE' })
  endpoint!: WebhookEndpointEntity;

  @Column({ type: 'text' })
  eventType!: string;

  @Column({ type: 'jsonb' })
  payload!: Record<string, unknown>;

  @Column({ type: 'text', default: '' })
  responseStatus!: string;

  @Column({ type: 'text', default: '' })
  responseBody!: string;

  @Column({ type: 'int', default: 0 })
  attempt!: number;

  @Column({ type: 'text', default: 'pending' })
  @Index()
  status!: DeliveryStatus;

  @CreateDateColumn()
  createdAt!: Date;
}


