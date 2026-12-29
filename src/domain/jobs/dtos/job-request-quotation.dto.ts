import { IsArray, IsInt, IsMongoId, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class MaterialDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'PVC pipes' })
  description: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'PVC-001' })
  materialCode: string;

  @IsInt()
  @IsNotEmpty()
  @Type(() => Number)
  @ApiProperty({ example: 10 })
  quantity: number;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  @ApiPropertyOptional({ example: 50000, description: 'Unit price in minor units (e.g., kobo)' })
  unitPrice?: number;

  @IsInt()
  @IsNotEmpty()
  @Type(() => Number)
  @ApiProperty({ example: 750, description: 'VAT amount in minor units (e.g., kobo)' })
  vat: number;
}

export class ToolDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Pipe wrench' })
  description: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'WR-001' })
  materialCode: string;

  @IsInt()
  @IsNotEmpty()
  @Type(() => Number)
  @ApiProperty({ example: 2 })
  quantity: number;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  @ApiPropertyOptional({ example: 150000, description: 'Unit price in minor units (e.g., kobo)' })
  unitPrice?: number;

  @IsInt()
  @IsNotEmpty()
  @Type(() => Number)
  @ApiProperty({ example: 750, description: 'VAT amount in minor units (e.g., kobo)' })
  vat: number;
}

export class WorkmanshipDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'Labour for pipe installation' })
  description: string;

  @IsInt()
  @IsOptional()
  @Type(() => Number)
  @ApiPropertyOptional({ example: 500000, description: 'Price in minor units (e.g., kobo)' })
  price?: number;
}

export class CreateJobRequestQuotationDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialDto)
  @ApiProperty({ type: [MaterialDto] })
  materials: MaterialDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ToolDto)
  @ApiProperty({ type: [ToolDto] })
  tools: ToolDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkmanshipDto)
  @ApiProperty({ type: [WorkmanshipDto] })
  workmanships: WorkmanshipDto[];
}

export class UpdateJobRequestQuotationDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialDto)
  @IsOptional()
  @ApiPropertyOptional({ type: [MaterialDto] })
  materials?: MaterialDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ToolDto)
  @IsOptional()
  @ApiPropertyOptional({ type: [ToolDto] })
  tools?: ToolDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkmanshipDto)
  @IsOptional()
  @ApiPropertyOptional({ type: [WorkmanshipDto] })
  workmanships?: WorkmanshipDto[];
}

export class ReviseQuotationDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialDto)
  @ApiProperty({ type: [MaterialDto] })
  materials: MaterialDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ToolDto)
  @ApiProperty({ type: [ToolDto] })
  tools: ToolDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkmanshipDto)
  @ApiProperty({ type: [WorkmanshipDto] })
  workmanships: WorkmanshipDto[];

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({ example: 'Reduced labour cost' })
  changeReason?: string;
}

export class HomeOwnerAcceptQuotationDto {
  @IsString()
  @IsOptional()
  @ApiPropertyOptional({ example: 'Accepted for immediate work' })
  notes?: string;
}

export class HomeOwnerRejectQuotationDto {
  @IsString()
  @IsOptional()
  @ApiPropertyOptional({ example: 'Price is too high' })
  reason?: string;
}

export class ReviewQuotationDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'ADMIN_APPROVED', description: 'ADMIN_APPROVED or ADMIN_REJECTED' })
  status: 'ADMIN_APPROVED' | 'ADMIN_REJECTED';

  @IsString()
  @IsOptional()
  @ApiPropertyOptional({ example: 'Price is too high', description: 'Required when rejecting' })
  reason?: string;
}

export class TradePersonSummaryDto {
  @ApiProperty({ example: '64f8c2e...' })
  _id: string;

  @ApiProperty({ example: 'johndoe' })
  userName?: string;

  @ApiProperty({ example: 'john@example.com' })
  email?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/avatar.png' })
  profileAvatar?: string;
}

export class QuotationEventResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  quotation: string;

  @ApiProperty()
  jobRequest: string;

  @ApiProperty({ example: 'QUOTE_SUBMITTED' })
  eventType: string;

  @ApiPropertyOptional()
  notes?: string;

  @ApiPropertyOptional()
  tradePerson?: string;

  @ApiPropertyOptional()
  performedBy?: string;

  @ApiPropertyOptional()
  metadata?: Record<string, any>;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class QuotationRevisionResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty()
  quotation: string;

  @ApiProperty()
  jobRequest: string;

  @ApiProperty()
  tradePerson: string;

  @ApiProperty()
  revisionNumber: number;

  @ApiProperty({ type: [MaterialDto] })
  materials: MaterialDto[];

  @ApiProperty({ type: [ToolDto] })
  tools: ToolDto[];

  @ApiProperty({ type: [WorkmanshipDto] })
  workmanships: WorkmanshipDto[];

  @ApiPropertyOptional()
  totalAmount?: number;

  @ApiPropertyOptional()
  changeReason?: string;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class JobRequestQuotationResponseDto {
  @ApiProperty()
  _id: string;

  @ApiProperty({ example: 'A3B7K9' })
  quoteId: string;

  @ApiProperty()
  jobRequest: string;

  @ApiProperty({ type: TradePersonSummaryDto })
  tradePerson: TradePersonSummaryDto;

  @ApiProperty({ type: [MaterialDto] })
  materials: MaterialDto[];

  @ApiProperty({ type: [ToolDto] })
  tools: ToolDto[];

  @ApiProperty({ type: [WorkmanshipDto] })
  workmanships: WorkmanshipDto[];

  @ApiProperty({ example: 'IN_ADMIN_REVIEW' })
  reviewStatus: string;

  @ApiPropertyOptional({ example: 'Price is too high' })
  rejectionReason?: string;

  @ApiPropertyOptional({ example: 10500 })
  totalAmount?: number;

  /** Total workmanship cost in minor units */
  @ApiPropertyOptional({ example: 500000 })
  workmanshipTotal?: number;

  /** Total materials cost in minor units (qty * unitPrice + vat) */
  @ApiPropertyOptional({ example: 400000 })
  materialsTotal?: number;

  /** Total tools cost in minor units (qty * unitPrice + vat) */
  @ApiPropertyOptional({ example: 150000 })
  toolsTotal?: number;

  /** Management fee rate (%) applied to workmanship */
  @ApiPropertyOptional({ example: 7.5 })
  managementFeeRate?: number;

  /** Management fee amount in minor units retained by the platform */
  @ApiPropertyOptional({ example: 37500 })
  managementFeeAmount?: number;

  @ApiPropertyOptional({ example: 1 })
  currentRevisionNumber?: number;

  @ApiProperty({ type: [QuotationEventResponseDto] })
  events: QuotationEventResponseDto[];

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
