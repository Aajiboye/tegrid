import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { user } from 'src/decorators/user.decorator';
import { CommunityService } from '../services/community.service';
import { CreatePostDto } from '../dtos/create-post.dto';
import { CreateCommentDto } from '../dtos/create-comment.dto';
import { PostQueryDto } from '../dtos/post-query.dto';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { RequireUserType } from 'src/decorators/require-user-type.decorator';
import { UserTypeGuard } from 'src/guards/user-type.guard';
import { UserType } from 'src/domain/identity/enums/user-types.enum';

@ApiTags('Community')
@ApiBearerAuth()
@UseGuards(AuthGuard, UserTypeGuard)
@RequireUserType(UserType.TRADESPERSON)
@Controller('v1/community')
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @Post('posts')
  @ApiOperation({ summary: 'Create a new post (Trade Residents only)' })
  async createPost(@user() currentUser: any, @Body() dto: CreatePostDto) {
    const doc = await this.communityService.createPost(currentUser, dto);
    return adaptResponse(doc, 'Post created successfully');
  }

  @Get('posts')
  @ApiOperation({ summary: 'List all posts (paginated)' })
  async listPosts(@user() currentUser: any, @Query() query: PostQueryDto) {
    const docs = await this.communityService.listPosts(currentUser, query);
    return adaptResponse(docs, 'Posts retrieved successfully');
  }

  @Get('posts/:id')
  @ApiOperation({ summary: 'Get a single post with all comments' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  async getPost(@user() currentUser: any, @Param('id') id: string) {
    const doc = await this.communityService.getPost(currentUser, id);
    return adaptResponse(doc, 'Post retrieved successfully');
  }

  @Post('posts/:id/like')
  @ApiOperation({ summary: 'Toggle like/unlike on a post' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  async toggleLike(@user() currentUser: any, @Param('id') id: string) {
    const doc = await this.communityService.toggleLike(currentUser, id);
    return adaptResponse(doc, doc.liked ? 'Post liked' : 'Post unliked');
  }

  @Post('posts/:id/comments')
  @ApiOperation({ summary: 'Add a comment to a post' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  async addComment(
    @user() currentUser: any,
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
  ) {
    const doc = await this.communityService.addComment(currentUser, id, dto);
    return adaptResponse(doc, 'Comment added successfully');
  }

  @Delete('posts/:id/comments/:commentId')
  @ApiOperation({ summary: 'Delete your own comment' })
  @ApiParam({ name: 'id', description: 'Post ID' })
  @ApiParam({ name: 'commentId', description: 'Comment ID' })
  async deleteComment(
    @user() currentUser: any,
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ) {
    const doc = await this.communityService.deleteComment(currentUser, id, commentId);
    return adaptResponse(doc, 'Comment deleted successfully');
  }
}