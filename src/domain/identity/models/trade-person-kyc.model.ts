import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { TradePerson } from './trade-person-user.model';
import { BankAccounts } from '../dtos/kyc.dto';
import { JobType } from 'src/domain/jobs/models/job-type.model';

@Schema({ _id: false })
export class ServiceArea {
    @Prop({ type: String, required: true })
    address: string;

    @Prop({
        type: {
            type: String,
            enum: ['Point'],
            required: true,
        },
        coordinates: { type: [Number], required: true },
    })
    location: {
        type: 'Point';
        coordinates: [number, number];
    };
}

export const ServiceAreaSchema = SchemaFactory.createForClass(ServiceArea);

@Schema()
export class TradePersonKycProfile {
    _id?: Types.ObjectId;

    @Prop({ type: Types.ObjectId, ref: 'TradePerson' })
    user?: TradePerson;
    @Prop()
    firstName?: string;

    @Prop()
    lastName?: string;

    @Prop()
    middleName?: string;

    @Prop()
    phoneNumber?: string;

    @Prop()
    pinHash?: string;

    @Prop()
    // identityType is a label for the identity (e.g. 'NIN', 'DRIVERS_LICENSE')
    identityType?: string;

    @Prop()
    // identityData holds the encrypted identity value (e.g. encrypted NIN or license number)
    identityData?: string;

    @Prop()
    photoIdUrl?: string;

    @Prop()
    addressProofUrl?: string;

    @Prop()
    dob?: string;

    @Prop()
    homeAddress?: string;

    @Prop()
    tradeAddress?: string;

    @Prop({
        type: {
            type: String,
            enum: ['Point'],
        },
        coordinates: [Number],
    })
    location?: {
        type: 'Point';
        coordinates: [number, number];
    };

    @Prop({ type: [ServiceAreaSchema], default: [] })
    serviceAreas?: ServiceArea[];

    @Prop({ type: String})
    healthAndSafetyCertificateUrl?: string;

    @Prop({ type: String})
    healthAndSafetyCertificateExpiryDate?: string;

    @Prop({ type: String})
    healthAndSafetyCertificateIssueDate?: string;

    @Prop({ type: String})
    policeCharacterReportUrl?: string;

    @Prop({ type: BankAccounts, default: [] })
    bankAccounts?: BankAccounts[];

    @Prop({ type: String})
    mainTradeCategory?: JobType;

    // workflow fields
    @Prop({ type: String, default: 'PENDING' })
    status?: 'PENDING' | 'APPROVED' | 'REJECTED';

    @Prop({ type: Types.ObjectId, ref: 'User', default: null })
    approvedBy?: any;

    @Prop({ type: Date, default: null })
    approvedAt?: Date;

    @Prop({ type: String, default: null })
    rejectionReason?: string;
}

export const TradePersonKycProfileSchema = SchemaFactory.createForClass(TradePersonKycProfile);

TradePersonKycProfileSchema.set('timestamps', true);
TradePersonKycProfileSchema.index({ location: '2dsphere' });
TradePersonKycProfileSchema.index({ 'serviceAreas.location': '2dsphere' });