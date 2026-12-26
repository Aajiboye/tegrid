import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { Training, TrainingSchema } from './models/training.model';
import { Enrollment, EnrollmentSchema } from './models/enrollment.model';
import { LmsRegistration, LmsRegistrationSchema } from './models/lms-registration.model';
import { TrainingService } from './services/training.service';
import { LearningService } from './services/learning.service';
import { EduveloxService } from './services/eduvelox.service';
import { EduveloxProvider } from './providers/eduvelox.provider';
import { LmsRegistrationService } from './services/lms-registration.service';
import { TrainingRepository } from './repositories/training.repo';
import { EnrollmentRepository } from './repositories/enrollment.repo';
import { LmsRegistrationRepository } from './repositories/lms-registration.repo';
import { AdminTrainingController } from './controllers/admin-training.controller';
import { AdminLmsSyncController } from './controllers/admin-lms-sync.controller';
import { AdminLmsRegistrationController } from './controllers/admin-lms-registration.controller';
import { TradepersonLearningController } from './controllers/tradeperson-learning.controller';
import { EduveloxWebhookController } from './controllers/eduvelox-webhook.controller';
import { LmsRegistrationListener } from './listeners/lms-registration.listener';
// Import TradePersonUserRepository from identity module
import { TradePersonUserRepository } from 'src/domain/identity/repositories/trade-person-user.repo';
import { TradePerson, TradePersonSchema } from 'src/domain/identity/models/trade-person-user.model';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Training.name, schema: TrainingSchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
      { name: LmsRegistration.name, schema: LmsRegistrationSchema },
      { name: TradePerson.name, schema: TradePersonSchema },
    ]),
    HttpModule.register({}),
  ],
  providers: [
    TrainingService,
    LearningService,
    EduveloxService,
    EduveloxProvider,
    LmsRegistrationService,
    LmsRegistrationListener,
    TrainingRepository,
    EnrollmentRepository,
    LmsRegistrationRepository,
    TradePersonUserRepository,
  ],
  controllers: [
    AdminTrainingController,
    AdminLmsSyncController,
    AdminLmsRegistrationController,
    TradepersonLearningController,
    EduveloxWebhookController,
  ],
  exports: [EduveloxService, EduveloxProvider, LmsRegistrationService],
})
export class LearningModule {}
