import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { EduveloxService } from '../services/eduvelox.service';

@ApiTags('Admin - LMS Sync')
@ApiBearerAuth()
@Controller('v1/admin/lms')
@UseGuards(AuthGuard, RoleGuard)
export class AdminLmsSyncController {
  constructor(private readonly eduveloxService: EduveloxService) {}

  @Post('sync')
  @ApiOperation({
    summary: 'Manually trigger a full course sync from EduVelox',
    description:
      'Iterates through all pages of EduVelox courses and upserts them into the local Training collection. Returns the total number synced.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Starting page (0-based)' })
  @ApiQuery({ name: 'size', required: false, type: Number, description: 'Page size (1-100)' })
  async syncCourses(
    @Query('page') page?: number,
    @Query('size') size?: number,
  ) {
    const res = await this.eduveloxService.syncCourses(page || 0, size || 100);
    return adaptResponse(res, 'LMS courses synced successfully');
  }

  @Get('sync-status')
  @ApiOperation({ summary: 'Get last sync status from the in-memory dedup store' })
  async syncStatus() {
    return adaptResponse({
      message:
        'Use POST /v1/admin/lms/sync to trigger a sync. Course counts are returned per sync call.',
    });
  }
}
