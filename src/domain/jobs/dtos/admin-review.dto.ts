import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class AdminReviewQueryDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: '1' })
  page?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: '20' })
  size?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Search by trade person ID or home owner ID' })
  userId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  @ApiPropertyOptional({ description: 'Filter by rating (1-5)' })
  rating?: number;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  @ApiPropertyOptional({ description: 'Filter by hidden status' })
  isHidden?: boolean;
}

export class AdminReviewItemDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  rating: number;

  @ApiPropertyOptional()
  comment?: string;

  @ApiProperty()
  jobRequestId: string;

  @ApiProperty()
  tradePersonId: string;

  @ApiProperty()
  homeOwnerId: string;

  @ApiProperty()
  isHidden: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiPropertyOptional()
  updatedAt?: string;
}

export class AdminReviewDetailDto extends AdminReviewItemDto {
  @ApiPropertyOptional()
  hiddenAt?: string;

  @ApiPropertyOptional()
  hiddenBy?: string;

  @ApiPropertyOptional()
  jobTitle?: string;

  @ApiPropertyOptional()
  tradePersonName?: string;

  @ApiPropertyOptional()
  homeOwnerName?: string;
}
