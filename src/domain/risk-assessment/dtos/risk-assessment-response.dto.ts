import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RiskLevel, RiskAssessmentStatus } from '../enums/risk-assessment.enum';

class HazardEvaluationDto {
    @ApiProperty()
    hazardId: string;

    @ApiProperty()
    question: string;

    @ApiProperty()
    answer: boolean;

    @ApiProperty()
    initialSeverity: number;

    @ApiProperty()
    initialLikelihood: number;

    @ApiProperty()
    initialRiskScore: number;

    @ApiPropertyOptional()
    remediationMeasure?: string;

    @ApiPropertyOptional()
    residualSeverity?: number;

    @ApiPropertyOptional()
    residualLikelihood?: number;

    @ApiPropertyOptional()
    residualRiskScore?: number;
}

export class RiskAssessmentResponseDto {
    @ApiProperty()
    _id: string;

    @ApiProperty()
    jobRequest: string;

    @ApiProperty()
    tradePerson: string;

    @ApiProperty({ enum: RiskAssessmentStatus })
    status: RiskAssessmentStatus;

    @ApiPropertyOptional({ type: [HazardEvaluationDto] })
    evaluations?: HazardEvaluationDto[];

    @ApiProperty()
    overallInitialRiskScore: number;

    @ApiProperty()
    overallResidualRiskScore: number;

    @ApiProperty({ enum: RiskLevel })
    maxInitialRiskLevel: RiskLevel;

    @ApiProperty({ enum: RiskLevel })
    maxResidualRiskLevel: RiskLevel;

    @ApiPropertyOptional()
    completedAt?: Date;

    @ApiPropertyOptional()
    skippedAt?: Date;

    @ApiPropertyOptional()
    skipReason?: string;
}

export class RiskSummaryDto {
    @ApiProperty()
    assessed: boolean;

    @ApiPropertyOptional({ enum: RiskLevel })
    riskLevel?: RiskLevel;

    @ApiProperty()
    indemnificationVoided: boolean;

    @ApiPropertyOptional()
    assessedAt?: Date;
}
