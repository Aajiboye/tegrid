import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema({ timestamps: true })
export class PlatformConfig {
  _id?: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true, default: 'global' })
  key: string;

  /**
   * Management fee as a percentage of workmanship cost.
   * Stored as a number (e.g., 7.5 means 7.5%).
   * Admin-configurable, defaults to 7.5% when not set.
   */
  @Prop({ type: Number, default: 7.5 })
  managementFeeRate: number;
}

export const PlatformConfigSchema = SchemaFactory.createForClass(PlatformConfig);
