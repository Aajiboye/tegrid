import { Injectable, Logger, OnModuleInit, BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Types } from 'mongoose';
import { EduveloxProvider } from '../providers/eduvelox.provider';
import { TrainingRepository } from '../repositories/training.repo';
import { EnrollmentRepository } from '../repositories/enrollment.repo';
import { EnrollmentStatus } from '../enums/enrollment-status.enum';
import {
  EduveloxWebhookPayload,
  EduveloxResponse,
  EduveloxListResponse,
  Course,
  Learner,
  Enrollment,
  LearnerInput,
  CreateEnrollmentPayload,
  EnrollmentCreatedData,
  PaginatedData,
  isEduveloxError,
} from '../dtos/eduvelox.dto';

@Injectable()
export class EduveloxService implements OnModuleInit {
  private readonly logger = new Logger(EduveloxService.name);

  constructor(
    private readonly provider: EduveloxProvider,
    private readonly trainingRepo: TrainingRepository,
    private readonly enrollmentRepo: EnrollmentRepository,
    private readonly config: ConfigService,
  ) {}

  // ── Course sync ─────────────────────────────────────────────────────────

  /**
   * Fetches courses from EduVelox and upserts them into the local Training collection.
   * Courses are matched by `externalId`.
   */
  async syncCourses(page = 0, size = 20): Promise<{ synced: number; total: number }> {
    const response: EduveloxListResponse<Course> = await this.provider.listCourses({ page, size });

    if (isEduveloxError(response)) {
      this.logger.error(`Failed to list courses: ${JSON.stringify(response.error)}`);
      throw new BadRequestException(response.error?.message || 'Failed to fetch courses from EduVelox');
    }

    const { data: courses, pagination } = response as PaginatedData<Course>;
    const total = pagination.totalElements;
    let synced = 0;

    for (const course of courses) {
      // Upsert by externalId (EduVelox courseId)
      const existing = await this.trainingRepo.findOne({ externalId: course.courseId });
      if (existing) {
        // Update metadata and title if changed
        await this.trainingRepo.findOneAndUpdate(
          { _id: existing._id },
          {
            title: course.title,
            description: course.description ?? existing.description,
            duration: course.durationMinutes ?? existing.duration,
            sourceUrl: course.externalEnrollment ? course.courseUrl : existing.sourceUrl,
            metadata: {
              ...(course.categories?.length ? { categories: course.categories } : {}),
              code: course.code,
              certification: course.certification,
              validityMonths: course.validityMonths,
              isActive: course.isActive,
              status: course.status,
              priceType: course.priceType,
              price: course.price,
              currency: course.currency,
              ...(existing.metadata || {}),
            },
          },
        );
      } else {
        // Create a new LMS training record
        await this.trainingRepo.create({
          title: course.title,
          description: course.description,
          sourceType: 'LMS' as any,
          sourceUrl: course.externalEnrollment ? course.courseUrl : null,
          duration: course.durationMinutes ?? undefined,
          externalId: course.courseId,
          metadata: {
            code: course.code,
            categories: course.categories,
            certification: course.certification,
            validityMonths: course.validityMonths,
            isActive: course.isActive,
            status: course.status,
            priceType: course.priceType,
            price: course.price,
            currency: course.currency,
          },
          isPublished: course.isActive && course.status === 'PUBLISHED',
          // createdBy is required — use a placeholder system ObjectId or admin
          createdBy: new Types.ObjectId('000000000000000000000000'),
        });
      }
      synced++;
    }

    this.logger.log(`Synced ${synced}/${total} courses from EduVelox`);
    return { synced, total };
  }

  // ── Enrollment ──────────────────────────────────────────────────────────

