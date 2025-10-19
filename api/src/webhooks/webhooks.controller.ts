import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { CreateEndpointDto } from './dto/create-endpoint.dto';
import { ListDeliveriesQuery } from './dto/list-deliveries.query';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('endpoints')
  create(@Body() dto: CreateEndpointDto) {
    return this.webhooksService.createEndpoint(dto);
  }

  @Get('endpoints')
  list() {
    return this.webhooksService.listEndpoints();
  }

  @Get('deliveries')
  listDeliveries(@Query() query: ListDeliveriesQuery) {
    return this.webhooksService.listDeliveries(query);
  }
}


