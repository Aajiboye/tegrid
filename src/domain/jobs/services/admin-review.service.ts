import { Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ReviewRepository } from '../repositories/review.repo';
import { JobRequestRepository } from '../repositories/job-request.repo';
import {
  AdminReviewQueryDto,
  AdminReviewItemDto,
  AdminReviewDetailDto,
} from '../dtos/admin-review.dto';

@Injectable()
export class AdminReviewService {
  constructor(
    private readonly reviewRepo: ReviewRepository,
    private readonly jobRequestRepo: JobRequestRepository,
  ) {}

  async list(query: AdminReviewQueryDto) {
    const page = Number(query.page || 1);
    const size = Number(query.size || 20);

    const filter: any = {};
    if (query.userId) {
      filter.$or = [
        { tradePerson: new Types.ObjectId(query.userId) },
        { homeOwner: new Types.ObjectId(query.userId) },
      ];
    }
    if (query.rating) {
      filter.rating = query.rating;
    }
    if (query.isHidden !== undefined) {
      filter.isHidden = query.isHidden;
    }

    const { data, total } = await this.reviewRepo.findAllPaginated(filter, page, size);

    const items: AdminReviewItemDto[] = data.map((doc: any) => ({
      _id: doc._id.toString(),
      rating: doc.rating,
      comment: doc.comment,
      jobRequestId: doc.jobRequest.toString(),
      tradePersonId: doc.tradePerson.toString(),
      homeOwnerId: doc.homeOwner.toString(),
      isHidden: doc.isHidden || false,
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
    }));

    const pageTotal = Math.ceil(total / size) || 1;
    return {
      page,
      size,
      pageTotal,
      total,
      hasNext: page < pageTotal,
      hasPrevious: page > 1,
      data: items,
    };
  }

  async getDetail(reviewId: string): Promise<AdminReviewDetailDto> {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const job = await this.jobRequestRepo.findById(review.jobRequest.toString());

    return {
      _id: review._id.toString(),
      rating: review.rating,
      comment: review.comment,
      jobRequestId: review.jobRequest.toString(),
      tradePersonId: review.tradePerson.toString(),
      homeOwnerId: review.homeOwner.toString(),
      isHidden: review.isHidden || false,
      hiddenAt: review.hiddenAt ? new Date(review.hiddenAt).toISOString() : undefined,
      hiddenBy: review.hiddenBy?.toString(),
      createdAt: review.createdAt ? new Date(review.createdAt).toISOString() : undefined,
      updatedAt: review.updatedAt ? new Date(review.updatedAt).toISOString() : undefined,
      jobTitle: job?.title,
    };
  }

  async hide(reviewId: string, adminId: string): Promise<AdminReviewDetailDto> {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    const updated = await this.reviewRepo.updateById(reviewId, {
      isHidden: true,
      hiddenAt: new Date(),
      hiddenBy: new Types.ObjectId(adminId),
    } as any);

    if (!updated) {
      throw new NotFoundException('Review not found after update');
    }

    return this.getDetail(reviewId);
  }

  async unhide(reviewId: string): Promise<AdminReviewDetailDto> {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    await this.reviewRepo.updateById(reviewId, {
      isHidden: false,
      hiddenAt: undefined,
      hiddenBy: undefined,
    } as any);

    return this.getDetail(reviewId);
  }

  async delete(reviewId: string): Promise<{ _id: string }> {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    await this.reviewRepo.deleteById(reviewId);
    return { _id: reviewId };
  }
}