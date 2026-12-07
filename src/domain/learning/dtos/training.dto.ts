import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Min, Max } from 'class-validator';
import { SourceType } from '../enums/source-type.enum';

export class CreateTrainingDto {
  @ApiProperty({ description: 'Training title' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ description: 'Training description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: SourceType, description: 'Source type (LMS, PDF, VIDEO)' })
  @IsEnum(SourceType)
  sourceType: SourceType;

  @ApiPropertyOptional({ description: 'Source URL (for LMS/VIDEO)' })
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional({ description: 'File URL (Cloudinary URL for PDFs)' })
  @IsOptional()
  @IsString()
  fileUrl?: string;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsOptional()
  @IsNumber()
  duration?: number;

  @ApiPropertyOptional({ description: 'Array of JobType ObjectIds', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  jobTypes?: string[];
}

export class UpdateTrainingDto {
  @ApiPropertyOptional({ description: 'Training title' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Training description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: SourceType, description: 'Source type' })
  @IsOptional()
  @IsEnum(SourceType)
  sourceType?: SourceType;

  @ApiPropertyOptional({ description: 'Source URL' })
  @IsOptional()
  @IsString()
  sourceUrl?: string;

  @ApiPropertyOptional({ description: 'File URL (Cloudinary URL for PDFs)' })
  @IsOptional()
  @IsString()
  fileUrl?: string;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsOptional()
  @IsNumber()
  duration?: number;

  @ApiPropertyOptional({ description: 'Array of JobType ObjectIds', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  jobTypes?: string[];

  @ApiPropertyOptional({ description: 'Publish/unpublish training' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class ListTrainingQueryDto {
  @ApiPropertyOptional({ enum: SourceType, description: 'Filter by source type' })
  @IsOptional()
  @IsEnum(SourceType)
  sourceType?: SourceType;

  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsOptional()
  @IsNumber()
  page?: number;

  @ApiPropertyOptional({ description: 'Page size', default: 10 })
  @IsOptional()
  @IsNumber()
  size?: number;
}

export class UpdateProgressDto {
  @ApiProperty({ description: 'Progress percentage (0-100)', minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  progress: number;
}
