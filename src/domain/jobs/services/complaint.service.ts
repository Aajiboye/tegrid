import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ComplaintRepository } from '../repositories/complaint.repo';
import { JobRequestRepository } from '../repositories/job-request.repo';
import { JobRequestQuotationRepository } from '../repositories/job-request-quotation.repo';
import { CreateComplaintDto, UpdateComplaintStatusDto, ComplaintQueryDto } from '../dtos/complaint.dto';
import { ComplaintStatus } from '../enums/complaint.enum';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { PaginatedResponse } from 'src/shared/dtos/pagination';
import { Complaint } from '../models/complaint.model';

const COMPLAINANT_MODEL_MAP: Record<string, 'HomeOwner' | 'TradePerson'> = {
  [UserType.HomeOwner]: 'HomeOwner',
  [UserType.TradesPerson]: 'TradePerson',
  [UserType.TRADESPERSON]: 'TradePerson',
};

@Injectable()
export class ComplaintService {
  constructor(
    private readonly configService: ConfigService,
    private readonly complaintRepository: ComplaintRepository,
    private readonly jobRequestRepository: JobRequestRepository,
    private readonly quotationRepository: JobRequestQuotationRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private getComplainantType(userType: UserType): 'HomeOwner' | 'TradePerson' {
    const modelName = COMPLAINANT_MODEL_MAP[userType];
    if (!modelName) {
      throw new ForbiddenException('Only Home Owners and Tradespeople can file complaints');
    }
    return modelName;
  }

  async create(user: any, jobRequestId: string, dto: CreateComplaintDto) {
    const complainantType = this.getComplainantType(user.userType);

    if (!Types.ObjectId.isValid(jobRequestId)) {
      throw new BadRequestException('Invalid job request ID');
    }

    const jobRequest = await this.jobRequestRepository.findById(jobRequestId);
    if (!jobRequest) {
      throw new NotFoundException('Job request not found');
    }
    if (complainantType === 'HomeOwner') {
      if (jobRequest.createdBy.toString() !== user._id.toString()) {
        throw new ForbiddenException('You can only file complaints for your own jobs');
      }
    } else {
      if (jobRequest?.tradespersonId?.toString() !== user._id.toString()) {
        throw new ForbiddenException('You can only file complaints for jobs you are assigned to');
      }
    }

    let tradespersonId = jobRequest.tradespersonId;
    if (!tradespersonId) {
      // Fallback: look up the accepted or paid quotation for the tradesperson
      const quotation = await this.quotationRepository.findAcceptedByJobRequestId(jobRequestId);
      if (quotation?.tradePerson) {
        tradespersonId = quotation.tradePerson;
      } else {
        throw new BadRequestException('No tradesperson assigned to this job');
      }
    }

    const complaint = await this.complaintRepository.create({
      jobRequest: new Types.ObjectId(jobRequestId),
      complainantType,
      complainant: new Types.ObjectId(user._id),
      tradePerson: tradespersonId,
      category: dto.category,
      description: dto.description,
      photos: dto.photos || [],
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
    });

    // Emit complaint filed event (sends to admin email)
    this.eventEmitter.emit('Send.ComplaintFiled', {
      to: this.configService.get<string>('ADMIN_EMAIL') || 'info@tradeexpertsgrid.com',
      complaintId: complaint._id?.toString() || '',
      category: dto.category,
      complainantName: user.userName || 'A user',
      jobTitle: jobRequest.title || 'Job Request',
      description: dto.description?.substring(0, 500) || '',
      cta_url: `${this.configService.get<string>('frontEndLink') || 'https://www.tradeexpertsgrid.com'}/admin/complaints`,
    });

    return complaint;
  }

  async listMyComplaints(
    user: any,
    query: ComplaintQueryDto,
  ): Promise<PaginatedResponse<Complaint[]>> {
    const page = query.page || 1;
    const size = query.size || 10;
    const complainantType = this.getComplainantType(user.userType);

    return this.complaintRepository.findPagedByComplainant(
      user._id,
      complainantType,
      page,
      size,
      query.status,
    );
  }

  async getMyComplaint(user: any, complaintId: string) {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new BadRequestException('Invalid complaint ID');
    }

    const complaint = await this.complaintRepository.findNonDeletedByIdPopulated(complaintId);
    if (!complaint) {
      throw new NotFoundException('Complaint not found');
    }

    if (complaint.complainant.toString() !== user._id.toString()) {
      throw new ForbiddenException('You can only view your own complaints');
    }

    return complaint;
  }

  // Admin methods

  async adminList(query: ComplaintQueryDto): Promise<PaginatedResponse<Complaint[]>> {
    const page = query.page || 1;
    const size = query.size || 10;

    return this.complaintRepository.findPagedForAdmin(page, size, query.status);
  }

  async adminGetOne(complaintId: string) {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new BadRequestException('Invalid complaint ID');
    }

    const complaint = await this.complaintRepository.findNonDeletedByIdFullAdmin(complaintId);
    if (!complaint) {
      throw new NotFoundException('Complaint not found');
    }

    return complaint;
  }

  async adminUpdateStatus(
    adminId: string,
    complaintId: string,
    dto: UpdateComplaintStatusDto,
  ) {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new BadRequestException('Invalid complaint ID');
    }

    const complaint = await this.complaintRepository.findNonDeletedById(complaintId);
    if (!complaint) {
      throw new NotFoundException('Complaint not found');
    }

    const resolvedBy =
      dto.status === ComplaintStatus.RESOLVED || dto.status === ComplaintStatus.DISMISSED
        ? new Types.ObjectId(adminId)
        : undefined;

    return this.complaintRepository.updateStatus(
      complaintId,
      dto.status,
      dto.adminNotes,
      resolvedBy,
    );
  }

  async adminSoftDelete(adminId: string, complaintId: string) {
    if (!Types.ObjectId.isValid(complaintId)) {
      throw new BadRequestException('Invalid complaint ID');
    }

    const complaint = await this.complaintRepository.findNonDeletedById(complaintId);
    if (!complaint) {
      throw new NotFoundException('Complaint not found');
    }

    await this.complaintRepository.softDelete(complaintId, new Types.ObjectId(adminId));
    return { deleted: true };
  }
}