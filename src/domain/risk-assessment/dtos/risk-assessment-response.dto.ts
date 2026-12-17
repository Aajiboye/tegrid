import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RiskLevel, RiskAssessmentStatus } from '../enums/risk-assessment.enum';

class HazardResponseDto {
    @ApiProperty()
    hazardId: string;

    @ApiProperty()
    question: string;

    @ApiProperty()
    answer: boolean;

    @ApiProperty()
    severityWeight: number;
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

    @ApiPropertyOptional({ type: [HazardResponseDto] })
    responses?: HazardResponseDto[];

    @ApiProperty()
    overallRiskScore: number;

    @ApiProperty({ enum: RiskLevel })
    riskLevel: RiskLevel;

    @ApiPropertyOptional()
    completedAt?: Date;

    @ApiPropertyOptional()
    skippedAt?: Date;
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
