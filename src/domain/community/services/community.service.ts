import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PostRepository } from '../repositories/post.repository';
import { CommentRepository } from '../repositories/comment.repository';
import { CreatePostDto } from '../dtos/create-post.dto';
import { CreateCommentDto } from '../dtos/create-comment.dto';
import { PostQueryDto } from '../dtos/post-query.dto';
import { Post } from '../models/post.model';
import { Comment } from '../models/comment.model';
import { AuthorType } from '../enums/community.enum';
import { PaginatedResponse } from 'src/shared/dtos/pagination';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { Role } from 'src/domain/identity/enums/roles.enum';

@Injectable()
export class CommunityService {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly commentRepository: CommentRepository,
    @InjectModel(Post.name) private readonly postModel: Model<Post>,
    @InjectModel(Comment.name) private readonly commentModel: Model<Comment>,
  ) {}

  async createPost(user: any, dto: CreatePostDto) {
    const authorType =
      user.userType === UserType.HomeOwner
        ? AuthorType.HOME_OWNER
        : AuthorType.TRADES_PERSON;

    const post = await this.postRepository.create({
      author: new Types.ObjectId(user._id),
      authorType,
      title: dto.title,
      description: dto.description,
      images: dto.images || [],
    });

    return post.toObject();
  }

  async listPosts(user: any, query: PostQueryDto): Promise<PaginatedResponse<any>> {
    const page = query.page || 1;
    const size = query.size || 10;
    const skip = (page - 1) * size;

    // Tradeperson posts are visible only to tradepersons.
    // Resident posts are visible to both residents and tradepersons.
    const filter: any = { deletedAt: null };
    if (user.userType === UserType.HomeOwner) {
      // Residents see only resident (HOME_OWNER) posts
      filter.authorType = AuthorType.HOME_OWNER;
    }
    // Tradepersons see both HOME_OWNER and TRADES_PERSON posts (no authorType filter needed)

    const posts = await this.postModel.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: size },
      {
        $lookup: {
          from: 'homeowners',
          localField: 'author',
          foreignField: '_id',
          as: 'homeOwnerInfo',
        },
      },
      {
        $lookup: {
          from: 'tradepeople',
          localField: 'author',
          foreignField: '_id',
          as: 'tradePersonInfo',
        },
      },
      {
        $addFields: {
          authorInfo: {
            $cond: {
              if: { $gt: [{ $size: '$homeOwnerInfo' }, 0] },
              then: { $arrayElemAt: ['$homeOwnerInfo', 0] },
              else: { $arrayElemAt: ['$tradePersonInfo', 0] },
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          images: 1,
          likeCount: 1,
          commentCount: 1,
          authorType: 1,
          createdAt: 1,
          updatedAt: 1,
          'author._id': '$authorInfo._id',
          'author.userName': '$authorInfo.userName',
          'author.profileAvatar': '$authorInfo.profileAvatar',
          likedByCurrentUser: {
            $in: [new Types.ObjectId(user._id), '$likedBy'],
          },
        },
      },
    ]);

    const countFilter: any = { deletedAt: null };
    if (user.userType === UserType.HomeOwner) {
      countFilter.authorType = AuthorType.HOME_OWNER;
    }
    const total = await this.postRepository.countNonDeleted(countFilter);

    const pageTotal = Math.ceil(total / size) || 1;

    const pagedResponse = new PaginatedResponse<any>();
    pagedResponse.data = posts;
    pagedResponse.page = page;
    pagedResponse.size = size;
    pagedResponse.pageTotal = pageTotal;
    pagedResponse.hasNext = page < pageTotal;
    pagedResponse.hasPrevious = page > 1;

    return pagedResponse;
  }

  async getPost(user: any, postId: string) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new BadRequestException('Invalid post ID');
    }

    // Tradeperson posts are visible only to tradepersons.
    // Resident posts are visible to both residents and tradepersons.
    const matchFilter: any = { _id: new Types.ObjectId(postId), deletedAt: null };
    if (user.userType === UserType.HomeOwner) {
      // Residents can only see resident (HOME_OWNER) posts
      matchFilter.authorType = AuthorType.HOME_OWNER;
    }

    const post = await this.postModel.aggregate([
      { $match: matchFilter },
      {
        $lookup: {
          from: 'homeowners',
          localField: 'author',
          foreignField: '_id',
          as: 'homeOwnerInfo',
        },
      },
      {
        $lookup: {
          from: 'tradepeople',
          localField: 'author',
          foreignField: '_id',
          as: 'tradePersonInfo',
        },
      },
      {
        $addFields: {
          authorInfo: {
            $cond: {
              if: { $gt: [{ $size: '$homeOwnerInfo' }, 0] },
              then: { $arrayElemAt: ['$homeOwnerInfo', 0] },
              else: { $arrayElemAt: ['$tradePersonInfo', 0] },
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          images: 1,
          likeCount: 1,
          commentCount: 1,
          authorType: 1,
          likedBy: 1,
          createdAt: 1,
          updatedAt: 1,
          'author._id': '$authorInfo._id',
          'author.userName': '$authorInfo.userName',
          'author.profileAvatar': '$authorInfo.profileAvatar',
        },
      },
    ]);

    if (!post || post.length === 0) {
      throw new NotFoundException('Post not found');
    }

    const postData = post[0];

    // Fetch comments for this post
    const comments = await this.commentModel.aggregate([
      { $match: { post: new Types.ObjectId(postId), deletedAt: null } },
      { $sort: { createdAt: 1 } },
      {
        $lookup: {
          from: 'homeowners',
          localField: 'author',
          foreignField: '_id',
          as: 'homeOwnerInfo',
        },
      },
      {
        $lookup: {
          from: 'tradepeople',
          localField: 'author',
          foreignField: '_id',
          as: 'tradePersonInfo',
        },
      },
      {
        $addFields: {
          authorInfo: {
            $cond: {
              if: { $gt: [{ $size: '$homeOwnerInfo' }, 0] },
              then: { $arrayElemAt: ['$homeOwnerInfo', 0] },
              else: { $arrayElemAt: ['$tradePersonInfo', 0] },
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          content: 1,
          authorType: 1,
          createdAt: 1,
          updatedAt: 1,
          'author._id': '$authorInfo._id',
          'author.userName': '$authorInfo.userName',
          'author.profileAvatar': '$authorInfo.profileAvatar',
        },
      },
    ]);

    const likedByCurrentUser = postData.likedBy
      ? postData.likedBy.some((id: any) => id.toString() === user._id.toString())
      : false;

    return {
      ...postData,
      likedByCurrentUser,
      comments,
    };
  }

  async toggleLike(user: any, postId: string) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new BadRequestException('Invalid post ID');
    }

    const post = await this.postRepository.findById(postId);
    if (!post || post.deletedAt) {
      throw new NotFoundException('Post not found');
    }

    const userId = new Types.ObjectId(user._id);
    const alreadyLiked = post.likedBy.some((id) => id.toString() === userId.toString());

    if (alreadyLiked) {
      await this.postRepository.decrementLikeCount(postId, userId);
      return { liked: false };
    } else {
      await this.postRepository.incrementLikeCount(postId, userId);
      return { liked: true };
    }
  }

  async addComment(user: any, postId: string, dto: CreateCommentDto) {
    if (!Types.ObjectId.isValid(postId)) {
      throw new BadRequestException('Invalid post ID');
    }

    const post = await this.postRepository.findById(postId);
    if (!post || post.deletedAt) {
      throw new NotFoundException('Post not found');
    }

    const authorType =
      user.userType === UserType.HomeOwner
        ? AuthorType.HOME_OWNER
        : AuthorType.TRADES_PERSON;

    const comment = await this.commentRepository.create({
      post: new Types.ObjectId(postId),
      author: new Types.ObjectId(user._id),
      authorType,
      content: dto.content,
    });

    await this.postRepository.incrementCommentCount(postId);

    const populatedComment = await this.getCommentWithAuthor(comment._id as Types.ObjectId);
    return populatedComment || comment.toObject();
  }

  async deleteComment(user: any, postId: string, commentId: string) {
    if (!Types.ObjectId.isValid(commentId)) {
      throw new BadRequestException('Invalid comment ID');
    }

    const comment = await this.commentRepository.findById(commentId);
    if (!comment || comment.deletedAt) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.author.toString() !== user._id.toString()) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.commentRepository.softDelete(commentId, new Types.ObjectId(user._id));
    await this.postRepository.decrementCommentCount(postId);

    return { deleted: true };
  }

  private async getCommentWithAuthor(commentId: Types.ObjectId) {
    const comments = await this.commentModel.aggregate([
      { $match: { _id: new Types.ObjectId(commentId), deletedAt: null } },
      {
        $lookup: {
          from: 'homeowners',
          localField: 'author',
          foreignField: '_id',
          as: 'homeOwnerInfo',
        },
      },
      {
        $lookup: {
          from: 'tradepeople',
          localField: 'author',
          foreignField: '_id',
          as: 'tradePersonInfo',
        },
      },
      {
        $addFields: {
          authorInfo: {
            $cond: {
              if: { $gt: [{ $size: '$homeOwnerInfo' }, 0] },
              then: { $arrayElemAt: ['$homeOwnerInfo', 0] },
              else: { $arrayElemAt: ['$tradePersonInfo', 0] },
            },
          },
        },
      },
      {
        $project: {
          _id: 1,
          post: 1,
          content: 1,
          authorType: 1,
          createdAt: 1,
          updatedAt: 1,
          'author._id': '$authorInfo._id',
          'author.userName': '$authorInfo.userName',
          'author.profileAvatar': '$authorInfo.profileAvatar',
        },
      },
    ]);

    return comments[0] || null;
  }
}