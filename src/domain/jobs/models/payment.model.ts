import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'RELEASED';

@Schema()
export class Payment {
  _id?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'JobRequestQuotation', required: true })
  quotation: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'JobRequest', required: true })
  jobRequest: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'HomeOwner', required: true })
  homeOwner: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true })
  tradePerson: Types.ObjectId;

  @Prop({ type: Number, required: true })
  amount: number;

  /** Management fee amount in minor units retained by the platform */
  @Prop({ type: Number, default: 0 })
  managementFeeAmount?: number;

  /** Workmanship total amount in minor units from the quotation at payment time */
  @Prop({ type: Number, default: 0 })
  workmanshipAmount?: number;

  /** Materials total amount in minor units from the quotation at payment time */
  @Prop({ type: Number, default: 0 })
  materialsAmount?: number;

  /** Tools total amount in minor units from the quotation at payment time */
  @Prop({ type: Number, default: 0 })
  toolsAmount?: number;

  @Prop({ type: String, default: 'NGN' })
  currency?: string;

  @Prop({ type: String, enum: ['PENDING', 'SUCCESS', 'FAILED', 'RELEASED'], default: 'PENDING' })
  status?: PaymentStatus;

  @Prop({ type: String, required: true, unique: true })
  paystackReference: string;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);
PaymentSchema.set('timestamps', true);
