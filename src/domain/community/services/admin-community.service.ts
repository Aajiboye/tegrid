import { Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PostRepository } from '../repositories/post.repository';
import { CommentRepository } from '../repositories/comment.repository';

@Injectable()
export class AdminCommunityService {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly commentRepository: CommentRepository,
  ) {}

  async softDeletePost(postId: string, adminId: string) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new NotFoundException('Invalid post ID');
    }

    const post = await this.postRepository.findById(postId);
    if (!post || post.deletedAt) {
      throw new NotFoundException('Post not found');
    }

    await this.postRepository.softDelete(postId, new Types.ObjectId(adminId));
    return { deleted: true };
  }

  async softDeleteComment(commentId: string, adminId: string) {
    if (!Types.ObjectId.isValid(commentId)) {
      throw new NotFoundException('Invalid comment ID');
    }

    const comment = await this.commentRepository.findById(commentId);
    if (!comment || comment.deletedAt) {
      throw new NotFoundException('Comment not found');
    }

    await this.commentRepository.softDelete(commentId, new Types.ObjectId(adminId));
    return { deleted: true };
  }
}