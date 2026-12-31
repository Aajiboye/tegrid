import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { TransactionDateFilter, TransactionTypeFilter, ExportFormat } from './trade-person-reporting.dto';

export enum AdminUserTypeFilter {
  ALL = 'ALL',
  HOME_OWNER = 'HOME_OWNER',
  TRADES_PERSON = 'TRADES_PERSON',
}

export class AdminTransactionHistoryQueryDto {
  @IsOptional()
  @IsEnum(AdminUserTypeFilter)
  @ApiPropertyOptional({ enum: AdminUserTypeFilter, default: AdminUserTypeFilter.ALL, description: 'Filter by user type' })
  userType?: AdminUserTypeFilter;

  @IsOptional()
  @IsEnum(TransactionDateFilter)
  @ApiPropertyOptional({ enum: TransactionDateFilter, default: TransactionDateFilter.ALL })
  dateFilter?: TransactionDateFilter;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ description: 'Custom start date (ISO 8601). Overrides dateFilter when set together with endDate.' })
  startDate?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({ description: 'Custom end date (ISO 8601). Overrides dateFilter when set together with startDate.' })
  endDate?: string;

  @IsOptional()
  @IsEnum(TransactionTypeFilter)
  @ApiPropertyOptional({ enum: TransactionTypeFilter, default: TransactionTypeFilter.ALL })
  type?: TransactionTypeFilter;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: '1' })
  page?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: '20' })
  size?: string;
}

export class AdminTransactionExportQueryDto extends AdminTransactionHistoryQueryDto {
  @IsEnum(ExportFormat)
  @ApiProperty({ enum: ExportFormat, example: ExportFormat.CSV })
  format: ExportFormat;
}

export class AdminReportingOverviewDto {
  @ApiProperty()
  totalTransactionVolume: number;

  @ApiProperty()
  totalPayments: number;

  @ApiProperty()
  totalReleases: number;

  @ApiProperty()
  totalAmount: number;

  @ApiProperty()
  totalHomeOwnerSpent: number;

  @ApiProperty()
  totalTradePersonEarned: number;

  @ApiProperty({ example: 'NGN' })
  currency: string;
}

export class AdminTransactionItemDto {
  @ApiProperty()
  _id: string;

  @ApiProperty({ enum: ['PAYMENT', 'RELEASE'] })
  type: 'PAYMENT' | 'RELEASE';

  @ApiProperty()
  amount: number;

  @ApiProperty({ example: 'NGN' })
  currency: string;

  @ApiProperty()
  status: string;

  @ApiPropertyOptional()
  reference?: string;

  @ApiPropertyOptional()
  releaseType?: string;

  @ApiProperty()
  jobRequestId: string;

  @ApiProperty()
  quotationId: string;

  @ApiPropertyOptional()
  homeOwnerId?: string;

  @ApiPropertyOptional()
  tradePersonId?: string;

  @ApiProperty()
  createdAt: string;
}

export class AdminTransactionDetailDto extends AdminTransactionItemDto {
  @ApiPropertyOptional()
  jobTitle?: string;

  @ApiPropertyOptional()
  jobDescription?: string;

  @ApiPropertyOptional()
  homeAddress?: string;

  @ApiPropertyOptional()
  quotationTotalAmount?: number;

  @ApiPropertyOptional()
  quotationStatus?: string;

  @ApiPropertyOptional()
  paymentStatus?: string;

  @ApiPropertyOptional()
  releaseStatus?: string;

  @ApiPropertyOptional()
  subtotal?: number;

  @ApiPropertyOptional()
  deliveryFee?: number;

  @ApiPropertyOptional()
  vat?: number;

  @ApiPropertyOptional()
  total?: number;

  @ApiPropertyOptional()
  managementFee?: number;

  @ApiPropertyOptional()
  materialsCost?: number;

  @ApiPropertyOptional()
  toolsCost?: number;

  @ApiPropertyOptional()
  workmanshipCost?: number;
}
