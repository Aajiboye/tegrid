import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { Training } from '../models/training.model';

@Injectable()
export class TrainingRepository {
  constructor(@InjectModel(Training.name) private readonly model: Model<Training>) {}

  async findAll(query = {}) {
    return this.model.find(query).lean();
  }

  async findOne(query: any) {
    return this.model.findOne(query).lean();
  }

  async findById(id: string) {
    return this.model.findById(id).lean();
  }

  async create(doc: Partial<Training>) {
    const d = new this.model(doc);
    return d.save();
  }

  async update(id: string, doc: Partial<Training>) {
    return this.model.findByIdAndUpdate(id, doc, { new: true }).lean();
  }

  async softDelete(id: string) {
    return this.model.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true }).lean();
  }

  async findOneAndUpdate(query: any, doc: Partial<Training>) {
    return this.model.findOneAndUpdate(query, doc, { new: true }).lean();
  }

  async findPaged(
    query: any,
    pageOptions: PageOptions,
    select?: string,
    sort?: any,
  ): Promise<PaginatedResponse<Training[]>> {
    const limit = pageOptions?.size || 10;
    const page = pageOptions?.page || 1;
    const skip = (page - 1) * limit;

    const items = await this.model
      .find(query)
      .limit(limit)
      .skip(skip)
      .sort(sort ?? { createdAt: -1 })
      .select(select)
      .populate('jobTypes')
      .populate('createdBy', 'email')
      .lean();

    const count = await this.model.countDocuments(query).exec();
    const pageTotal = Math.ceil(count / limit);

    const pagedResponse = new PaginatedResponse<Training[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = limit;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }
}
