import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { FAQService } from '../services/faq.service';
import { ListFaqQueryDto } from '../dtos/faq.dto';

@ApiTags('FAQ')
@Controller('v1/faqs')
export class FAQController {
  constructor(private readonly faqService: FAQService) {}

  @Get()
  @ApiOperation({ summary: 'List published FAQs' })
  @ApiQuery({ name: 'category', required: false, description: 'Filter by category' })
  async list(@Query() query: ListFaqQueryDto) {
    const res = await this.faqService.listPublished(query);
    return adaptResponse(res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get FAQ detail' })
  async detail(@Param('id') id: string) {
    const res = await this.faqService.detail(id);
    return adaptResponse(res);
  }
}
