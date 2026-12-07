import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { AuthGuard } from 'src/guards/auth.guard';
import { user } from 'src/decorators/user.decorator';
import { SettingsService } from '../services/settings.service';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';

@ApiTags('Settings')
@Controller('v1/settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('defaults')
  @ApiOperation({ summary: 'Get default settings values' })
  async getDefaults() {
    const res = this.settingsService.getDefaults();
    return adaptResponse(res);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Get current user settings' })
  async getSettings(@user() currentUser: any) {
    const res = await this.settingsService.getSettings(
      currentUser._id || currentUser.id,
      currentUser.userType,
    );
    return adaptResponse(res);
  }

  @Patch()
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Update user settings (partial update)' })
  async updateSettings(
    @user() currentUser: any,
    @Body() dto: UpdateSettingsDto,
  ) {
    const res = await this.settingsService.updateSettings(
      currentUser._id || currentUser.id,
      currentUser.userType,
      dto,
    );
    return adaptResponse(res, 'Settings updated successfully');
  }
}
