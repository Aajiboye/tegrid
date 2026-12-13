import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, HydratedDocument } from 'mongoose';
import { ComplaintCategory, ComplaintStatus } from '../enums/complaint.enum';

export type ComplaintDocument = HydratedDocument<Complaint>;

@Schema({ timestamps: true })
export class Complaint {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'JobRequest', required: true })
  jobRequest: Types.ObjectId;

  @Prop({ type: String, enum: ['HomeOwner', 'TradePerson'], required: true })
  complainantType: 'HomeOwner' | 'TradePerson';

  @Prop({ type: Types.ObjectId, refPath: 'complainantType', required: true })
  complainant: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true })
  tradePerson: Types.ObjectId;

  @Prop({ type: String, enum: ComplaintCategory, required: true })
  category: ComplaintCategory;

  @Prop({ required: true })
  description: string;

  @Prop({ type: [String], default: [] })
  photos: string[];

  @Prop({ trim: true, lowercase: true })
  contactEmail: string;

  @Prop({ trim: true })
  contactPhone: string;

  @Prop({ type: String, enum: ComplaintStatus, default: ComplaintStatus.PENDING })
  status: ComplaintStatus;

  @Prop()
  adminNotes?: string;

  @Prop({ type: Date, default: null })
  resolvedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Admin', default: null })
  resolvedBy?: Types.ObjectId;

  @Prop({ type: Date, default: null })
  deletedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Admin', default: null })
  deletedBy?: Types.ObjectId;
}

export const ComplaintSchema = SchemaFactory.createForClass(Complaint);

ComplaintSchema.index({ complainant: 1, complainantType: 1, deletedAt: 1, createdAt: -1 });
ComplaintSchema.index({ status: 1, deletedAt: 1 });
ComplaintSchema.index({ jobRequest: 1 });