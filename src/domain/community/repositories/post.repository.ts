import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Post } from '../models/post.model';

@Injectable()
export class PostRepository {
  constructor(@InjectModel(Post.name) private readonly model: Model<Post>) {}

  async create(payload: Partial<Post>) {
    const doc = new this.model(payload);
    return doc.save();
  }

  async findById(id: string) {
    return this.model.findById(id).exec();
  }

  async findByIdLean(id: string) {
    return this.model.findById(id).lean();
  }

  async findNonDeleted(query: any, options: { skip?: number; limit?: number; sort?: any } = {}) {
    const q = this.model.find({ ...query, deletedAt: null });
    if (options.sort) q.sort(options.sort);
    else q.sort({ createdAt: -1 });
    if (options.skip) q.skip(options.skip);
    if (options.limit) q.limit(options.limit);
    return q.lean();
  }

  async countNonDeleted(query: any) {
    return this.model.countDocuments({ ...query, deletedAt: null });
  }

  async update(id: string, payload: Partial<Post>) {
    return this.model.findByIdAndUpdate(id, { $set: payload }, { new: true }).lean();
  }

  async incrementLikeCount(id: string, userId: Types.ObjectId) {
    return this.model.findByIdAndUpdate(
      id,
      {
        $inc: { likeCount: 1 },
        $push: { likedBy: userId },
      },
      { new: true },
    ).lean();
  }

  async decrementLikeCount(id: string, userId: Types.ObjectId) {
    return this.model.findByIdAndUpdate(
      id,
      {
        $inc: { likeCount: -1 },
        $pull: { likedBy: userId },
      },
      { new: true },
    ).lean();
  }

  async incrementCommentCount(id: string) {
    return this.model.findByIdAndUpdate(id, { $inc: { commentCount: 1 } }, { new: true }).lean();
  }

  async decrementCommentCount(id: string) {
    return this.model.findByIdAndUpdate(id, { $inc: { commentCount: -1 } }, { new: true }).lean();
  }

  async softDelete(id: string, deletedBy: Types.ObjectId) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: { deletedAt: new Date(), deletedBy } },
      { new: true },
    ).lean();
  }
}