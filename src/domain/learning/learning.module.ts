import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { Training, TrainingSchema } from './models/training.model';
import { Enrollment, EnrollmentSchema } from './models/enrollment.model';
import { TrainingService } from './services/training.service';
import { LearningService } from './services/learning.service';
import { EduveloxService } from './services/eduvelox.service';
import { EduveloxProvider } from './providers/eduvelox.provider';
import { TrainingRepository } from './repositories/training.repo';
import { EnrollmentRepository } from './repositories/enrollment.repo';
import { AdminTrainingController } from './controllers/admin-training.controller';
import { AdminLmsSyncController } from './controllers/admin-lms-sync.controller';
import { TradepersonLearningController } from './controllers/tradeperson-learning.controller';
import { EduveloxWebhookController } from './controllers/eduvelox-webhook.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Training.name, schema: TrainingSchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
    ]),
    HttpModule.register({}),
  ],
  providers: [
    TrainingService,
    LearningService,
    EduveloxService,
    EduveloxProvider,
    TrainingRepository,
    EnrollmentRepository,
  ],
  controllers: [
    AdminTrainingController,
    AdminLmsSyncController,
    TradepersonLearningController,
    EduveloxWebhookController,
  ],
  exports: [EduveloxService, EduveloxProvider],
})
export class LearningModule {}