  /**
   * Enrolls a tradePerson in an LMS training via EduVelox.
   *
   * 1. Creates/finds the learner on EduVelox (idempotent by externalUserId).
   * 2. Creates the enrollment on EduVelox (idempotent by learner + course).
   * 3. Saves a local enrollment record with the courseUrl for the learner.
   */
  async enrollInLmsCourse(
    tradePersonId: string,
    trainingId: string,
    externalUserId: string,
  ): Promise<any> {
    const training = await this.trainingRepo.findOne({
      _id: trainingId,
      sourceType: 'LMS',
      isPublished: true,
      deletedAt: null,
    });
    if (!training) {
      throw new BadRequestException('LMS training not found');
    }

    if (!training.externalId) {
      throw new BadRequestException('LMS training has no external course ID');
    }

    // 1. Create learner on EduVelox (idempotent — returns existing if already registered)
    const learnerInput: LearnerInput = {
      externalUserId,
      metadata: { platform: 'TRADEEXPERTGRID' },
    };
    const learnerRes: EduveloxResponse<Learner> =
      await this.provider.createLearner(learnerInput);
    if (isEduveloxError(learnerRes)) {
      this.logger.error(`Failed to create EduVelox learner: ${JSON.stringify(learnerRes.error)}`);
      throw new BadRequestException(
        learnerRes.error?.message || 'Failed to create EduVelox learner',
      );
    }
    const { learnerId } = learnerRes as Learner;

    // 2. Create enrollment on EduVelox (idempotent — returns existing if already enrolled)
    const enrollmentPayload: CreateEnrollmentPayload = {
      learnerId,
      courseId: training.externalId,
    };
    const enrollmentRes: EduveloxResponse<Enrollment> =
      await this.provider.createEnrollment(enrollmentPayload);
    if (isEduveloxError(enrollmentRes)) {
      this.logger.error(`Failed to create EduVelox enrollment: ${JSON.stringify(enrollmentRes.error)}`);
      throw new BadRequestException(
        enrollmentRes.error?.message || 'Failed to create EduVelox enrollment',
      );
    }
    const evxEnrollment = enrollmentRes as Enrollment;
    const courseUrl = evxEnrollment.courseUrl;

    // 3. Check for existing local enrollment
    const existing = await this.enrollmentRepo.findOne({
      tradePerson: new Types.ObjectId(tradePersonId),
      training: new Types.ObjectId(trainingId),
    });
    if (existing) {
      // Update with LMS fields if this was previously a LOCAL enrollment
      if (existing.source !== 'LMS') {
        const updated = await this.enrollmentRepo.findOneAndUpdate(
          { _id: existing._id },
          {
            source: 'LMS',
            courseUrl,
            externalLearnerId: learnerId,
            lastSyncedAt: new Date(),
            status: EnrollmentStatus.ENROLLED,
          },
        );
        return updated;
      }
      throw new ConflictException('Already enrolled in this LMS training');
    }

    // Create local enrollment
    const enrollment = await this.enrollmentRepo.create({
      tradePerson: new Types.ObjectId(tradePersonId),
      training: new Types.ObjectId(trainingId),
      status: EnrollmentStatus.ENROLLED,
      progress: 0,
      source: 'LMS',
      courseUrl,
      externalLearnerId: learnerId,
      lastSyncedAt: new Date(),
    });

    this.logger.log(
      `TradePerson ${tradePersonId} enrolled in LMS course ${trainingId} (EduVelox learner: ${learnerId})`,
    );
    return enrollment;
  }

  // ── Webhook handling ────────────────────────────────────────────────────

  /**
   * Processes an incoming EduVelox webhook payload.
   * Delegates to the specific handler based on `eventType`.
   */
  async handleWebhook(payload: EduveloxWebhookPayload): Promise<void> {
    const { eventType, data } = payload;

    this.logger.log(`Processing EduVelox webhook: ${eventType}`);

    switch (eventType) {
      case 'course.enrollment.created':
        await this.handleEnrollmentCreated(data as EnrollmentCreatedData);
        break;

      case 'course.progress.updated':
        await this.handleProgressUpdated(data);
        break;

      case 'course.completed':
        await this.handleCourseCompleted(data);
        break;

      case 'course.enrollment.cancelled':
        await this.handleEnrollmentCancelled(data);
        break;

      case 'assessment.passed':
      case 'assessment.failed':
        await this.handleAssessmentResult(eventType, data);
        break;

      case 'certificate.issued':
      case 'certificate.renewed':
      case 'certificate.revoked':
      case 'certificate.expired':
        await this.handleCertificateEvent(eventType, data);
        break;

      default:
        this.logger.warn(`Unknown EduVelox webhook event type: ${eventType}`);
    }
  }

