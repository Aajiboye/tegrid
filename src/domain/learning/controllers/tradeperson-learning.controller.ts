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
import { UserTypeGuard } from 'src/guards/user-type.guard';
import { RequireUserType } from 'src/decorators/require-user-type.decorator';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { LearningService } from '../services/learning.service';
import { UpdateProgressDto } from '../dtos/training.dto';
import { user } from 'src/decorators/user.decorator';

@ApiTags('Learning')
@ApiBearerAuth()
@Controller('v1/learning')
@UseGuards(AuthGuard, UserTypeGuard)
@RequireUserType(UserType.TRADESPERSON)
export class TradepersonLearningController {
  constructor(private readonly learningService: LearningService) {}

  @Get('trainings')
  @ApiOperation({ summary: 'List published trainings for trade persons' })
  @ApiQuery({ name: 'sourceType', required: false, enum: ['LMS', 'PDF', 'VIDEO'] })
  async listTrainings(
    @Query('sourceType') sourceType?: string,
    @Query('page') page?: number,
    @Query('size') size?: number,
  ) {
    const res = await this.learningService.listPublished({
      sourceType,
      page: page || 1,
      size: size || 10,
    });
    return adaptResponse(res);
  }

  @Get('trainings/:id')
  @ApiOperation({ summary: 'Get published training detail' })
  async trainingDetail(@Param('id') id: string) {
    const res = await this.learningService.detail(id);
    return adaptResponse(res);
  }

  @Post('trainings/:id/enroll')
  @ApiOperation({ summary: 'Enroll in a PDF training' })
  async enroll(@user() tradePerson: any, @Param('id') trainingId: string) {
    const res = await this.learningService.enroll(tradePerson._id || tradePerson.id, trainingId);
    return adaptResponse(res, 'Enrolled successfully');
  }

  @Patch('enrollments/:id/progress')
  @ApiOperation({ summary: 'Update enrollment progress (percentage 0-100)' })
  async updateProgress(
    @user() tradePerson: any,
    @Param('id') enrollmentId: string,
    @Body() dto: UpdateProgressDto,
  ) {
    const res = await this.learningService.updateProgress(
      tradePerson._id || tradePerson.id,
      enrollmentId,
      dto.progress,
    );
    return adaptResponse(res, 'Progress updated');
  }

  @Get('enrollments')
  @ApiOperation({ summary: 'List my enrollments' })
  async myEnrollments(
    @user() tradePerson: any,
    @Query('page') page?: number,
    @Query('size') size?: number,
  ) {
    const res = await this.learningService.myEnrollments(tradePerson._id || tradePerson.id, {
      page: page || 1,
      size: size || 10,
    });
    return adaptResponse(res);
  }

  @Get('enrollments/:id')
  @ApiOperation({ summary: 'Get enrollment detail' })
  async enrollmentDetail(@user() tradePerson: any, @Param('id') id: string) {
    const res = await this.learningService.enrollmentDetail(
      tradePerson._id || tradePerson.id,
      id,
    );
    return adaptResponse(res);
  }
}
