import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { TrainingRepository } from '../repositories/training.repo';
import { CreateTrainingDto, UpdateTrainingDto } from '../dtos/training.dto';
import { Types } from 'mongoose';

@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(private readonly trainingRepo: TrainingRepository) {}

  async create(dto: CreateTrainingDto, adminId: string) {
    const payload: any = {
      title: dto.title,
      description: dto.description,
      sourceType: dto.sourceType,
      sourceUrl: dto.sourceUrl,
      fileUrl: dto.fileUrl,
      duration: dto.duration,
      createdBy: new Types.ObjectId(adminId),
    };

    if (dto.jobTypes && dto.jobTypes.length > 0) {
      payload.jobTypes = dto.jobTypes.map((id) => new Types.ObjectId(id));
    }

    const training = await this.trainingRepo.create(payload);
    this.logger.log(`Training created: ${training._id}`);
    return training;
  }

  async update(id: string, dto: UpdateTrainingDto) {
    const existing = await this.trainingRepo.findById(id);
    if (!existing) {
      throw new NotFoundException('Training not found');
    }

    const payload: any = {};
    if (dto.title !== undefined) payload.title = dto.title;
    if (dto.description !== undefined) payload.description = dto.description;
    if (dto.sourceType !== undefined) payload.sourceType = dto.sourceType;
    if (dto.sourceUrl !== undefined) payload.sourceUrl = dto.sourceUrl;
    if (dto.fileUrl !== undefined) payload.fileUrl = dto.fileUrl;
    if (dto.duration !== undefined) payload.duration = dto.duration;
    if (dto.isPublished !== undefined) payload.isPublished = dto.isPublished;
    if (dto.jobTypes !== undefined) {
      payload.jobTypes = dto.jobTypes.map((id) => new Types.ObjectId(id));
    }

    const updated = await this.trainingRepo.update(id, payload);
    this.logger.log(`Training updated: ${id}`);
    return updated;
  }

  async list(query: { sourceType?: string; page?: number; size?: number }) {
    const filter: any = { deletedAt: null };
    if (query.sourceType) {
      filter.sourceType = query.sourceType;
    }

    return this.trainingRepo.findPaged(
      filter,
      { page: query.page || 1, size: query.size || 10 },
      null,
      { createdAt: -1 },
    );
  }

  async detail(id: string) {
    const training = await this.trainingRepo.findById(id);
    if (!training) {
      throw new NotFoundException('Training not found');
    }
    return training;
  }

  async softDelete(id: string) {
    const existing = await this.trainingRepo.findById(id);
    if (!existing) {
      throw new NotFoundException('Training not found');
    }
    return this.trainingRepo.softDelete(id);
  }

  async togglePublish(id: string) {
    const existing = await this.trainingRepo.findById(id);
    if (!existing) {
      throw new NotFoundException('Training not found');
    }
    return this.trainingRepo.update(id, { isPublished: !existing.isPublished });
  }
}
