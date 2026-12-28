import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { RiskLevel, RiskAssessmentStatus } from '../enums/risk-assessment.enum';

@Schema({ _id: false })
export class HazardResponse {
    @Prop({ type: Types.ObjectId, ref: 'Hazard', required: true })
    hazardId: Types.ObjectId;

    @Prop({ required: true })
    question: string;

    @Prop({ required: true })
    answer: boolean;

    @Prop({ required: true })
    severityWeight: number;
}

const HazardResponseSchema = SchemaFactory.createForClass(HazardResponse);

@Schema()
export class RiskAssessment {
    _id?: Types.ObjectId;

    @Prop({ type: Types.ObjectId, ref: 'JobRequest', required: true, unique: true })
    jobRequest: Types.ObjectId;

    @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true })
    tradePerson: Types.ObjectId;

    @Prop({ required: true, type: String, enum: RiskAssessmentStatus, default: RiskAssessmentStatus.SKIPPED })
    status: RiskAssessmentStatus;

    @Prop({ type: [HazardResponseSchema], default: [] })
    responses: HazardResponse[];

    @Prop({ default: 0 })
    overallRiskScore: number;

    @Prop({ type: String, enum: RiskLevel, default: RiskLevel.LOW })
    riskLevel: RiskLevel;

    @Prop()
    completedAt: Date;

    @Prop()
    skippedAt: Date;
}

export const RiskAssessmentSchema = SchemaFactory.createForClass(RiskAssessment);
RiskAssessmentSchema.set('timestamps', true);
