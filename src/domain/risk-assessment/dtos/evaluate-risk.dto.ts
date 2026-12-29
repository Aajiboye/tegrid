import { IsArray, IsBoolean, IsMongoId, IsNotEmpty, IsNumber, IsOptional, IsString, Min, Max, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HazardEvaluationDto {
    @ApiProperty({ description: 'Hazard ID' })
    @IsMongoId()
    @IsNotEmpty()
    hazardId: string;

    @ApiProperty({ description: 'Whether the hazard is present at the site' })
    @IsBoolean()
    answer: boolean;

    @ApiProperty({ description: 'Initial severity rating (1–5)', minimum: 1, maximum: 5 })
    @IsNumber()
    @Min(1)
    @Max(5)
    initialSeverity: number;

    @ApiProperty({ description: 'Initial likelihood rating (1–5)', minimum: 1, maximum: 5 })
    @IsNumber()
    @Min(1)
    @Max(5)
    initialLikelihood: number;

    @ApiPropertyOptional({ description: 'Remediation measure description (required for re-evaluation)' })
    @IsString()
    @IsOptional()
    remediationMeasure?: string;

    @ApiPropertyOptional({ description: 'Residual severity rating after remediation (1–5)', minimum: 1, maximum: 5 })
    @IsNumber()
    @Min(1)
    @Max(5)
    @IsOptional()
    residualSeverity?: number;

    @ApiPropertyOptional({ description: 'Residual likelihood rating after remediation (1–5)', minimum: 1, maximum: 5 })
    @IsNumber()
    @Min(1)
    @Max(5)
    @IsOptional()
    residualLikelihood?: number;
}

export class EvaluateRiskDto {
    @ApiProperty({ type: [HazardEvaluationDto], description: 'Evaluations for each hazard' })
    @IsArray()
    @ValidateNested({ each: true })
    @ArrayMinSize(1)
    @Type(() => HazardEvaluationDto)
    evaluations: HazardEvaluationDto[];
}
