import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { Enrollment } from '../models/enrollment.model';

@Injectable()
export class EnrollmentRepository {
  constructor(@InjectModel(Enrollment.name) private readonly model: Model<Enrollment>) {}

  async findOne(query: any) {
    return this.model.findOne(query).lean();
  }

  async create(doc: Partial<Enrollment>) {
    const d = new this.model(doc);
    return d.save();
  }

  async update(id: string, doc: Partial<Enrollment>) {
    return this.model.findByIdAndUpdate(id, doc, { new: true }).lean();
  }

  async findOneAndUpdate(query: any, doc: Partial<Enrollment>) {
    return this.model.findOneAndUpdate(query, doc, { new: true }).lean();
  }

  async findPaged(
    query: any,
    pageOptions: PageOptions,
    select?: string,
    sort?: any,
  ): Promise<PaginatedResponse<Enrollment[]>> {
    const limit = pageOptions?.size || 10;
    const page = pageOptions?.page || 1;
    const skip = (page - 1) * limit;

    const items = await this.model
      .find(query)
      .limit(limit)
      .skip(skip)
      .sort(sort ?? { createdAt: -1 })
      .select(select)
      .populate({
        path: 'training',
        populate: { path: 'jobTypes' },
      })
      .lean();

    const count = await this.model.countDocuments(query).exec();
    const pageTotal = Math.ceil(count / limit);

    const pagedResponse = new PaginatedResponse<Enrollment[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = limit;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }
}
