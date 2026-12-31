import {
  Controller,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { user } from 'src/decorators/user.decorator';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AdminReviewService } from '../services/admin-review.service';
import { AdminReviewQueryDto } from '../dtos/admin-review.dto';

@ApiTags('Admin Reviews')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviewService: AdminReviewService) {}

  @Get()
  @ApiOperation({ summary: 'List all reviews platform-wide (Admin only)' })
  async list(@Query() query: AdminReviewQueryDto) {
    const data = await this.reviewService.list(query);
    return adaptResponse(data, 'Reviews retrieved successfully');
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get review detail (Admin only)' })
  @ApiParam({ name: 'id', description: 'Review ID' })
  async getDetail(@Param('id') id: string) {
    const data = await this.reviewService.getDetail(id);
    return adaptResponse(data, 'Review detail retrieved successfully');
  }

  @Patch(':id/hide')
  @ApiOperation({ summary: 'Hide a review (Admin only)' })
  @ApiParam({ name: 'id', description: 'Review ID' })
  async hide(@user() currentUser: any, @Param('id') id: string) {
    const data = await this.reviewService.hide(id, currentUser._id.toString());
    return adaptResponse(data, 'Review hidden successfully');
  }

  @Patch(':id/unhide')
  @ApiOperation({ summary: 'Unhide a review (Admin only)' })
  @ApiParam({ name: 'id', description: 'Review ID' })
  async unhide(@Param('id') id: string) {
    const data = await this.reviewService.unhide(id);
    return adaptResponse(data, 'Review unhidden successfully');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a review (Admin only)' })
  @ApiParam({ name: 'id', description: 'Review ID' })
  async delete(@Param('id') id: string) {
    const data = await this.reviewService.delete(id);
    return adaptResponse(data, 'Review deleted successfully');
  }
}