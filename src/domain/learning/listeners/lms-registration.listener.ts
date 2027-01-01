import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { TradePersonUserRepository } from 'src/domain/identity/repositories/trade-person-user.repo';
import { LmsRegistrationService } from '../services/lms-registration.service';
import { LmsRegistrationStatus } from '../enums/lms-registration-status.enum';

export interface TradePersonRegisteredEvent {
  tradePersonId: string;
}

@Injectable()
export class LmsRegistrationListener {
  private readonly logger = new Logger(LmsRegistrationListener.name);

  constructor(
    private readonly lmsRegistrationService: LmsRegistrationService,
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @OnEvent('lms.tradeperson.registered')
  async handleTradePersonRegistered(payload: TradePersonRegisteredEvent): Promise<void> {
    const { tradePersonId } = payload;

    this.logger.log(
      `Received lms.tradeperson.registered event for TradePerson ${tradePersonId}`,
    );

    try {
      const registration = await this.lmsRegistrationService.processTradePersonRegistration(tradePersonId);
      this.logger.log(
        `LMS registration completed for TradePerson ${tradePersonId}`,
      );

      // Emit LMS registered email on successful enrollment
      if (registration.status === LmsRegistrationStatus.ENROLLED) {
        const tradePerson = await this.tradePersonUserRepo.findById(tradePersonId);
        if (tradePerson?.email) {
          this.eventEmitter.emit('Send.LmsRegistered', {
            to: tradePerson.email,
            name: tradePerson.userName || 'Valued Customer',
            cta_url: `${this.configService.get<string>('frontEndLink') || 'https://www.tradeexpertsgrid.com'}/learning`,
            cta_text: 'Go to Learning',
          });
        }
      }
    } catch (err: any) {
      // Error is already caught and stored in the LmsRegistration record by the service.
      // We only log here to avoid crashing the event loop.
      this.logger.error(
        `LMS registration event handler failed for TradePerson ${tradePersonId}: ${err.message}`,
      );
    }
  }
}
