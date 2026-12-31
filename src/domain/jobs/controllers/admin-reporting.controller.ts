import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AdminReportingService } from '../services/admin-reporting.service';
import {
  AdminTransactionHistoryQueryDto,
  AdminTransactionExportQueryDto,
} from '../dtos/admin-reporting.dto';
import { ExportFormat } from '../dtos/trade-person-reporting.dto';

@ApiTags('Admin Reporting')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/reporting')
export class AdminReportingController {
  constructor(private readonly reportingService: AdminReportingService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get platform-wide reporting overview (Admin only)' })
  async getOverview() {
    const data = await this.reportingService.getOverview();
    return adaptResponse(data, 'Overview retrieved successfully');
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List all platform transactions with filters (Admin only)' })
  async getTransactions(@Query() query: AdminTransactionHistoryQueryDto) {
    const data = await this.reportingService.getTransactionHistory(query);
    return adaptResponse(data, 'Transactions retrieved successfully');
  }

  @Get('transactions/:id')
  @ApiOperation({ summary: 'Get transaction detail (Admin only)' })
  @ApiParam({ name: 'id', description: 'Transaction ID (payment or release ID)' })
  async getTransactionDetail(@Param('id') id: string) {
    const data = await this.reportingService.getTransactionDetail(id);
    return adaptResponse(data, 'Transaction detail retrieved successfully');
  }

  @Get('transactions/export')
  @ApiOperation({ summary: 'Export transactions (CSV/PDF, Admin only)' })
  async exportTransactions(@Query() query: AdminTransactionExportQueryDto) {
    const { format, ...rest } = query;
    const result = await this.reportingService.exportTransactions(rest, format);
    return adaptResponse(result, 'Transactions exported successfully');
  }

  @Get('transactions/:id/export')
  @ApiOperation({ summary: 'Export a single transaction detail (CSV/PDF, Admin only)' })
  @ApiParam({ name: 'id', description: 'Transaction ID' })
  async exportTransactionDetail(
    @Param('id') id: string,
    @Query('format') format: ExportFormat,
  ) {
    const result = await this.reportingService.exportTransactionDetail(id, format || ExportFormat.CSV);
    return adaptResponse(result, 'Transaction detail exported successfully');
  }
}