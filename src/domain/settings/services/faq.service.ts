import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { FAQRepository } from '../repositories/faq.repo';
import { CreateFaqDto, UpdateFaqDto, ListFaqQueryDto } from '../dtos/faq.dto';

@Injectable()
export class FAQService {
  private readonly logger = new Logger(FAQService.name);

  constructor(private readonly faqRepo: FAQRepository) {}

  async listPublished(query: ListFaqQueryDto) {
    const filter: any = { isPublished: true };
    if (query.category) {
      filter.category = query.category;
    }
    return this.faqRepo.findPaged(filter, { page: query.page || 1, size: query.size || 20 });
  }

  async listAll(query: ListFaqQueryDto) {
    const filter: any = {};
    if (query.category) {
      filter.category = query.category;
    }
    return this.faqRepo.findPaged(filter, { page: query.page || 1, size: query.size || 20 });
  }

  async detail(id: string) {
    const faq = await this.faqRepo.findById(id);
    if (!faq) {
      throw new NotFoundException('FAQ not found');
    }
    return faq;
  }

  async create(dto: CreateFaqDto) {
    const faq = await this.faqRepo.create(dto);
    this.logger.log(`FAQ created: ${faq._id}`);
    return faq;
  }

  async update(id: string, dto: UpdateFaqDto) {
    const existing = await this.faqRepo.findById(id);
    if (!existing) {
      throw new NotFoundException('FAQ not found');
    }
    return this.faqRepo.update(id, dto);
  }

  async delete(id: string) {
    const existing = await this.faqRepo.findById(id);
    if (!existing) {
      throw new NotFoundException('FAQ not found');
    }
    return this.faqRepo.delete(id);
  }
}
