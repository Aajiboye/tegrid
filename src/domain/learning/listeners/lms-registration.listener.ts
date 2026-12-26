import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { LmsRegistrationService } from '../services/lms-registration.service';

export interface TradePersonRegisteredEvent {
  tradePersonId: string;
}

@Injectable()
export class LmsRegistrationListener {
  private readonly logger = new Logger(LmsRegistrationListener.name);

  constructor(private readonly lmsRegistrationService: LmsRegistrationService) {}

  @OnEvent('lms.tradeperson.registered')
  async handleTradePersonRegistered(payload: TradePersonRegisteredEvent): Promise<void> {
    const { tradePersonId } = payload;

    this.logger.log(
      `Received lms.tradeperson.registered event for TradePerson ${tradePersonId}`,
    );

    try {
      await this.lmsRegistrationService.processTradePersonRegistration(tradePersonId);
      this.logger.log(
        `LMS registration completed for TradePerson ${tradePersonId}`,
      );
    } catch (err: any) {
      // Error is already caught and stored in the LmsRegistration record by the service.
      // We only log here to avoid crashing the event loop.
      this.logger.error(
        `LMS registration event handler failed for TradePerson ${tradePersonId}: ${err.message}`,
      );
    }
  }
}
