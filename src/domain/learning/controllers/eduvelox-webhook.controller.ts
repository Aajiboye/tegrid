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
 * The route is excluded from Swagger docs as it is an internal integration endpoint.
 * The controller expects the raw body to be available on `req.rawBody`.
 * To guarantee that, configure a raw-body middleware exemption for this route
 * (e.g., in the main bootstrap or via a NestJS middleware).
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
    @Req() req: Request,
  ): Promise<{ received: boolean }> {
    // Get raw body from the request.
    // This requires a raw-body middleware exemption for this route.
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

    // Verify webhook signature
    const { valid } = this.provider.verifyWebhookSignature(
      rawBody,
      signature || '',
      timestamp || '',
      payload.eventId,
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
