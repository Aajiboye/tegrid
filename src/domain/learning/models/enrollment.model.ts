import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { EnrollmentStatus } from '../enums/enrollment-status.enum';

@Schema()
export class Enrollment {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true })
  tradePerson: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Training', required: true })
  training: Types.ObjectId;

  @Prop({ type: String, enum: EnrollmentStatus, default: EnrollmentStatus.ENROLLED })
  status: EnrollmentStatus;

  @Prop({ type: Number, default: 0, min: 0, max: 100 })
  progress: number;

  @Prop({ type: Date, default: null })
  completedAt?: Date;

  @Prop({ type: String, enum: ['LOCAL', 'LMS'], default: 'LOCAL' })
  source?: string;

  @Prop({ type: String, default: null })
  courseUrl?: string;

  @Prop({ type: String, default: null })
  externalLearnerId?: string;

  @Prop({ type: Date, default: null })
  lastSyncedAt?: Date;
}

export const EnrollmentSchema = SchemaFactory.createForClass(Enrollment);
EnrollmentSchema.set('timestamps', true);

EnrollmentSchema.index({ tradePerson: 1, training: 1 }, { unique: true });
