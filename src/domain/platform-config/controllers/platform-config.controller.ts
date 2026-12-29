import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, Min } from 'class-validator';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { PlatformConfigService } from '../services/platform-config.service';

export class UpdateManagementFeeDto {
  @IsNumber()
  @IsNotEmpty()
  @Min(0)
  @ApiProperty({ example: 7.5, description: 'Management fee as a percentage of workmanship cost (e.g., 7.5 = 7.5%)' })
  managementFeeRate: number;
}

@ApiTags('Admin Platform Config')
@Controller('v1/admin/platform-config')
export class PlatformConfigController {
  constructor(private readonly configService: PlatformConfigService) {}

  @Get()
  @ApiBearerAuth()
  @UseGuards(AuthGuard, RoleGuard)
  @ApiOperation({ summary: 'Admin: Get platform configuration (management fee rate)' })
  @ApiResponse({ description: 'Platform config retrieved' })
  async getConfig() {
    const config = await this.configService.getConfig();
    return adaptResponse(config, 'Platform config retrieved successfully');
  }

  @Put()
  @ApiBearerAuth()
  @UseGuards(AuthGuard, RoleGuard)
  @ApiBody({ type: UpdateManagementFeeDto })
  @ApiOperation({ summary: 'Admin: Update management fee rate' })
  @ApiResponse({ description: 'Management fee rate updated' })
  async updateManagementFeeRate(@Body() body: UpdateManagementFeeDto) {
    const result = await this.configService.updateManagementFeeRate(body.managementFeeRate);
    return adaptResponse(result, 'Management fee rate updated successfully');
  }
}
