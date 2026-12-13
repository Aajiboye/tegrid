import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Complaint } from '../models/complaint.model';
import { PaginatedResponse } from 'src/shared/dtos/pagination';
import { ComplaintStatus } from '../enums/complaint.enum';

@Injectable()
export class ComplaintRepository {
  constructor(@InjectModel(Complaint.name) private readonly model: Model<Complaint>) {}

  async create(payload: Partial<Complaint>): Promise<Complaint> {
    const doc = new this.model(payload);
    const saved = await doc.save();
    return saved.toObject();
  }

  async findById(id: string): Promise<Complaint | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model.findById(id).lean();
  }

  async findNonDeletedById(id: string): Promise<Complaint | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model.findOne({ _id: new Types.ObjectId(id), deletedAt: null }).lean();
  }

  async findNonDeletedByIdPopulated(id: string): Promise<Complaint | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model
      .findOne({ _id: new Types.ObjectId(id), deletedAt: null })
      .populate('jobRequest', 'title description status')
      .populate('tradePerson', 'userName profileAvatar _id')
      .lean();
  }

  async findNonDeletedByIdFullAdmin(id: string): Promise<Complaint | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.model
      .findOne({ _id: new Types.ObjectId(id), deletedAt: null })
      .populate('jobRequest')
      .populate('complainant', 'userName profileAvatar email phoneNumber _id')
      .populate('tradePerson', 'userName profileAvatar _id')
      .lean();
  }

  async findPagedByComplainant(
    complainantId: string,
    complainantType: 'HomeOwner' | 'TradePerson',
    page: number,
    size: number,
    status?: ComplaintStatus,
  ): Promise<PaginatedResponse<Complaint[]>> {
    const filter: any = {
      complainant: new Types.ObjectId(complainantId),
      complainantType,
      deletedAt: null,
    };
    if (status) filter.status = status;

    const skip = (page - 1) * size;
    const items = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(size)
      .populate('jobRequest', 'title description status')
      .populate('tradePerson', 'userName profileAvatar _id')
      .lean();

    const total = await this.model.countDocuments(filter);
    const pageTotal = Math.ceil(total / size) || 1;

    const pagedResponse = new PaginatedResponse<Complaint[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = size;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }

  async findPagedForAdmin(
    page: number,
    size: number,
    status?: ComplaintStatus,
  ): Promise<PaginatedResponse<Complaint[]>> {
    const filter: any = { deletedAt: null };
    if (status) filter.status = status;

    const skip = (page - 1) * size;
    const items = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(size)
      .populate('jobRequest', 'title description status')
      .populate('complainant', 'userName profileAvatar email phoneNumber _id')
      .populate('tradePerson', 'userName profileAvatar _id')
      .lean();

    const total = await this.model.countDocuments(filter);
    const pageTotal = Math.ceil(total / size) || 1;

    const pagedResponse = new PaginatedResponse<Complaint[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = size;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < total;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }

  async updateStatus(
    id: string,
    status: ComplaintStatus,
    adminNotes?: string,
    resolvedBy?: Types.ObjectId,
  ) {
    const update: any = { $set: { status } };
    if (adminNotes !== undefined) {
      update.$set.adminNotes = adminNotes;
    }
    if (resolvedBy && (status === ComplaintStatus.RESOLVED || status === ComplaintStatus.DISMISSED)) {
      update.$set.resolvedAt = new Date();
      update.$set.resolvedBy = resolvedBy;
    }
    return this.model.findByIdAndUpdate(id, update, { new: true }).lean();
  }

  async softDelete(id: string, deletedBy: Types.ObjectId) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: { deletedAt: new Date(), deletedBy } },
      { new: true },
    ).lean();
  }
}