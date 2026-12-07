import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema()
export class FAQ {
  _id?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  question: string;

  @Prop({ required: true, trim: true })
  answer: string;

  @Prop({ trim: true, default: 'general' })
  category: string;

  @Prop({ type: Number, default: 0 })
  sortOrder: number;

  @Prop({ type: Boolean, default: true })
  isPublished: boolean;
}

export const FAQSchema = SchemaFactory.createForClass(FAQ);
FAQSchema.set('timestamps', true);
FAQSchema.index({ category: 1, sortOrder: 1 });
