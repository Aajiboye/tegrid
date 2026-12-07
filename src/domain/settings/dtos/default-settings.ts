export interface NotificationSettings {
  jobUpdates: boolean;
  quoteAlerts: boolean;
  messages: boolean;
  reviewsAndRatings: boolean;
}

export interface PrivacySettings {
  shareLocation: boolean;
  publicProfile: boolean;
  usageAnalytics: boolean;
}

export interface UserSettings {
  notifications: NotificationSettings;
  privacy: PrivacySettings;
}

export const DEFAULT_SETTINGS: UserSettings = {
  notifications: {
    jobUpdates: true,
    quoteAlerts: true,
    messages: true,
    reviewsAndRatings: true,
  },
  privacy: {
    shareLocation: true,
    publicProfile: true,
    usageAnalytics: true,
  },
};
