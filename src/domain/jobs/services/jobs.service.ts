import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JobTypeRepository } from '../repositories/job-type.repo';
import { JobRequestRepository } from '../repositories/job-request.repo';
import { CreateJobRequestDto, JobRequestResponseDto } from '../dtos/job-request.dto';
import { Types } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { HomeOwner } from 'src/domain/identity/models/home-owner-user.model';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { TradePersonUserRepository } from '../../identity/repositories/trade-person-user.repo';
import { HomeOwnerKycService } from 'src/domain/identity/services/home-owner-kyc.service';
import { TradePersonKycService } from 'src/domain/identity/services/trade-person-kyc.service';
import { TradePersonKycRepository } from '../../identity/repositories/trade-person-kyc.repo';
import { NotificationService } from '../../notifications/services/notification.service';
import { SettingsCheckerService } from 'src/domain/settings/services/settings-checker.service';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly jobTypeRepo: JobTypeRepository,
    private readonly jobReqRepo: JobRequestRepository,
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly tradePersonKycRepo: TradePersonKycRepository,
    private readonly homeOwnerKycService: HomeOwnerKycService,
    private readonly tradePersonKycService: TradePersonKycService,
    private readonly notificationService: NotificationService,
    private readonly configService: ConfigService,
    private readonly settingsChecker: SettingsCheckerService,
  ) {}

  private mapJobRequestToDto(it: any) {
    return {
      _id: it._id?.toString(),
      title: it.title,
      description: it.description,
      budget: it.budget,
      currency: it.currency,
      preferredDate: it.preferredDate ? new Date(it.preferredDate).toISOString() : undefined,
      preferredTime: it.preferredTime,
      homeAddress: it.homeAddress,
      location: it.location,
      photos: it.photos || [],
      visibility: it.visibility,
      jobType: it.jobType,
      createdBy: it.createdBy,
      tradespersonId: it.tradespersonId ? it.tradespersonId.toString() : undefined,
      createdAt: it.createdAt ? new Date(it.createdAt).toISOString() : undefined,
      status: it.status,
    };
  }

  async seedDefaultJobTypes() {
    const defaults = ['Plumbing', 'Carpentry', 'Electrical', 'Painting'];
    for (const title of defaults) {
      const existing = await this.jobTypeRepo.findOne({ title });
      if (!existing) await this.jobTypeRepo.create({ title });
    }
  }

  async createJobRequest(user: HomeOwner, dto: CreateJobRequestDto) {
    const userKycProfile = await this.homeOwnerKycService.getKycProfile(user);
    if(userKycProfile.status !== 'APPROVED') {
      throw new BadRequestException('User KYC must be verified to create a job request');
    }

        // validate jobType exists
    const jt = await this.jobTypeRepo.findOne({ _id: dto.jobTypeId });
    if (!jt) throw new NotFoundException('Job type not found');

    // validate tradespersonId if provided
    if (dto.visibility === 'PRIVATE' && !dto.tradespersonId) {
     throw new BadRequestException('tradespersonId must be provided for PRIVATE visibility');
    }

    if(dto.tradespersonId === user._id.toString()) {
      throw new BadRequestException('tradespersonId cannot be the same as the user');
    }

    if (dto.visibility === 'PRIVATE' && dto.tradespersonId) {
      const tradePerson = await this.tradePersonUserRepo.findById(dto.tradespersonId);
      if (!tradePerson) {
        throw new BadRequestException('Invalid tradespersonId');
      }
      const kycStatus = await this.tradePersonKycService.getKycStatus(tradePerson);
      const isKycComplete = Object.values(kycStatus).every(Boolean);
      if (!isKycComplete) {
        throw new BadRequestException('Tradesperson KYC is incomplete. Cannot assign private job.');
      }
      const kycProfile = await this.tradePersonKycService.getKycProfile(tradePerson);
      if (kycProfile.status !== 'APPROVED') {
        throw new BadRequestException('Tradesperson KYC is not approved. Cannot assign private job.');
      }
    }

    if(dto.preferredDate < new Date().toISOString()) {
      throw new BadRequestException('preferredDate cannot be in the past');
    }

    const payload: any = {
      jobType: new Types.ObjectId(dto.jobTypeId),
      title: dto.title,
      description: dto.description,
      budget: dto.budget,
      currency: dto.currency || 'NGN',
      preferredDate: dto.preferredDate ? new Date(dto.preferredDate) : undefined,
      preferredTime: dto.preferredTime,
      homeAddress: dto.homeAddress,
      location:
        dto.locationCoordinates?.length === 2
          ? { type: 'Point', coordinates: dto.locationCoordinates }
          : undefined,
      photos: dto.photos || [],
      visibility: dto.visibility || 'PUBLIC',
      tradespersonId: dto.tradespersonId && dto.visibility === 'PRIVATE' ? new Types.ObjectId(dto.tradespersonId) : undefined,
      createdBy: new Types.ObjectId(user._id),
    };

    // Business rule: preferredDate cannot be in the past
    if (payload.preferredDate) {
      const now = new Date();
      const preferred = new Date(payload.preferredDate);
      if (preferred.setHours(0, 0, 0, 0) < now.setHours(0, 0, 0, 0)) {
        throw new BadRequestException('preferredDate cannot be in the past');
      }
    }

    // Business rule: if visibility is PRIVATE, tradespersonId must be provided
    if (payload.visibility === 'PRIVATE' && !payload.tradespersonId) {
      throw new BadRequestException('tradespersonId must be provided for PRIVATE visibility');
    }

    const doc = await this.jobReqRepo.create(payload);

    if (payload.visibility === 'PRIVATE' && dto.tradespersonId) {
      const canNotify = await this.settingsChecker.canNotify(dto.tradespersonId, UserType.TRADESPERSON, 'jobUpdates');
      if (!canNotify) {
        this.logger.log(`Skipping JOB_MATCHED notification for ${dto.tradespersonId}: jobUpdates disabled`);
      } else {
        await this.notificationService.create({
          userId: dto.tradespersonId,
          userType: UserType.TRADESPERSON,
          type: 'JOB_MATCHED',
          title: 'New job matched for you',
          message: `A new private job "${doc.title}" has been matched to you.`,
          data: {
            jobRequestId: doc._id.toString(),
            screen: 'JobDetails',
          },
        });
      }
    }

    if (payload.visibility === 'PUBLIC' && doc.location?.coordinates?.length === 2) {
      const radiusKm = this.configService.get<number>('serviceRadiusKm') || 10;
      const maxDistanceMeters = radiusKm * 1000;
      const nearbyKycProfiles = await this.tradePersonKycRepo.findNearLocationWithUser(
        doc.location.coordinates,
        maxDistanceMeters,
      );

      for (const kycProfile of nearbyKycProfiles) {
        const tradePerson = (kycProfile as any).user;
        if (!tradePerson || tradePerson.deletedAt) continue;
        const tradePersonMainTradeId =
          tradePerson.mainTradeCategory?._id?.toString() ||
          tradePerson.mainTradeCategory?.toString();
        if (tradePersonMainTradeId !== doc.jobType.toString()) continue;

        const canNotify = await this.settingsChecker.canNotify(
          tradePerson._id.toString(),
          UserType.TRADESPERSON,
          'jobUpdates',
        );
        if (!canNotify) continue;

        await this.notificationService.create({
          userId: tradePerson._id.toString(),
          userType: UserType.TRADESPERSON,
          type: 'JOB_MATCHED',
          title: 'New job matched for you',
          message: `A new job "${doc.title}" matching your trade has been posted near you.`,
          data: {
            jobRequestId: doc._id.toString(),
            screen: 'JobDetails',
          },
        });
      }
    }

    return this.mapJobRequestToDto(doc);
  }

  async listForUser(user: any, pageOptions: PageOptions, search?: string): Promise<PaginatedResponse<JobRequestResponseDto[]>> {
    const query: any = {};
    if (search) query['title'] = { $regex: search, $options: 'i' };
    if (user.userType === UserType.TRADESPERSON) {
      const privateAssignedFilter = {
        visibility: 'PRIVATE',
        tradespersonId: new Types.ObjectId(user._id),
      };

      // Check if the trade person has disabled location sharing
      const shareLocation = await this.settingsChecker.hasPrivacy(user._id, UserType.TRADESPERSON, 'shareLocation');

      let kycLocation: { type: 'Point'; coordinates: [number, number] } | null = null;
      let additionalServiceAreas: { type: 'Point'; coordinates: [number, number] }[] = [];
      if (shareLocation) {
        try {
          const kycProfile = await this.tradePersonKycService.getKycProfile(user as any);
          kycLocation = kycProfile?.location || null;
          additionalServiceAreas = (kycProfile?.serviceAreas || [])
            .map((area: any) => area?.location)
            .filter((loc: any) => loc?.coordinates?.length === 2);
        } catch {
          kycLocation = null;
          additionalServiceAreas = [];
        }
      }

      const allServiceLocations = [
        ...(kycLocation?.coordinates?.length === 2 ? [kycLocation] : []),
        ...additionalServiceAreas,
      ];

      if (allServiceLocations.length > 0) {
        const radiusKm = this.configService.get<number>('serviceRadiusKm') || 10;
        const maxDistanceMeters = radiusKm * 1000;
        const earthRadiusMeters = 6378100;
        const radiusInRadians = maxDistanceMeters / earthRadiusMeters;

        const publicGeoFilters = allServiceLocations.map((loc) => ({
          location: {
            $geoWithin: {
              $centerSphere: [loc.coordinates, radiusInRadians],
            },
          },
        }));

        query['$or'] = [
          privateAssignedFilter,
          {
            visibility: 'PUBLIC',
            $or: publicGeoFilters,
          },
        ];
      } else {
        // If no service location is configured, tradesperson should only see jobs explicitly assigned to them.
        query['$or'] = [privateAssignedFilter];
      }
    } else {
      query['visibility'] = 'PUBLIC';
      query['createdBy'] = new Types.ObjectId(user._id);
    }

    const paged = await this.jobReqRepo.findPaged(query, pageOptions, undefined, { createdAt: -1 });
    const mapped = new PaginatedResponse<JobRequestResponseDto[]>();
    mapped.page = paged.page;
    mapped.size = paged.size;
    mapped.pageTotal = paged.pageTotal;
    mapped.hasNext = paged.hasNext;
    mapped.hasPrevious = paged.hasPrevious;
    mapped.data = (paged.data || []).map((it: any) => this.mapJobRequestToDto(it));
    return mapped;
  }

  async adminList(pageOptions: PageOptions, search?: string): Promise<PaginatedResponse<JobRequestResponseDto[]>> {
    const query: any = {};
    if (search) query['title'] = { $regex: search, $options: 'i' };
    const paged = await this.jobReqRepo.findPaged(query, pageOptions, undefined, { createdAt: -1 });
    const mapped = new PaginatedResponse<JobRequestResponseDto[]>();
    mapped.page = paged.page;
    mapped.size = paged.size;
    mapped.pageTotal = paged.pageTotal;
    mapped.hasNext = paged.hasNext;
    mapped.hasPrevious = paged.hasPrevious;
    mapped.data = (paged.data || []).map((it: any) => this.mapJobRequestToDto(it));
    return mapped;
  }
}
