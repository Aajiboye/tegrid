import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { HomeOwner } from 'src/domain/identity/models/home-owner-user.model';
import { TradePerson } from 'src/domain/identity/models/trade-person-user.model';

export type NotificationCategory = 'jobUpdates' | 'quoteAlerts' | 'messages' | 'reviewsAndRatings';
export type PrivacyCategory = 'shareLocation' | 'publicProfile' | 'usageAnalytics';

/**
 * Lightweight service used by other domain services to check
 * whether a user has a particular notification or privacy setting enabled.
 * Avoids pulling full settings — just checks one field at a time.
 */
@Injectable()
export class SettingsCheckerService {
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
        return this.homeOwnerModel;
    }
  }

  /**
   * Check whether a user should receive a certain notification category.
   * Returns `true` if the setting is missing or defaults apply (backwards compatible).
   */
  async canNotify(
    userId: string,
    userType: string,
    category: NotificationCategory,
  ): Promise<boolean> {
    try {
      const model = this.getModel(userType);
      const user = await model
        .findById(userId)
        .select(`settings.notifications.${category}`)
        .lean();
      if (!user) return true;
      const setting = (user as any)?.settings?.notifications?.[category];
      // Default to true if the field is not set
      return setting !== undefined ? setting : true;
    } catch {
      return true;
    }
  }

  /**
   * Check whether a user has a given privacy setting enabled.
   * Returns `true` if the setting is missing (backwards compatible).
   */
  async hasPrivacy(userId: string, userType: string, category: PrivacyCategory): Promise<boolean> {
    try {
      const model = this.getModel(userType);
      const user = await model
        .findById(userId)
        .select(`settings.privacy.${category}`)
        .lean();
      if (!user) return true;
      const setting = (user as any)?.settings?.privacy?.[category];
      return setting !== undefined ? setting : true;
    } catch {
      return true;
    }
  }
}
