import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { LmsRegistration } from '../models/lms-registration.model';

@Injectable()
export class LmsRegistrationRepository {
  constructor(
    @InjectModel(LmsRegistration.name) private readonly model: Model<LmsRegistration>,
  ) {}

  async findOne(query: any): Promise<LmsRegistration | null> {
    return this.model.findOne(query).populate('tradePerson').lean();
  }

  async findByTradePersonId(tradePersonId: string): Promise<LmsRegistration | null> {
    return this.model
      .findOne({ tradePerson: new Types.ObjectId(tradePersonId) })
      .populate('tradePerson')
      .lean();
  }

  async create(doc: Partial<LmsRegistration>): Promise<LmsRegistration> {
    const d = new this.model(doc);
    return d.save();
  }

  async findOneAndUpdate(query: any, doc: Partial<LmsRegistration>): Promise<LmsRegistration | null> {
    return this.model.findOneAndUpdate(query, doc, { new: true }).populate('tradePerson').lean();
  }

  async findPaged(
    query: any,
    pageOptions: PageOptions,
    sort?: any,
  ): Promise<PaginatedResponse<LmsRegistration[]>> {
    const limit = pageOptions?.size || 10;
    const page = pageOptions?.page || 1;
    const skip = (page - 1) * limit;

    const items = await this.model
      .find(query)
      .limit(limit)
      .skip(skip)
      .sort(sort ?? { createdAt: -1 })
      .populate('tradePerson', 'email userName phoneNumber mainTradeCategory')
      .lean();

    const count = await this.model.countDocuments(query).exec();
    const pageTotal = Math.ceil(count / limit);

    const pagedResponse = new PaginatedResponse<LmsRegistration[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = limit;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }
}
