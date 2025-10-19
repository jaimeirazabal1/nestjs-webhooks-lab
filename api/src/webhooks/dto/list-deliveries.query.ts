import { IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class ListDeliveriesQuery {
  @IsOptional()
  @IsString()
  status?: 'pending' | 'success' | 'failed' | 'retrying';

  @IsOptional()
  @IsString()
  eventType?: string;

  @IsOptional()
  @IsString()
  endpointId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  limit?: number;
}


