import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { TradePerson } from 'src/domain/identity/models/trade-person-user.model';
import { TradePersonUserRepository } from 'src/domain/identity/repositories/trade-person-user.repo';
import { EduveloxProvider } from '../providers/eduvelox.provider';
import { EduveloxService } from './eduvelox.service';
import { LmsRegistrationRepository } from '../repositories/lms-registration.repo';
import { TrainingRepository } from '../repositories/training.repo';
import { LmsRegistration, LmsEnrollmentEntry } from '../models/lms-registration.model';
import { LmsRegistrationStatus } from '../enums/lms-registration-status.enum';
import {
  LearnerInput,
  Learner,
  EduveloxResponse,
  isEduveloxError,
} from '../dtos/eduvelox.dto';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';

@Injectable()
export class LmsRegistrationService {
  private readonly logger = new Logger(LmsRegistrationService.name);

  constructor(
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly lmsRegistrationRepo: LmsRegistrationRepository,
    private readonly eduveloxProvider: EduveloxProvider,
    private readonly eduveloxService: EduveloxService,
    private readonly trainingRepo: TrainingRepository,
  ) {}

  /**
   * Full pipeline: register a tradeperson as a learner on EduVelox,
   * then enroll them in all published LMS courses matching their main trade category.
   */
  async processTradePersonRegistration(tradePersonId: string): Promise<LmsRegistration> {
    const tradePerson = await this.tradePersonUserRepo.findById(tradePersonId);
    if (!tradePerson) {
      throw new NotFoundException('TradePerson not found');
    }

    // Get or create a registration record
    let registration = await this.lmsRegistrationRepo.findByTradePersonId(tradePersonId);
    if (!registration) {
      registration = await this.lmsRegistrationRepo.create({
        tradePerson: new Types.ObjectId(tradePersonId),
        status: LmsRegistrationStatus.PENDING,
      });
    }

    // Don't reprocess if already enrolled successfully
    if (
      registration.status === LmsRegistrationStatus.ENROLLED &&
      registration.learnerId
    ) {
      this.logger.log(`TradePerson ${tradePersonId} already fully enrolled (learner: ${registration.learnerId})`);
      return registration;
    }

    // Mark as processing
    registration = await this.lmsRegistrationRepo.findOneAndUpdate(
      { _id: registration._id },
      {
        status: LmsRegistrationStatus.PROCESSING,
        lastAttemptAt: new Date(),
        error: null,
      },
    );
    if (!registration) throw new NotFoundException('LmsRegistration not found');

    try {
      // ── Step 1: Register learner on EduVelox ─────────────────────────────
      let learnerId = registration.learnerId;
      if (!learnerId) {
        const learnerInput: LearnerInput = {
          externalUserId: tradePerson.externalId || tradePersonId,
          firstName: tradePerson.userName || tradePerson.email?.split('@')[0] || '',
          email: tradePerson.email,
          phoneNumber: tradePerson.phoneNumber,
          metadata: {
            platform: 'TRADEEXPERTGRID',
            tradePersonId,
          },
          sendWelcomeEmail: false,
        };

        const learnerRes: EduveloxResponse<Learner> = await this.eduveloxProvider.createLearner(learnerInput);
        if (isEduveloxError(learnerRes)) {
          throw new Error(
            learnerRes.error?.message || 'Failed to create EduVelox learner',
          );
        }
        learnerId = (learnerRes as Learner).learnerId;
        this.logger.log(`Learner created on EduVelox: ${learnerId} for TradePerson ${tradePersonId}`);

        // Update registration with learnerId
        registration = await this.lmsRegistrationRepo.findOneAndUpdate(
          { _id: registration._id },
          {
            learnerId,
            status: LmsRegistrationStatus.LEARNER_CREATED,
            registeredAt: new Date(),
          },
        );
        if (!registration) throw new NotFoundException('LmsRegistration not found');
      } else {
        registration = await this.lmsRegistrationRepo.findOneAndUpdate(
          { _id: registration._id },
          { status: LmsRegistrationStatus.LEARNER_CREATED },
        );
        if (!registration) throw new NotFoundException('LmsRegistration not found');
      }

      // ── Step 2: Find published LMS courses matching trade category ────────
      const jobTypeName =
        (tradePerson.mainTradeCategory as any)?.title?.toLowerCase() || '';

      const courseFilter: any = {
        sourceType: 'LMS',
        isPublished: true,
        deletedAt: null,
        externalId: { $exists: true, $ne: null },
      };

      const allAvailableCourses = await this.trainingRepo.findAll(courseFilter);

      // Filter courses that match the tradeperson's main trade category
      const matchingCourses = jobTypeName
        ? allAvailableCourses.filter((course) => {
            const meta = course.metadata || {};
            const categories = meta.categories || [];
            // Match by category name, slug, or the metadata code
            return categories.some(
              (cat: any) =>
                typeof cat === 'string'
                  ? cat.toLowerCase() === jobTypeName
                  : cat.name?.toLowerCase() === jobTypeName ||
                    cat.slug?.toLowerCase() === jobTypeName,
            );
          })
        : [];

      if (matchingCourses.length === 0) {
        this.logger.log(
          `No matching LMS courses for TradePerson ${tradePersonId} (category: ${jobTypeName || 'none'})`,
        );
        registration = await this.lmsRegistrationRepo.findOneAndUpdate(
          { _id: registration._id },
          { status: LmsRegistrationStatus.ENROLLED },
        );
        return registration!;
      }

      this.logger.log(
        `Found ${matchingCourses.length} matching courses for TradePerson ${tradePersonId}`,
      );

      // ── Step 3: Enroll in each matching course ────────────────────────────
      const enrollmentResults: LmsEnrollmentEntry[] = [];
      let hasFailures = false;

      for (const course of matchingCourses) {
        const enrollmentEntry: LmsEnrollmentEntry = {
          courseId: course.externalId!,
          trainingId: course._id!,
          courseTitle: course.title,
          status: 'ENROLLED',
          enrolledAt: new Date(),
        };

        try {
          await this.eduveloxService.enrollInLmsCourse(
            tradePersonId,
            course._id!.toString(),
            tradePerson.externalId || tradePersonId,
          );
          this.logger.log(
            `Enrolled TradePerson ${tradePersonId} in course "${course.title}" (${course.externalId})`,
          );
        } catch (err: any) {
          hasFailures = true;
          enrollmentEntry.status = 'FAILED';
          enrollmentEntry.error = err.message || 'Enrollment failed';
          this.logger.error(
            `Failed to enroll TradePerson ${tradePersonId} in course "${course.title}": ${err.message}`,
          );
        }

        enrollmentResults.push(enrollmentEntry);
      }

      // ── Step 4: Finalize ──────────────────────────────────────────────────
      const finalStatus = hasFailures
        ? LmsRegistrationStatus.PARTIALLY_ENROLLED
        : LmsRegistrationStatus.ENROLLED;

      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        {
          status: finalStatus,
          enrollments: enrollmentResults,
          lastAttemptAt: new Date(),
        },
      );

      this.logger.log(
        `TradePerson ${tradePersonId} LMS registration complete: ${finalStatus} (learner: ${learnerId})`,
      );

      return registration!;
    } catch (err: any) {
      this.logger.error(
        `LMS registration failed for TradePerson ${tradePersonId}: ${err.message}`,
      );

      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        {
          status: LmsRegistrationStatus.FAILED,
          error: err.message || 'Unknown error',
          lastAttemptAt: new Date(),
        },
      );

