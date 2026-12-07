import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Comment } from '../models/comment.model';

@Injectable()
export class CommentRepository {
  constructor(@InjectModel(Comment.name) private readonly model: Model<Comment>) {}

  async create(payload: Partial<Comment>) {
    const doc = new this.model(payload);
    return doc.save();
  }

  async findById(id: string) {
    return this.model.findById(id).exec();
  }

  async findNonDeletedByPost(postId: string, options: { skip?: number; limit?: number } = {}) {
    const q = this.model
      .find({ post: new Types.ObjectId(postId), deletedAt: null })
      .sort({ createdAt: 1 });
    if (options.skip) q.skip(options.skip);
    if (options.limit) q.limit(options.limit);
    return q.lean();
  }

  async countNonDeletedByPost(postId: string) {
    return this.model.countDocuments({ post: new Types.ObjectId(postId), deletedAt: null });
  }

  async update(id: string, payload: Partial<Comment>) {
    return this.model.findByIdAndUpdate(id, { $set: payload }, { new: true }).lean();
  }

  async softDelete(id: string, deletedBy: Types.ObjectId) {
    return this.model.findByIdAndUpdate(
      id,
      { $set: { deletedAt: new Date(), deletedBy } },
      { new: true },
    ).lean();
  }
}