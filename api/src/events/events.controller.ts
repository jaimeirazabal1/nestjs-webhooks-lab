import { Body, Controller, Post } from '@nestjs/common';
import { WebhooksService } from '../webhooks/webhooks.service';

@Controller('events')
export class EventsController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('emit')
  async emit(@Body() body: { type: string; data: Record<string, unknown> }) {
    await this.webhooksService.emitEvent(body);
    return { ok: true };
  }
}


