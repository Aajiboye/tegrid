import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Post, PostSchema } from './models/post.model';
import { Comment, CommentSchema } from './models/comment.model';
import { PostRepository } from './repositories/post.repository';
import { CommentRepository } from './repositories/comment.repository';
import { CommunityService } from './services/community.service';
import { AdminCommunityService } from './services/admin-community.service';
import { CommunityController } from './controllers/community.controller';
import { AdminCommunityController } from './controllers/admin-community.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Post.name, schema: PostSchema },
      { name: Comment.name, schema: CommentSchema },
    ]),
  ],
  providers: [
    PostRepository,
    CommentRepository,
    CommunityService,
    AdminCommunityService,
  ],
  controllers: [
    CommunityController,
    AdminCommunityController,
  ],
  exports: [CommunityService, AdminCommunityService],
})
export class CommunityModule {}