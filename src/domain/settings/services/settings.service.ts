import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { HomeOwner } from 'src/domain/identity/models/home-owner-user.model';
import { TradePerson } from 'src/domain/identity/models/trade-person-user.model';
import { UserSettings, DEFAULT_SETTINGS, NotificationSettings, PrivacySettings } from '../dtos/default-settings';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  constructor(
    @InjectModel(HomeOwner.name) private readonly homeOwnerModel: Model<HomeOwner>,
    @InjectModel(TradePerson.name) private readonly tradePersonModel: Model<TradePerson>,
  ) {}

  private getModel(userType: string): Model<HomeOwner | TradePerson> {
    switch (userType) {
      case 'HOME_OWNER':
        return this.homeOwnerModel;
      case 'TRADES_PERSON':
      case 'TRADESPERSON':
        return this.tradePersonModel;
      default:
        throw new Error(`Unsupported user type: ${userType}`);
    }
  }

  async getSettings(userId: string, userType: string): Promise<UserSettings> {
    const model = this.getModel(userType);
    const user = await model.findById(userId).lean();
    if (!user) {
      return { ...DEFAULT_SETTINGS };
    }
    const settings = (user as any).settings;
    if (!settings) {
      return { ...DEFAULT_SETTINGS };
    }
    return {
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications || {}) },
      privacy: { ...DEFAULT_SETTINGS.privacy, ...(settings.privacy || {}) },
    };
  }

  async updateSettings(
    userId: string,
    userType: string,
    dto: UpdateSettingsDto,
  ): Promise<UserSettings> {
    const model = this.getModel(userType);

    const update: Record<string, any> = {};
    if (dto.notifications) {
      for (const [key, value] of Object.entries(dto.notifications)) {
        if (value !== undefined) {
          update[`settings.notifications.${key}`] = value;
        }
      }
    }
    if (dto.privacy) {
      for (const [key, value] of Object.entries(dto.privacy)) {
        if (value !== undefined) {
          update[`settings.privacy.${key}`] = value;
        }
      }
    }

    if (Object.keys(update).length > 0) {
      await model.findByIdAndUpdate(userId, { $set: update }, { new: true }).lean();
    }

    return this.getSettings(userId, userType);
  }

  async getSetting(userId: string, userType: string, key: string): Promise<any> {
    const model = this.getModel(userType);
    const user = await model.findById(userId).select('settings').lean();
    if (!user) return undefined;

    const parts = key.split('.');
    let value: any = (user as any).settings;
    for (const part of parts) {
      if (value === null || value === undefined) return undefined;
      value = value[part];
    }
    return value !== undefined ? value : undefined;
  }

  getDefaults(): UserSettings {
    return { ...DEFAULT_SETTINGS };
  }
}
