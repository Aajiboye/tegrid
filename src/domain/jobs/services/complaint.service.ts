import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { ComplaintRepository } from '../repositories/complaint.repo';
import { JobRequestRepository } from '../repositories/job-request.repo';
import { CreateComplaintDto, UpdateComplaintStatusDto, ComplaintQueryDto } from '../dtos/complaint.dto';
import { ComplaintStatus } from '../enums/complaint.enum';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { PaginatedResponse } from 'src/shared/dtos/pagination';
import { Complaint } from '../models/complaint.model';

@Injectable()
export class ComplaintService {
  constructor(
    private readonly complaintRepository: ComplaintRepository,
    private readonly jobRequestRepository: JobRequestRepository,
  ) {}

  async create(user: any, jobRequestId: string, dto: CreateComplaintDto) {
    // Only Home Owners can file complaints
    if (user.userType !== UserType.HomeOwner) {
      throw new ForbiddenException('Only Trade Residents can file complaints');
    }

    if (!Types.ObjectId.isValid(jobRequestId)) {
      throw new BadRequestException('Invalid job request ID');
    }

    // Find the job request and verify it belongs to this user
    const jobRequest = await this.jobRequestRepository.findById(jobRequestId);
    if (!jobRequest) {
      throw new NotFoundException('Job request not found');
    }

    if (jobRequest.createdBy.toString() !== user._id.toString()) {
      throw new ForbiddenException('You can only file complaints for your own jobs');
    }

    if (!jobRequest.tradespersonId) {
      throw new BadRequestException('No tradesperson assigned to this job');
    }

    const complaint = await this.complaintRepository.create({
      jobRequest: new Types.ObjectId(jobRequestId),
      complainant: new Types.ObjectId(user._id),
      tradePerson: jobRequest.tradespersonId,
      category: dto.category,
      description: dto.description,
      photos: dto.photos || [],
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
    });

    return complaint;
  }

  async listMyComplaints(
    user: any,
    query: ComplaintQueryDto,
  ): Promise<PaginatedResponse<Complaint[]>> {
    const page = query.page || 1;
    const size = query.size || 10;

    return this.complaintRepository.findPagedByComplainant(
      user._id,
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