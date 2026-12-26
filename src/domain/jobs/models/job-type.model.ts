import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema()
export class JobType {
  _id?: Types.ObjectId;

  /**
   * Unique trade code, e.g. "TEG-001".
   * Used to match against EduVelox course category slugs.
   */
  @Prop({ trim: true, required: true, unique: true, sparse: true })
  categorySlug: string;

  @Prop({ trim: true })
  title: string;

  /**
   * Service category grouping, e.g. "Electrical & Power", "Plumbing & Sanitation".
   */
  @Prop({ trim: true, default: '' })
  serviceCategory?: string;

  @Prop({ type: String, default: '' })
  description?: string;

  /**
   * Typical services this trade provides.
   */
  @Prop({ type: String, default: '' })
  typicalServices?: string;

  /**
   * Generic H&S training topic name for launch.
   */
  @Prop({ type: String, default: '' })
  genericHsTraining?: string;

  /**
   * Core H&S training topic name.
   */
  @Prop({ type: String, default: '' })
  coreHsTraining?: string;

  /**
   * Rollout phase (1, 2, or 3).
   */
  @Prop({ type: Number, default: 1 })
  rolloutPhase?: number;

  /**
   * Risk level: "Low", "Medium", "High".
   */
  @Prop({ trim: true, default: 'Medium' })
  risk?: string;
}

export const JobTypeSchema = SchemaFactory.createForClass(JobType);
JobTypeSchema.set('timestamps', true);
