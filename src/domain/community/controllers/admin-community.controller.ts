import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { user } from 'src/decorators/user.decorator';
import { AdminCommunityService } from '../services/admin-community.service';
import { adaptResponse } from 'src/shared/adapters/response.adapter';

@ApiTags('Admin Community')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/community')
export class AdminCommunityController {
  constructor(private readonly adminCommunityService: AdminCommunityService) {}

  @Delete('posts/:id')
  @ApiOperation({ summary: 'Soft-delete a post (Admin only)' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  async deletePost(@user() currentUser: any, @Param('id') id: string) {
    const doc = await this.adminCommunityService.softDeletePost(id, currentUser._id);
    return adaptResponse(doc, 'Post deleted successfully');
  }

  @Delete('comments/:id')
  @ApiOperation({ summary: 'Soft-delete a comment (Admin only)' })
  @ApiParam({ name: 'id', description: 'Comment ID' })
  async deleteComment(@user() currentUser: any, @Param('id') id: string) {
    const doc = await this.adminCommunityService.softDeleteComment(id, currentUser._id);
    return adaptResponse(doc, 'Comment deleted successfully');
  }
}