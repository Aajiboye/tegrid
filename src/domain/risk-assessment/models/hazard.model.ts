import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { HazardType, HazardRiskCategory } from '../enums/risk-assessment.enum';

@Schema()
export class Hazard {
    _id?: Types.ObjectId;

    @Prop({ required: true })
    question: string;

    @Prop({ default: '' })
    description: string;

    @Prop({ required: true, enum: HazardRiskCategory, type: String })
    riskCategory: HazardRiskCategory;

    @Prop({ required: true, enum: HazardType, type: String })
    hazardType: HazardType;

    @Prop({ required: true, min: 1, max: 5 })
    severityWeight: number;

    @Prop({ type: [{ type: Types.ObjectId, ref: 'JobType' }], default: [] })
    jobTypes: Types.ObjectId[];

    @Prop({ type: Boolean, default: true })
    isActive: boolean;

    @Prop({ type: Types.ObjectId, ref: 'Admin', required: true })
    createdBy: Types.ObjectId;
}

export const HazardSchema = SchemaFactory.createForClass(Hazard);
HazardSchema.set('timestamps', true);
