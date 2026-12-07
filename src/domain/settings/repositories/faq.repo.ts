import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { FAQ } from '../models/faq.model';

@Injectable()
export class FAQRepository {
  constructor(@InjectModel(FAQ.name) private readonly model: Model<FAQ>) {}

  async findAll(query = {}) {
    return this.model.find(query).sort({ sortOrder: 1, createdAt: -1 }).lean();
  }

  async findOne(query: any) {
    return this.model.findOne(query).lean();
  }

  async findById(id: string) {
    return this.model.findById(id).lean();
  }

  async create(doc: Partial<FAQ>) {
    const d = new this.model(doc);
    return d.save();
  }

  async update(id: string, doc: Partial<FAQ>) {
    return this.model.findByIdAndUpdate(id, doc, { new: true }).lean();
  }

  async delete(id: string) {
    return this.model.findByIdAndDelete(id).lean();
  }

  async findPaged(
    query: any,
    pageOptions: PageOptions,
    sort?: any,
  ): Promise<PaginatedResponse<FAQ[]>> {
    const limit = pageOptions?.size || 20;
    const page = pageOptions?.page || 1;
    const skip = (page - 1) * limit;

    const items = await this.model
      .find(query)
      .limit(limit)
      .skip(skip)
      .sort(sort ?? { sortOrder: 1, createdAt: -1 })
      .lean();

    const count = await this.model.countDocuments(query).exec();
    const pageTotal = Math.ceil(count / limit);

    const pagedResponse = new PaginatedResponse<FAQ[]>();
    pagedResponse.data = items;
    pagedResponse.page = page;
    pagedResponse.size = limit;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }
}
