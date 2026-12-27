import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum, IsMongoId, IsArray, Min, Max, ArrayMinSize } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HazardType } from '../enums/risk-assessment.enum';

export class CreateHazardDto {
    @ApiProperty({ description: 'The hazard/risk question' })
    @IsString()
    @IsNotEmpty()
    question: string;

    @ApiPropertyOptional({ description: 'Expanded detail or safety tip' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiProperty({ enum: HazardType, description: 'Category of hazard' })
    @IsEnum(HazardType)
    @IsNotEmpty()
    hazardType: HazardType;

    @ApiProperty({ description: 'Severity weight from 1 to 10', minimum: 1, maximum: 10 })
    @IsNumber()
    @Min(1)
    @Max(10)
    severityWeight: number;

    @ApiPropertyOptional({ description: 'Job type IDs (empty array = global hazard for all job types)', type: [String] })
    @IsArray()
    @IsMongoId({ each: true })
    @IsOptional()
    @ArrayMinSize(0)
    jobTypes?: string[];
}
