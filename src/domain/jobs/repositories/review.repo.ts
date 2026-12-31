import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model, Types } from "mongoose";
import { Review } from "../models/review.model";

@Injectable()
export class ReviewRepository {
  constructor(@InjectModel(Review.name) private readonly model: Model<Review>) {}

  async create(payload: Partial<Review>): Promise<Review> {
    const doc = new this.model(payload);
    return doc.save();
  }

  async findById(id: string): Promise<Review | null> {
    return this.model.findById(id).lean();
  }

  async findByJobRequestId(jobRequestId: string): Promise<Review | null> {
    return this.model.findOne({ jobRequest: new Types.ObjectId(jobRequestId) }).lean();
  }

  async findByHomeOwnerAndJobRequest(homeOwnerId: string, jobRequestId: string): Promise<Review | null> {
    return this.model
      .findOne({
        homeOwner: new Types.ObjectId(homeOwnerId),
        jobRequest: new Types.ObjectId(jobRequestId),
      })
      .lean();
  }

  async findByTradePersonId(tradePersonId: string): Promise<Review[]> {
    return this.model
      .find({ tradePerson: new Types.ObjectId(tradePersonId) })
      .sort({ createdAt: -1 })
      .lean();
  }

  async getAverageRating(tradePersonId: string): Promise<number> {
    const result = await this.model.aggregate([
      { $match: { tradePerson: new Types.ObjectId(tradePersonId) } },
      { $group: { _id: null, averageRating: { $avg: "$rating" } } },
    ]);
    return result[0]?.averageRating || 0;
  }

  async findAllPaginated(
    filter: FilterQuery<Review>,
    page: number,
    size: number,
  ): Promise<{ data: Review[]; total: number }> {
    const [data, total] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  async updateById(id: string, update: Partial<Review>): Promise<Review | null> {
    return this.model.findByIdAndUpdate(id, update, { new: true }).lean();
  }

  async deleteById(id: string): Promise<Review | null> {
    return this.model.findByIdAndDelete(id).lean();
  }
}
