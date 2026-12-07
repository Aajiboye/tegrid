import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Training, TrainingSchema } from './models/training.model';
import { Enrollment, EnrollmentSchema } from './models/enrollment.model';
import { TrainingService } from './services/training.service';
import { LearningService } from './services/learning.service';
import { TrainingRepository } from './repositories/training.repo';
import { EnrollmentRepository } from './repositories/enrollment.repo';
import { AdminTrainingController } from './controllers/admin-training.controller';
import { TradepersonLearningController } from './controllers/tradeperson-learning.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Training.name, schema: TrainingSchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
    ]),
  ],
  providers: [TrainingService, LearningService, TrainingRepository, EnrollmentRepository],
  controllers: [AdminTrainingController, TradepersonLearningController],
  exports: [],
})
export class LearningModule {}
