import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MongooseModule } from '@nestjs/mongoose';
import { config } from './config/config';
import { UserModule } from './domain/identity/user.module';
import { JobsModule } from './domain/jobs/jobs.module';
import { TokenService } from './shared/services/token.service';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { CryptoService } from './shared/services/crypto.service';
import { WalletModule } from './domain/wallet/wallet.module';
import { MessagingModule } from './domain/messaging/messaging.module';
import { NotificationsModule } from './domain/notifications/notifications.module';
import { PushModule } from './shared/push/push.module';
import { CompetencyAssessmentModule } from './domain/competency-assessment/competency-assessment.module';
import { StoreModule } from './domain/store/store.module';
import { LearningModule } from './domain/learning/learning.module';
import { SettingsModule } from './domain/settings/settings.module';
import { CommunityModule } from './domain/community/community.module';
import { RiskAssessmentModule } from './domain/risk-assessment/risk-assessment.module';
import { PlatformConfigModule } from './domain/platform-config/platform-config.module';

const configService = new ConfigService();


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [config],
    }),
    PushModule,
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    MongooseModule.forRoot(
      configService.getOrThrow<string>('MONGODB_CONNECTION_STRING'),
    ),
    JwtModule.register({
      global: true,
      secret: configService.getOrThrow<string>('JWT_SECRET'),
    }),
    UserModule,
    JobsModule,
    WalletModule,
    MessagingModule,
    NotificationsModule,
    CompetencyAssessmentModule,
    StoreModule,
    LearningModule,
    SettingsModule,
    CommunityModule,
    RiskAssessmentModule,
    PlatformConfigModule,
  ],
  controllers: [AppController],
  providers: [AppService, TokenService, CryptoService],
})
export class AppModule {}
