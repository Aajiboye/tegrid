import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { LmsRegistrationStatus } from '../enums/lms-registration-status.enum';

@Schema({ _id: false })
export class LmsEnrollmentEntry {
  @Prop({ type: String, required: true })
  courseId: string;

  @Prop({ type: Types.ObjectId, ref: 'Training', required: true })
  trainingId: Types.ObjectId;

  @Prop({ type: String, default: '' })
  courseTitle: string;

  @Prop({ type: String, enum: ['ENROLLED', 'FAILED'], default: 'ENROLLED' })
  status: string;

  @Prop({ type: String, default: null })
  error?: string;

  @Prop({ type: Date, default: Date.now })
  enrolledAt: Date;
}

export const LmsEnrollmentEntrySchema = SchemaFactory.createForClass(LmsEnrollmentEntry);

@Schema()
export class LmsRegistration {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true, unique: true })
  tradePerson: Types.ObjectId;

  @Prop({ type: String, default: null })
  learnerId?: string;

  @Prop({
    type: String,
    enum: LmsRegistrationStatus,
    default: LmsRegistrationStatus.PENDING,
  })
  status: LmsRegistrationStatus;

  @Prop({ type: Date, default: null })
  registeredAt?: Date;

  @Prop({ type: Date, default: null })
  lastAttemptAt?: Date;

  @Prop({ type: String, default: null })
  error?: string;

  @Prop({ type: [LmsEnrollmentEntrySchema], default: [] })
  enrollments: LmsEnrollmentEntry[];

  @Prop({ type: Number, default: 0 })
  retryCount: number;
}

export const LmsRegistrationSchema = SchemaFactory.createForClass(LmsRegistration);
LmsRegistrationSchema.set('timestamps', true);

LmsRegistrationSchema.index({ status: 1 });
LmsRegistrationSchema.index({ learnerId: 1 }, { sparse: true, unique: true });