  private async handleEnrollmentCreated(data: EnrollmentCreatedData): Promise<void> {
    // Update the local enrollment record with the courseUrl if not already set
    // Match by externalLearnerId (maps to learnerId from EduVelox) or externalUserId
    const enrollment = await this.enrollmentRepo.findOne({
      externalLearnerId: data.learnerId,
    });
    if (enrollment) {
      if (!enrollment.courseUrl && data.courseUrl) {
        await this.enrollmentRepo.findOneAndUpdate(
          { _id: enrollment._id },
          { courseUrl: data.courseUrl, lastSyncedAt: new Date() },
        );
      }
    } else {
      this.logger.warn(`No local enrollment found for EduVelox learner ${data.learnerId}`);
    }
  }

  private async handleProgressUpdated(data: any): Promise<void> {
    const enrollment = await this.enrollmentRepo.findOne({
      externalLearnerId: data.learnerId,
    });
    if (!enrollment) {
      this.logger.warn(`No local enrollment for learner ${data.learnerId}`);
      return;
    }

    const progress = Math.min(Math.max(data.progress ?? 0, 0), 100);
    const update: any = { progress, lastSyncedAt: new Date() };

    if (progress >= 100) {
      update.status = EnrollmentStatus.COMPLETED;
      update.completedAt = new Date();
    } else if (progress > 0) {
      update.status = EnrollmentStatus.IN_PROGRESS;
    }

    await this.enrollmentRepo.findOneAndUpdate({ _id: enrollment._id }, update);
    this.logger.log(`Progress synced for enrollment ${enrollment._id}: ${progress}%`);
  }

  private async handleCourseCompleted(data: any): Promise<void> {
    const enrollment = await this.enrollmentRepo.findOne({
      externalLearnerId: data.learnerId,
    });
    if (enrollment) {
      await this.enrollmentRepo.findOneAndUpdate(
        { _id: enrollment._id },
        {
          status: EnrollmentStatus.COMPLETED,
          progress: 100,
          completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
          lastSyncedAt: new Date(),
        },
      );
      this.logger.log(`Enrollment ${enrollment._id} marked completed via webhook`);
    }
  }

  private async handleEnrollmentCancelled(data: any): Promise<void> {
    const enrollment = await this.enrollmentRepo.findOne({
      externalLearnerId: data.learnerId,
    });
    if (enrollment) {
      await this.enrollmentRepo.findOneAndUpdate(
        { _id: enrollment._id },
        {
          status: EnrollmentStatus.CANCELLED,
          lastSyncedAt: new Date(),
        },
      );
      this.logger.log(`Enrollment ${enrollment._id} cancelled via webhook`);
    }
  }

  private async handleAssessmentResult(eventType: string, data: any): Promise<void> {
    // For MVP, simply log the assessment. Could extend to store assessment results.
    this.logger.log(
      `Assessment ${eventType === 'assessment.passed' ? 'passed' : 'failed'} for learner ${data.learnerId} on course ${data.courseId}`,
    );
  }

  private async handleCertificateEvent(eventType: string, data: any): Promise<void> {
    // For MVP, simply log certificate events. Could extend to store certificate references.
    this.logger.log(
      `Certificate ${eventType.replace('certificate.', '')} for learner ${data.learnerId} (cert: ${data.certificateId})`,
    );
  }

  // ── Scheduled sync ────────────────────────────────────────────────────

  /**
   * Runs every 6 hours to sync courses from EduVelox.
   * Iterates through pages to get all courses.
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async syncCoursesJob(): Promise<void> {
    this.logger.log('Starting scheduled EduVelox course sync');
    let page = 0;
    let totalSynced = 0;
    let totalAvailable = 0;

    try {
      do {
        const result = await this.syncCourses(page, 100);
        totalSynced += result.synced;
        totalAvailable = result.total;
        page++;
      } while (totalSynced < totalAvailable);

      // Evict stale dedup entries
      this.provider.evictStaleDedupEntries();

      this.logger.log(`Scheduled sync complete: ${totalSynced}/${totalAvailable} courses synced`);
    } catch (err) {
      this.logger.error(`Scheduled sync failed at page ${page}:`, (err as Error).message);
    }
  }

  /** Called once at module init to sync on startup. */
  async onModuleInit(): Promise<void> {
    if (this.config.get<string>('eduvelox.baseUrl')) {
      this.logger.log('EduVelox configured — running initial course sync');
      await this.syncCoursesJob().catch((err) =>
        this.logger.error('Initial sync failed:', (err as Error).message),
      );
    } else {
      this.logger.log('EduVelox not configured — skipping initial sync');
    }
  }
}
