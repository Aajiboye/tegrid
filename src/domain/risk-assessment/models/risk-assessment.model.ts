import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { RiskLevel, RiskAssessmentStatus } from '../enums/risk-assessment.enum';
import _ from 'mongoose-paginate-v2';
import { FirebaseInstallationsError } from 'firebase-admin/lib/utils/error';

@Schema({ _id: false })
class HazardEvaluation {
    @Prop({ type: Types.ObjectId, ref: 'Hazard', required: true })
    hazardId: Types.ObjectId;

    @Prop({ required: true })
    question: string;

    @Prop({ required: true })
    answer: boolean;

    @Prop({ required: true, min: 1, max: 5 })
    initialSeverity: number;

    @Prop({ required: true, min: 1, max: 5 })
    initialLikelihood: number;

    @Prop({ required: true })
    initialRiskScore: number;

    @Prop()
    remediationMeasure?: string;

    @Prop({ min: 1, max: 5 })
    residualSeverity?: number;

    @Prop({ min: 1, max: 5 })
    residualLikelihood?: number;

    @Prop()
    residualRiskScore?: number;
}

const HazardEvaluationSchema = SchemaFactory.createForClass(HazardEvaluation);

@Schema()
export class RiskAssessment {
    _id?: Types.ObjectId;

    @Prop({ type: Types.ObjectId, ref: 'JobRequest', required: true, unique: true })
    jobRequest: Types.ObjectId;

    @Prop({ type: Types.ObjectId, ref: 'TradePerson', required: true })
    tradePerson: Types.ObjectId;

    @Prop({ required: true, type: String, enum: RiskAssessmentStatus, default: RiskAssessmentStatus.SKIPPED })
    status: RiskAssessmentStatus;

    @Prop({ type: [HazardEvaluationSchema], default: [] })
    evaluations: HazardEvaluation[];

    @Prop({ default: 0 })
    overallInitialRiskScore: number;

    @Prop({ default: 0 })
    overallResidualRiskScore: number;

    @Prop({ type: String, enum: RiskLevel, default: RiskLevel.LOW })
    maxInitialRiskLevel: RiskLevel;

    @Prop({ type: String, enum: RiskLevel, default: RiskLevel.LOW })
    maxResidualRiskLevel: RiskLevel;

    @Prop()
    completedAt: Date;

    @Prop()
    skippedAt: Date;

    @Prop()
    skipReason?: string;
}

export const RiskAssessmentSchema = SchemaFactory.createForClass(RiskAssessment);
RiskAssessmentSchema.set('timestamps', true);
