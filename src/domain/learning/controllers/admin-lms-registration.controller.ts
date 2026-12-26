import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { LmsRegistrationService } from '../services/lms-registration.service';
import { LmsRegistrationStatus } from '../enums/lms-registration-status.enum';

@ApiTags('Admin - LMS Registration')
@ApiBearerAuth()
@Controller('v1/admin/lms/registrations')
@UseGuards(AuthGuard, RoleGuard)
export class AdminLmsRegistrationController {
  constructor(private readonly lmsRegistrationService: LmsRegistrationService) {}

  @Get()
  @ApiOperation({
    summary: 'List all LMS registration records',
    description:
      'Returns paginated LMS registration records. Optionally filter by status.',
  })
  @ApiQuery({ name: 'status', required: false, enum: LmsRegistrationStatus })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'size', required: false, type: Number })
  async listRegistrations(
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('size') size?: number,
  ) {
    const res = await this.lmsRegistrationService.getRegistrations({
      status,
      page: page || 1,
      size: size || 10,
    });
    return adaptResponse(res, 'Registrations fetched successfully');
  }

  @Get(':tradePersonId')
  @ApiOperation({ summary: 'Get registration record for a specific TradePerson' })
  async getRegistration(@Param('tradePersonId') tradePersonId: string) {
    const res = await this.lmsRegistrationService.getRegistrationByTradePerson(
      tradePersonId,
    );
    return adaptResponse(res, 'Registration fetched successfully');
  }

  @Post(':tradePersonId/register-learner')
  @ApiOperation({
    summary: 'Register a TradePerson as a learner on EduVelox',
    description:
      'Creates a learner account on EduVelox for the given TradePerson. Idempotent — safe to retry.',
  })
  async registerLearner(@Param('tradePersonId') tradePersonId: string) {
    const res = await this.lmsRegistrationService.registerLearnerOnly(tradePersonId);
    return adaptResponse(res, 'Learner registration processed');
  }

  @Post(':tradePersonId/enroll')
  @ApiOperation({
    summary: 'Enroll a registered learner in matching LMS courses',
    description:
      'Enrolls the trade person in all published LMS courses that match their main trade category. Requires that the learner was already registered on EduVelox.',
  })
  async enrollInCourses(@Param('tradePersonId') tradePersonId: string) {
    const res = await this.lmsRegistrationService.enrollInMatchingCoursesOnly(
      tradePersonId,
    );
    return adaptResponse(res, 'Enrollment processed');
  }

  @Post(':tradePersonId/retry')
  @ApiOperation({
    summary: 'Retry full LMS registration pipeline for a TradePerson',
    description:
      'Runs the full pipeline: register learner on EduVelox + enroll in matching courses. Use this for failed registrations.',
  })
  async retryRegistration(@Param('tradePersonId') tradePersonId: string) {
    const res = await this.lmsRegistrationService.retryFailedRegistration(
      tradePersonId,
    );
    return adaptResponse(res, 'Retry completed');
  }

  @Post('batch-retry')
  @ApiOperation({
    summary: 'Retry all failed LMS registrations',
    description:
      'Iterates through all registrations with status FAILED and retries the full pipeline.',
  })
  async batchRetry() {
    const res = await this.lmsRegistrationService.batchRetryFailed();
    return adaptResponse(res, 'Batch retry completed');
  }
}
