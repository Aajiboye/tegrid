import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum, IsMongoId, IsArray, Min, Max, ArrayMinSize } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HazardType, HazardRiskCategory } from '../enums/risk-assessment.enum';

export class CreateHazardDto {
    @ApiProperty({ description: 'The hazard/risk question' })
    @IsString()
    @IsNotEmpty()
    question: string;

    @ApiPropertyOptional({ description: 'Expanded detail or safety tip' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiProperty({ enum: HazardRiskCategory, description: 'Whether the hazard is trade-specific or common to all' })
    @IsEnum(HazardRiskCategory)
    @IsNotEmpty()
    riskCategory: HazardRiskCategory;

    @ApiProperty({ enum: HazardType, description: 'Category of hazard' })
    @IsEnum(HazardType)
    @IsNotEmpty()
    hazardType: HazardType;

    @ApiProperty({ description: 'Severity weight from 1 to 5', minimum: 1, maximum: 5 })
    @IsNumber()
    @Min(1)
    @Max(5)
    severityWeight: number;

    @ApiPropertyOptional({ description: 'Job type IDs (empty array = global hazard for all job types)', type: [String] })
    @IsArray()
    @IsMongoId({ each: true })
    @IsOptional()
    @ArrayMinSize(0)
    jobTypes?: string[];
}
