import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, HydratedDocument } from 'mongoose';
import { AuthorType } from '../enums/community.enum';

export type PostDocument = HydratedDocument<Post>;

@Schema({ timestamps: true })
export class Post {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  author: Types.ObjectId;

  @Prop({ type: String, enum: AuthorType, required: true })
  authorType: AuthorType;

  @Prop({ required: true, trim: true, index: true })
  title: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ default: 0 })
  likeCount: number;

  @Prop({ default: 0 })
  commentCount: number;

  @Prop({ type: [Types.ObjectId], default: [] })
  likedBy: Types.ObjectId[];

  @Prop({ type: Date, default: null })
  deletedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Admin', default: null })
  deletedBy?: Types.ObjectId;
}

export const PostSchema = SchemaFactory.createForClass(Post);

PostSchema.index({ deletedAt: 1, createdAt: -1 });