import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsArray,
  IsEmail,
  IsPhoneNumber,
  IsEnum,
  MaxLength,
  ArrayMinSize,
} from 'class-validator';
import { ComplaintCategory, ComplaintStatus } from '../enums/complaint.enum';
import { Type } from 'class-transformer';

export class CreateComplaintDto {
  @ApiProperty({
    enum: ComplaintCategory,
    example: ComplaintCategory.POOR_WORKMANSHIP,
    description: 'Category of the complaint',
  })
  @IsNotEmpty()
  @IsEnum(ComplaintCategory)
  category: ComplaintCategory;

  @ApiProperty({
    example: 'The plumbing work was incomplete and there is now water damage to my cabinet.',
    description: 'Detailed description of the complaint',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  description: string;

  @ApiPropertyOptional({
    example: ['https://res.cloudinary.com/example/photo1.jpg'],
    description: 'Optional photo evidence URLs',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  photos?: string[];

  @ApiProperty({
    example: 'john.doe@example.com',
    description: 'Contact email for follow-up',
  })
  @IsNotEmpty()
  @IsEmail()
  contactEmail: string;

  @ApiProperty({
    example: '+2348012345678',
    description: 'Contact phone number for follow-up',
  })
  @IsNotEmpty()
  @IsString()
  contactPhone: string;
}

export class UpdateComplaintStatusDto {
  @ApiProperty({
    enum: ComplaintStatus,
    example: ComplaintStatus.UNDER_REVIEW,
    description: 'New status for the complaint',
  })
  @IsNotEmpty()
  @IsEnum(ComplaintStatus)
  status: ComplaintStatus;

  @ApiPropertyOptional({
    example: 'Reviewed the evidence and contacted the tradesperson for their side of the story.',
    description: 'Admin notes about the complaint',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNotes?: string;
}

export class ComplaintQueryDto {
  @ApiPropertyOptional({ example: 1, description: 'Page number' })
  @IsOptional()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, description: 'Number of complaints per page' })
  @IsOptional()
  @Type(() => Number)
  size?: number = 10;

  @ApiPropertyOptional({ enum: ComplaintStatus, description: 'Filter by status' })
  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus;
}

export class ComplaintResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  jobRequest: any;

  @ApiProperty()
  complainant: any;

  @ApiProperty()
  tradePerson: any;

  @ApiProperty({ enum: ComplaintCategory })
  category: ComplaintCategory;

  @ApiProperty()
  description: string;

  @ApiPropertyOptional({ type: [String] })
  photos?: string[];

  @ApiProperty()
  contactEmail: string;

  @ApiProperty()
  contactPhone: string;

  @ApiProperty({ enum: ComplaintStatus })
  status: ComplaintStatus;

  @ApiPropertyOptional()
  adminNotes?: string;

  @ApiPropertyOptional()
  resolvedAt?: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}