      return registration!;
    }
  }

  /**
   * Retry the full registration pipeline for a failed tradeperson.
   */
  async retryFailedRegistration(tradePersonId: string): Promise<LmsRegistration> {
    return this.processTradePersonRegistration(tradePersonId);
  }

  /**
   * Retry all failed registrations.
   */
  async batchRetryFailed(): Promise<{ retried: number; failed: number }> {
    const failedRegistrations = await this.lmsRegistrationRepo.findPaged(
      { status: LmsRegistrationStatus.FAILED },
      { page: 1, size: 1000 },
    );

    let retried = 0;
    let failed = 0;

    for (const reg of failedRegistrations.data) {
      try {
        await this.processTradePersonRegistration(reg.tradePerson._id.toString());
        retried++;
      } catch {
        failed++;
      }
    }

    this.logger.log(`Batch retry: ${retried} succeeded, ${failed} still failed`);
    return { retried, failed };
  }

  /**
   * Get registrations with optional status filter, paginated.
   */
  async getRegistrations(
    query: { status?: string; page?: number; size?: number },
  ): Promise<PaginatedResponse<LmsRegistration[]>> {
    const filter: any = {};
    if (query.status) {
      filter.status = query.status;
    }

    return this.lmsRegistrationRepo.findPaged(
      filter,
      { page: query.page || 1, size: query.size || 10 },
      { createdAt: -1 },
    );
  }

  /**
   * Get a single registration record for a tradeperson.
   */
  async getRegistrationByTradePerson(tradePersonId: string): Promise<LmsRegistration | null> {
    return this.lmsRegistrationRepo.findByTradePersonId(tradePersonId);
  }

  /**
   * Register a learner on EduVelox only (standalone step).
   */
  async registerLearnerOnly(tradePersonId: string): Promise<LmsRegistration> {
    const tradePerson = await this.tradePersonUserRepo.findById(tradePersonId);
    if (!tradePerson) {
      throw new NotFoundException('TradePerson not found');
    }

    let registration = await this.lmsRegistrationRepo.findByTradePersonId(tradePersonId);
    if (!registration) {
      registration = await this.lmsRegistrationRepo.create({
        tradePerson: new Types.ObjectId(tradePersonId),
        status: LmsRegistrationStatus.PROCESSING,
        lastAttemptAt: new Date(),
      });
    } else {
      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        { status: LmsRegistrationStatus.PROCESSING, lastAttemptAt: new Date(), error: null },
      );
    }
    if (!registration) throw new NotFoundException('LmsRegistration not found');

    try {
      const learnerInput: LearnerInput = {
        externalUserId: tradePerson.externalId || tradePersonId,
        firstName: tradePerson.userName || tradePerson.email?.split('@')[0] || '',
        email: tradePerson.email,
        phoneNumber: tradePerson.phoneNumber,
        metadata: { platform: 'TRADEEXPERTGRID', tradePersonId },
        sendWelcomeEmail: false,
      };

      const learnerRes: EduveloxResponse<Learner> = await this.eduveloxProvider.createLearner(learnerInput);
      if (isEduveloxError(learnerRes)) {
        throw new Error(learnerRes.error?.message || 'Failed to create EduVelox learner');
      }

      const learnerId = (learnerRes as Learner).learnerId;

      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        {
          learnerId,
          status: LmsRegistrationStatus.LEARNER_CREATED,
          registeredAt: new Date(),
          lastAttemptAt: new Date(),
        },
      );

      this.logger.log(`Learner registered: ${learnerId} for TradePerson ${tradePersonId}`);
      return registration!;
    } catch (err: any) {
      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        { status: LmsRegistrationStatus.FAILED, error: err.message, lastAttemptAt: new Date() },
      );
      return registration!;
    }
  }

  /**
   * Enroll a learner in matching courses only (assumes learner already exists).
   */
  async enrollInMatchingCoursesOnly(tradePersonId: string): Promise<LmsRegistration> {
    const tradePerson = await this.tradePersonUserRepo.findById(tradePersonId);
    if (!tradePerson) {
      throw new NotFoundException('TradePerson not found');
    }

    let registration = await this.lmsRegistrationRepo.findByTradePersonId(tradePersonId);
    if (!registration) {
      throw new NotFoundException(
        'No LMS registration found. Register the learner first.',
      );
    }

    if (!registration.learnerId) {
      throw new NotFoundException(
        'No learnerId found. Register the learner on EduVelox first.',
      );
    }

    const learnerId = registration.learnerId;

    // Find matching courses based on trade category
    const jobTypeName =
      (tradePerson.mainTradeCategory as any)?.title?.toLowerCase() || '';

    const courseFilter: any = {
      sourceType: 'LMS',
      isPublished: true,
      deletedAt: null,
      externalId: { $exists: true, $ne: null },
    };

    const allAvailableCourses = await this.trainingRepo.findAll(courseFilter);

    const matchingCourses = jobTypeName
      ? allAvailableCourses.filter((course) => {
          const meta = course.metadata || {};
          const categories = meta.categories || [];
          return categories.some(
            (cat: any) =>
              typeof cat === 'string'
                ? cat.toLowerCase() === jobTypeName
                : cat.name?.toLowerCase() === jobTypeName ||
                  cat.slug?.toLowerCase() === jobTypeName,
          );
        })
      : [];

    if (matchingCourses.length === 0) {
      this.logger.log(`No matching courses for TradePerson ${tradePersonId}`);
      registration = await this.lmsRegistrationRepo.findOneAndUpdate(
        { _id: registration._id },
        { status: LmsRegistrationStatus.ENROLLED, lastAttemptAt: new Date() },
      );
      return registration!;
    }

    const enrollmentResults: LmsEnrollmentEntry[] = [];
    let hasFailures = false;

    for (const course of matchingCourses) {
      const entry: LmsEnrollmentEntry = {
        courseId: course.externalId!,
        trainingId: course._id!,
        courseTitle: course.title,
        status: 'ENROLLED',
        enrolledAt: new Date(),
      };

      try {
        await this.eduveloxService.enrollInLmsCourse(
          tradePersonId,
          course._id!.toString(),
          tradePerson.externalId || tradePersonId,
        );
      } catch (err: any) {
        hasFailures = true;
        entry.status = 'FAILED';
        entry.error = err.message;
      }

      enrollmentResults.push(entry);
    }

    const finalStatus = hasFailures
      ? LmsRegistrationStatus.PARTIALLY_ENROLLED
      : LmsRegistrationStatus.ENROLLED;

    registration = await this.lmsRegistrationRepo.findOneAndUpdate(
      { _id: registration._id },
      {
        status: finalStatus,
        enrollments: enrollmentResults,
        lastAttemptAt: new Date(),
      },
    );

    return registration!;
  }
}
