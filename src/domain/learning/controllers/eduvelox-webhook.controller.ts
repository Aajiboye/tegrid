import {
  Controller,
  Post,
  Headers,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Request } from 'express';
import { EduveloxProvider } from '../providers/eduvelox.provider';
import { EduveloxService } from '../services/eduvelox.service';
import { EduveloxWebhookPayload } from '../dtos/eduvelox.dto';

/**
 * Receives incoming webhooks from EduVelox.
 *
 * EduVelox sends webhooks with these headers:
 *   X-Webhook-Id: <eventId>
 *   X-Webhook-Event: <eventType>
 *   X-Webhook-Timestamp: <unix seconds>
 *   X-Webhook-Signature: sha256=<hex>
 *
 * This endpoint is excluded from Swagger docs as it is an internal integration.
 * Needs `rawBody: true` on NestFactory.create() (already set in main.ts).
 */
@Controller('v1/learning/webhooks/eduvelox')
export class EduveloxWebhookController {
  constructor(
    private readonly provider: EduveloxProvider,
    private readonly eduveloxService: EduveloxService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async handleWebhook(
    @Headers('x-webhook-signature') signature: string,
    @Headers('x-webhook-timestamp') timestamp: string,
    @Headers('x-webhook-id') webhookId: string,
    @Req() req: Request,
  ): Promise<{ received: boolean }> {
    // Get raw body from the request (made available by rawBody: true in NestFactory)
    const rawBody: string | undefined = (req as any).rawBody;

    if (!rawBody) {
      throw new BadRequestException('Raw body is required for webhook signature verification');
    }

    // Parse the JSON payload
    let payload: EduveloxWebhookPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new BadRequestException('Invalid JSON body');
    }

    // Use the header's eventId if available, fall back to body
    const eventId = webhookId || payload.eventId;

    // Verify webhook signature
    const { valid } = this.provider.verifyWebhookSignature(
      rawBody,
      signature || '',
      timestamp || '',
      eventId,
    );

    if (!valid) {
      // If already processed (dedup), still return 200 to acknowledge receipt
      // If signature invalid, reject
      throw new BadRequestException('Invalid webhook signature or duplicate event');
    }

    // Process the event asynchronously — don't await to avoid blocking the response
    this.eduveloxService.handleWebhook(payload).catch((err) => {
      console.error('Error processing EduVelox webhook:', err);
    });

    return { received: true };
  }
}
