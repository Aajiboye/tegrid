import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { FAQService } from '../services/faq.service';
import { CreateFaqDto, UpdateFaqDto, ListFaqQueryDto } from '../dtos/faq.dto';

@ApiTags('Admin - FAQ')
@ApiBearerAuth()
@Controller('v1/admin/faqs')
@UseGuards(AuthGuard, RoleGuard)
export class AdminFaqController {
  constructor(private readonly faqService: FAQService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new FAQ' })
  async create(@Body() dto: CreateFaqDto) {
    const res = await this.faqService.create(dto);
    return adaptResponse(res, 'FAQ created successfully');
  }

  @Get()
  @ApiOperation({ summary: 'List all FAQs (including unpublished)' })
  async list(@Query() query: ListFaqQueryDto) {
    const res = await this.faqService.listAll(query);
    return adaptResponse(res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get FAQ detail' })
  async detail(@Param('id') id: string) {
    const res = await this.faqService.detail(id);
    return adaptResponse(res);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update FAQ' })
  async update(@Param('id') id: string, @Body() dto: UpdateFaqDto) {
    const res = await this.faqService.update(id, dto);
    return adaptResponse(res, 'FAQ updated successfully');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete FAQ' })
  async delete(@Param('id') id: string) {
    await this.faqService.delete(id);
    return adaptResponse(null, 'FAQ deleted successfully');
  }
}
