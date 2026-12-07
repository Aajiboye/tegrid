import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { TrainingService } from '../services/training.service';
import { CreateTrainingDto, ListTrainingQueryDto, UpdateTrainingDto } from '../dtos/training.dto';
import { user } from 'src/decorators/user.decorator';

@ApiTags('Admin - Training')
@ApiBearerAuth()
@Controller('v1/admin/training')
@UseGuards(AuthGuard, RoleGuard)
export class AdminTrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new training resource' })
  async create(@Body() dto: CreateTrainingDto, @user() admin: any) {
    const res = await this.trainingService.create(dto, admin._id || admin.id);
    return adaptResponse(res, 'Training created successfully');
  }

  @Get()
  @ApiOperation({ summary: 'List all trainings (admin)' })
  @ApiQuery({ name: 'sourceType', required: false, enum: ['LMS', 'PDF', 'VIDEO'] })
  async list(@Query() query: ListTrainingQueryDto) {
    const res = await this.trainingService.list(query);
    return adaptResponse(res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get training detail (admin)' })
  async detail(@Param('id') id: string) {
    const res = await this.trainingService.detail(id);
    return adaptResponse(res);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update training resource' })
  async update(@Param('id') id: string, @Body() dto: UpdateTrainingDto) {
    const res = await this.trainingService.update(id, dto);
    return adaptResponse(res, 'Training updated successfully');
  }

  @Patch(':id/publish')
  @ApiOperation({ summary: 'Toggle publish status of training' })
  async togglePublish(@Param('id') id: string) {
    const res = await this.trainingService.togglePublish(id);
    return adaptResponse(res, 'Training publish status toggled');
  }

  @Post(':id/delete')
  @ApiOperation({ summary: 'Soft-delete a training resource' })
  async softDelete(@Param('id') id: string) {
    await this.trainingService.softDelete(id);
    return adaptResponse(null, 'Training deleted successfully');
  }
}
