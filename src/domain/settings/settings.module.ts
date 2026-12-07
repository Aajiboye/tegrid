import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HomeOwner, HomeOwnerSchema } from 'src/domain/identity/models/home-owner-user.model';
import { TradePerson, TradePersonSchema } from 'src/domain/identity/models/trade-person-user.model';
import { FAQ, FAQSchema } from './models/faq.model';
import { SettingsService } from './services/settings.service';
import { SettingsCheckerService } from './services/settings-checker.service';
import { FAQService } from './services/faq.service';
import { FAQRepository } from './repositories/faq.repo';
import { SettingsController } from './controllers/settings.controller';
import { FAQController } from './controllers/faq.controller';
import { AdminFaqController } from './controllers/admin-faq.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HomeOwner.name, schema: HomeOwnerSchema },
      { name: TradePerson.name, schema: TradePersonSchema },
      { name: FAQ.name, schema: FAQSchema },
    ]),
  ],
  providers: [SettingsService, SettingsCheckerService, FAQService, FAQRepository],
  controllers: [SettingsController, FAQController, AdminFaqController],
  exports: [SettingsService, SettingsCheckerService],
})
export class SettingsModule {}
