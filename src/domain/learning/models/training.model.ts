import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { SourceType } from '../enums/source-type.enum';

@Schema()
export class Training {
  _id?: Types.ObjectId;

  @Prop({ trim: true, required: true })
  title: string;

  @Prop({ trim: true, default: '' })
  description?: string;

  @Prop({ type: String, enum: SourceType, required: true })
  sourceType: SourceType;

  @Prop({ trim: true, default: null })
  sourceUrl?: string;

  @Prop({ trim: true, default: null })
  fileUrl?: string;

  @Prop({ default: null })
  duration?: number;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'JobType' }], default: [] })
  jobTypes?: Types.ObjectId[];

  @Prop({ type: Boolean, default: false })
  isPublished: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Admin', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: String, default: null })
  externalId?: string;

  @Prop({ type: Object, default: null })
  metadata?: Record<string, any>;

  @Prop({ type: Date, default: null })
  deletedAt?: Date;
}

export const TrainingSchema = SchemaFactory.createForClass(Training);
TrainingSchema.set('timestamps', true);
TrainingSchema.index({ externalId: 1 }, { sparse: true, unique: true });
