import { Types } from 'mongoose';
import { AuthorType } from '../enums/community.enum';

export interface IPost {
  _id?: Types.ObjectId;
  author: Types.ObjectId;
  title: string;
  description: string;
  images: string[];
  likeCount: number;
  commentCount: number;
  likedBy: Types.ObjectId[];
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IComment {
  _id?: Types.ObjectId;
  post: Types.ObjectId;
  author: Types.ObjectId;
  authorType: AuthorType;
  content: string;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}