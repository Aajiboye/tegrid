import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { TrainingRepository } from '../repositories/training.repo';
import { EnrollmentRepository } from '../repositories/enrollment.repo';
import { Types } from 'mongoose';
import { TradePersonUserRepository } from 'src/domain/identity/repositories/trade-person-user.repo';
import { EnrollmentStatus } from '../enums/enrollment-status.enum';
import { SourceType } from '../enums/source-type.enum';
import { EduveloxService } from './eduvelox.service';

@Injectable()
export class LearningService {
  private readonly logger = new Logger(LearningService.name);

  constructor(
    private readonly trainingRepo: TrainingRepository,
    private readonly enrollmentRepo: EnrollmentRepository,
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly eduveloxService: EduveloxService,
  ) {}

  async listPublished(query: { sourceType?: string; page?: number; size?: number }) {
    const filter: any = { isPublished: true, deletedAt: null };
    if (query.sourceType) {
      filter.sourceType = query.sourceType;
    }

    return this.trainingRepo.findPaged(
      filter,
      { page: query.page || 1, size: query.size || 10 },
      null,
      { createdAt: -1 },
    );
  }

  async detail(id: string) {
    const training = await this.trainingRepo.findOne({ _id: id, isPublished: true, deletedAt: null });
    if (!training) {
      throw new NotFoundException('Training not found');
    }
    return training;
  }

  async enroll(tradePersonId: string, trainingId: string) {
    const training = await this.trainingRepo.findOne({
      _id: trainingId,
      isPublished: true,
      deletedAt: null,
    });
    if (!training) {
      throw new NotFoundException('Training not found');
    }

    // Route LMS enrollments to EduVelox
    if (training.sourceType === SourceType.LMS) {
      const tradePerson = await this.tradePersonUserRepo.findById(tradePersonId);
      if (!tradePerson) {
        throw new NotFoundException('TradePerson not found');
      }
      return this.eduveloxService.enrollInLmsCourse(
        tradePersonId,
        trainingId,
        tradePerson.externalId || tradePersonId,
      );
    }

    if (training.sourceType !== SourceType.PDF) {
      throw new BadRequestException('Enrollment is only available for PDF and LMS training materials');
    }

    // Check if already enrolled
    const existing = await this.enrollmentRepo.findOne({
      tradePerson: new Types.ObjectId(tradePersonId),
      training: new Types.ObjectId(trainingId),
    });
    if (existing) {
      throw new BadRequestException('Already enrolled in this training');
    }

    const enrollment = await this.enrollmentRepo.create({
      tradePerson: new Types.ObjectId(tradePersonId),
      training: new Types.ObjectId(trainingId),
      status: EnrollmentStatus.ENROLLED,
      progress: 0,
    });

    this.logger.log(`TradePerson ${tradePersonId} enrolled in training ${trainingId}`);
    return enrollment;
  }

  async updateProgress(tradePersonId: string, trainingId: string, progress: number) {
    const enrollment = await this.enrollmentRepo.findOne({
      tradePerson: new Types.ObjectId(tradePersonId),
      training: new Types.ObjectId(trainingId),
    });
    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    const update: any = { progress };
    if (progress >= 100) {
      update.status = EnrollmentStatus.COMPLETED;
      update.completedAt = new Date();
    } else if (progress > 0) {
      update.status = EnrollmentStatus.IN_PROGRESS;
    }

    const updated = await this.enrollmentRepo.findOneAndUpdate(
      { _id: enrollment._id },
      update,
    );

    this.logger.log(`Progress updated for enrollment ${enrollment._id}: ${progress}%`);
    return updated;
  }

  async myEnrollments(
    tradePersonId: string,
    query: { page?: number; size?: number },
  ) {
    return this.enrollmentRepo.findPaged(
      { tradePerson: new Types.ObjectId(tradePersonId) },
      { page: query.page || 1, size: query.size || 10 },
      undefined,
      { createdAt: -1 },
    );
  }

  async enrollmentDetail(tradePersonId: string, enrollmentId: string) {
    const enrollment = await this.enrollmentRepo.findOne({
      _id: enrollmentId,
      tradePerson: new Types.ObjectId(tradePersonId),
    });
    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }
    return enrollment;
  }
}
