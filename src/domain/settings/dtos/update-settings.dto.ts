import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class NotificationSettingsDto {
  @ApiPropertyOptional({ description: 'Get notifications for new job submissions' })
  @IsOptional()
  @IsBoolean()
  jobUpdates?: boolean;

  @ApiPropertyOptional({ description: 'Get notifications when new quotation is submitted' })
  @IsOptional()
  @IsBoolean()
  quoteAlerts?: boolean;

  @ApiPropertyOptional({ description: 'Notifications for new messages and replies' })
  @IsOptional()
  @IsBoolean()
  messages?: boolean;

  @ApiPropertyOptional({ description: 'Notification for reviews' })
  @IsOptional()
  @IsBoolean()
  reviewsAndRatings?: boolean;
}

class PrivacySettingsDto {
  @ApiPropertyOptional({ description: 'Allow sharing of location' })
  @IsOptional()
  @IsBoolean()
  shareLocation?: boolean;

  @ApiPropertyOptional({ description: 'Make your profile visible to trade persons' })
  @IsOptional()
  @IsBoolean()
  publicProfile?: boolean;

  @ApiPropertyOptional({ description: 'Share your app usage data with us' })
  @IsOptional()
  @IsBoolean()
  usageAnalytics?: boolean;
}

export class UpdateSettingsDto {
  @ApiPropertyOptional({ type: NotificationSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  notifications?: NotificationSettingsDto;

  @ApiPropertyOptional({ type: PrivacySettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrivacySettingsDto)
  privacy?: PrivacySettingsDto;
}
