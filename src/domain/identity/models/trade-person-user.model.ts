import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { UserType } from '../enums/user-types.enum';
import { Role } from '../enums/roles.enum';
import { JobType } from 'src/domain/jobs/models/job-type.model';

@Schema()
export class TradePerson {
  _id?: Types.ObjectId;

  @Prop({ type: String, unique: true, sparse: true })
  externalId?: string;


    @Prop({
      trim: true,
      lowercase: true,
    })
    email: string;
  
    @Prop({
      trim: true,
      lowercase: true,
    })
    phoneNumber: string;
  
      @Prop({
      trim: true,
    })
    userName?: string;
  
    @Prop()
    profileAvatar?: string;
  
    @Prop({ type: String, enum: Role, default: Role.User })
    role: Role;
  
    @Prop({ type: String, enum: UserType, default: UserType.TradesPerson })
    userType: UserType;
  
  @Prop({ select: false })
    password: string;
  
    accessToken?: string;
  
    @Prop({ type: Boolean, default: false })
    isVerified?: boolean;
  
    @Prop({ type: Types.ObjectId, ref: 'JobType', default: null })
    mainTradeCategory?: JobType;
    
    @Prop({ type: String, default: null })
    firebaseUid: string;
  
    @Prop({ type: Date, default: null })
    deletedAt?: Date;
  
    @Prop({ type: String, default: null })
    deletedBy?: string;
  
    @Prop({ type: String, default: null })
    deletionReason?: string;

    location?: {
      type: 'Point';
      coordinates: [number, number];
    };

    @Prop({ type: String, default: null })
    locationAddress?: String;

    @Prop({
      type: {
        notifications: {
          jobUpdates: { type: Boolean, default: true },
          quoteAlerts: { type: Boolean, default: true },
          messages: { type: Boolean, default: true },
          reviewsAndRatings: { type: Boolean, default: true },
        },
        privacy: {
          shareLocation: { type: Boolean, default: true },
          publicProfile: { type: Boolean, default: true },
          usageAnalytics: { type: Boolean, default: true },
        },
      },
      default: {
        notifications: { jobUpdates: true, quoteAlerts: true, messages: true, reviewsAndRatings: true },
        privacy: { shareLocation: true, publicProfile: true, usageAnalytics: true },
      },
    })
    settings?: {
      notifications: {
        jobUpdates: boolean;
        quoteAlerts: boolean;
        messages: boolean;
        reviewsAndRatings: boolean;
      };
      privacy: {
        shareLocation: boolean;
        publicProfile: boolean;
        usageAnalytics: boolean;
      };
    };

  static isTradePerson(obj: unknown): obj is TradePerson {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "_id" in obj &&
    typeof (obj as TradePerson)._id === "object"
  );
}
}

export const TradePersonSchema = SchemaFactory.createForClass(TradePerson);
TradePersonSchema.set('timestamps', true);

const sanitizeSensitiveTradePersonFields = (_: any, ret: any) => {
  if (!ret) return ret;
  delete ret.password;
  delete ret.passwordHash;
  return ret;
};

TradePersonSchema.set('toJSON', {
  transform: sanitizeSensitiveTradePersonFields,
});

TradePersonSchema.set('toObject', {
  transform: sanitizeSensitiveTradePersonFields,
});