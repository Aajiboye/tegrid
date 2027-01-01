import {
    BadRequestException,
    Injectable,
} from '@nestjs/common';
import { TokenRepository } from '../repositories/token.repo';
import { PasswordUtilService } from '../../../shared/utils/password.util';
import { OTPUtilService } from '../../../shared/utils/otp.utils';
import { ConfigService } from '@nestjs/config';
import { BankDetailsDto, HealthAndSafetyComplianceDto, PoliceCharacterReportDto, ServiceAreaDto, TradePersonIdentityVerificationDto, TradePersonKycStatusResponse, TradePersonProfileDto } from '../dtos/tradeperson.kyc.dto';
import { BaseAuthService } from './base.auth.service';
import mongoose from 'mongoose';
import { CryptoService } from '../../../shared/services/crypto.service';
import { Inject } from '@nestjs/common';
import { IDENTITY_VERIFIER } from '../providers/constants';
import { IIdentityVerifier } from '../providers/IIdentityVerifier';
import { AuditService } from '../../../shared/services/audit.service';
import { ITradePersonKyc } from '../interfaces/ITradePersonKyc';
import { TradePerson } from '../models/trade-person-user.model';
import { TradePersonKycRepository } from '../repositories/trade-person-kyc.repo';
import { TradePersonKycProfile } from '../models/trade-person-kyc.model';
import { TradePersonProfileRepository } from '../repositories/trade-person-profile.repo';
import { TradePersonProfile } from '../models/trade-person-profile.model';
import { ReviewRepository } from '../../jobs/repositories/review.repo';
import { JobRequestRepository } from '../../jobs/repositories/job-request.repo';
import { WalletService } from 'src/domain/wallet/services/wallet.service';
import { TradePersonUserRepository } from '../repositories/trade-person-user.repo';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class TradePersonKycService extends BaseAuthService implements ITradePersonKyc {
    constructor(
        private readonly tradePersonKycRepo: TradePersonKycRepository,
        private readonly cryptoService: CryptoService,
        @Inject(IDENTITY_VERIFIER) private readonly identityVerifier: IIdentityVerifier,
        private readonly auditService: AuditService,
        private readonly walletService: WalletService,
        private readonly tradePersonProfileRepo: TradePersonProfileRepository,
        private readonly reviewRepo: ReviewRepository,
        private readonly jobRequestRepo: JobRequestRepository,
        private readonly tradePersonUserRepo: TradePersonUserRepository,
        private readonly eventEmitter: EventEmitter2,
        tokenRepo: TokenRepository,
        otpUtil: OTPUtilService,
        configService: ConfigService,
    ) {
        super(tokenRepo, otpUtil, configService);
    }

    private mapProfileToDto(profile: any): TradePersonProfileDto {
        return {
            _id: profile._id.toString(),
            firstName: profile.firstName,
            lastName: profile.lastName,
            phoneNumber: profile.phoneNumber,
            photoIdUrl: profile.photoIdUrl,
            addressProofUrl: profile.addressProofUrl,
            dob: profile.dob,
            homeAddress: profile.homeAddress,
            tradeAddress: profile.tradeAddress,
            location: profile.location,
            serviceAreas: profile.serviceAreas || [],
            healthAndSafetyCertificateUrl: profile.healthAndSafetyCertificateUrl,
            healthAndSafetyCertificateExpiryDate: profile.healthAndSafetyCertificateExpiryDate,
            healthAndSafetyCertificateIssueDate: profile.healthAndSafetyCertificateIssueDate,
            identityType: profile.identityType,
            policeCharacterReportUrl: profile.policeCharacterReportUrl,
            bankAccounts: profile.bankAccounts || [],
            mainTradeUrl: profile.mainTrade,
            mainTradeCategory: profile.mainTradeCategory,
            status: profile.status,
            reasonForRejection: profile.status === 'REJECTED' ? profile.rejectionReason : null,
        };
    }

    async getKycProfile(user: TradePerson): Promise<TradePersonProfileDto> {
        const profile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) });
        if (!profile) {
            throw new BadRequestException('KYC profile not found');
        }
        return this.mapProfileToDto(profile);
    }

    async getKycStatus(user: TradePerson): Promise<TradePersonKycStatusResponse> {
        const profile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) }) || {};
        const profileItemsList = ["firstName", "lastName", "phoneNumber", "pinHash"];
        const personalInfoList = ["homeAddress", "dob"];
        const identityItemsList = ["identityType", "identityData", "photoIdUrl", "addressProofUrl"];
        const healthAndSafetyComplianceItemsList = ["healthAndSafetyCertificateUrl", "healthAndSafetyCertificateExpiryDate", "healthAndSafetyCertificateIssueDate"];
        const policeCharacterReportItemsList = ["policeCharacterReportUrl"];
        const bankDetailsItemsList = ["bankAccounts"];
        const mainTradeItemsList = ["mainTradeCategory"];
        return {
            profileCompleted: profileItemsList.every(item => !!profile[item]),
            personalInformationCompleted: personalInfoList.every(item => !!profile[item]),
            identityCompleted: identityItemsList.every(item => !!profile[item]),
            healthAndSafetyComplianceCompleted: healthAndSafetyComplianceItemsList.every(item => !!profile[item]),
            policeCharacterReportCompleted: policeCharacterReportItemsList.every(item => !!profile[item]),
            bankDetailsCompleted: bankDetailsItemsList.every(item => !!profile[item] && Array.isArray(profile[item]) && profile[item].length > 0),
            mainTradeCompleted: mainTradeItemsList.every(item => !!profile[item]),
        }
    }

    private async ensureKycCompleted(profileId: string) {
        const profile = await this.tradePersonKycRepo.findById(profileId);
        if (!profile) throw new BadRequestException('KYC profile not found');
        const profileItemsList = ["firstName", "lastName", "phoneNumber", "pinHash"];
        const identityItemsList = ["identityType", "identityData", "photoIdUrl"];
        const addressVerificationItemsList = ["addressProofUrl"];

        const profileCompleted = profileItemsList.every(item => !!(profile as any)[item]);
        const identityCompleted = identityItemsList.every(item => !!(profile as any)[item]);
        const addressCompleted = addressVerificationItemsList.every(item => !!(profile as any)[item]);

        if (!profileCompleted || !identityCompleted || !addressCompleted) {
            throw new BadRequestException('All KYC steps must be completed by the user before approval');
        }

        return profile;
    }

    async approveKyc(profileId: string, adminUserId: string) {
        const profile = await this.ensureKycCompleted(profileId);
        const updated = await this.tradePersonKycRepo.approveById(profileId, adminUserId);
        await this.auditService.log('KYC_APPROVED', adminUserId, { profileId }, `Approved KYC for ${profileId}`);
        // Emit KYC approved email
        const user = await this.tradePersonUserRepo.findById(updated?.user?.toString() || profile.user.toString());
        if (user?.email) {
            this.eventEmitter.emit('Send.KycApproved', {
                to: user.email,
                name: user.userName || 'Valued Customer',
                additionalMessage: 'You can now receive job offers and manage your services on TradeExpertsGrid.',
                cta_url: `${this.configService.get<string>('frontEndLink') || 'https://www.tradeexpertsgrid.com'}/dashboard`,
                cta_text: 'Go to Dashboard',
            });
        }
        return updated;
    }

    async rejectKyc(profileId: string, adminUserId: string, reason: string) {
        if (!reason || reason.trim() === '') throw new BadRequestException('Rejection reason is required');
        const profile = await this.tradePersonKycRepo.findById(profileId);
        if (!profile) throw new BadRequestException('KYC profile not found');
        const updated = await this.tradePersonKycRepo.rejectById(profileId, adminUserId, reason);
        await this.auditService.log('KYC_REJECTED', adminUserId, { profileId, reason }, `Rejected KYC for ${profileId}: ${reason}`);
        // Emit KYC rejected email
        const user = await this.tradePersonUserRepo.findById(updated?.user?.toString() || profile.user.toString());
        if (user?.email) {
            this.eventEmitter.emit('Send.KycRejected', {
                to: user.email,
                name: user.userName || 'Valued Customer',
                rejectionReason: reason,
                cta_url: `${this.configService.get<string>('frontEndLink') || 'https://www.tradeexpertsgrid.com'}/kyc`,
                cta_text: 'Update KYC',
            });
        }
        return updated;
    }

    async completeIdentityVerification(user: TradePerson, payload: TradePersonIdentityVerificationDto): Promise<TradePersonProfileDto> {
        const { identityType, identityData, photoIdUrl, addressProofUrl } = payload;
        // verify via external provider before persisting (if a provider supports it)
        let verification;
        if (this.identityVerifier.verifyIdentity) {
            verification = await this.identityVerifier.verifyIdentity(identityType, identityData);
        } else if (this.identityVerifier.verifyNin) {
            // backwards compatibility: delegate to verifyNin when provider only supports NIN
            verification = await this.identityVerifier.verifyNin(identityData);
        }

        if (verification && !verification.success) {
            throw new BadRequestException(`${identityType} verification failed`);
        }

        // encrypt identity data before persisting
        const encrypted = this.cryptoService.encrypt(identityData, this.configService.get<string>('NIN_ENCRYPTION_KEY'));
        const profile: any = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) }) || {};
        profile.identityType = identityType;
        profile.identityData = encrypted;
        profile.addressProofUrl = addressProofUrl;
        if (photoIdUrl) profile.photoIdUrl = photoIdUrl;
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);

        // return profile data (do not include decrypted identity data here for safety)
        return this.mapProfileToDto(saved);
    }

    /**
     * Return the decrypted identity data for an authorised caller.
     */
    async getDecryptedIdentityData(user: TradePerson, encryptionKey?: string): Promise<string | null> {
        const profile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) });
        if (!profile || !profile.identityData) return null;
        return this.cryptoService.decrypt(profile.identityData, encryptionKey);
    }

    async completeAddressVerification(
        user: TradePerson,
        address: string,
        addressProofUrl: string,
        location?: { type: 'Point'; coordinates: [number, number] },
        serviceAreas?: ServiceAreaDto[],
    ): Promise<TradePersonProfileDto> {
        const profile: any = { address, addressProofUrl, tradeAddress: address };
        if (location?.coordinates?.length === 2) {
            profile.location = {
                type: 'Point',
                coordinates: location.coordinates,
            };
        }

        if (Array.isArray(serviceAreas)) {
            profile.serviceAreas = serviceAreas
                .filter((area) => area?.address && area?.location?.coordinates?.length === 2)
                .map((area) => ({
                    address: area.address,
                    location: {
                        type: 'Point',
                        coordinates: area.location.coordinates,
                    },
                }));
        }

        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    async completePersonalInformation(user: TradePerson, personalInfoDto: any): Promise<any> {
        const profile: any = { ...personalInfoDto };
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    async completeHealthAndSafetyCompliance(user: TradePerson, healthAndSafetyComplianceDto: HealthAndSafetyComplianceDto): Promise<TradePersonProfileDto> {
        const profile: TradePersonKycProfile = {};
        this.validateHSDates(healthAndSafetyComplianceDto);
        profile.healthAndSafetyCertificateIssueDate = healthAndSafetyComplianceDto.issuedDate;
        profile.healthAndSafetyCertificateExpiryDate = healthAndSafetyComplianceDto.expiryDate;
        profile.healthAndSafetyCertificateUrl = healthAndSafetyComplianceDto.certificateUrl;

        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    private validateHSDates(dto: HealthAndSafetyComplianceDto) {
        const expiryDate = new Date(dto.expiryDate);
        const issuedDate = new Date(dto.issuedDate);
        if (isNaN(expiryDate.getTime())) {
            throw new BadRequestException('Invalid expiry date format');
        }

        if (isNaN(issuedDate.getTime())) {
            throw new BadRequestException('Invalid issued date format');
        }

        if (issuedDate > new Date()) {
            throw new BadRequestException('Health and Safety Certificate issued date cannot be in the future');
        }

        if (expiryDate < new Date()) {
            throw new BadRequestException('Health and Safety Certificate has expired');
        }
    }

    async completePoliceCharacterReport(user: TradePerson, policeCharacterReportDto: PoliceCharacterReportDto): Promise<any> {
        const profile: TradePersonKycProfile = {};
        profile.policeCharacterReportUrl = policeCharacterReportDto.certificateUrl;
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    async completeBankDetails(user: TradePerson, bankDetailsDto: BankDetailsDto): Promise<any> {
        const profile: TradePersonKycProfile = {};
        // do bank account verification here
        const accountDetails = await this.walletService.resolveAccountName(bankDetailsDto.accountNumber, bankDetailsDto.bankCode, this.configService.get<string>('APP_ENV') === 'development');
        const existingProfile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) });
        if (existingProfile && existingProfile.bankAccounts && existingProfile.bankAccounts.length > 0) {
            // ensure no duplicate bank accounts are added
            const duplicate = existingProfile.bankAccounts.find(acc => acc.accountNumber === accountDetails.accountNumber && acc.bankCode === accountDetails.bankCode);
            if (duplicate) {
                throw new BadRequestException('This bank account is already linked to your profile');
            }
            existingProfile.bankAccounts.push({
                accountName: accountDetails.accountName,
                bankCode: accountDetails.bankCode,
                accountNumber: accountDetails.accountNumber
            });
            const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, existingProfile);
            return this.mapProfileToDto(saved);
        }
        profile.bankAccounts = [{
            accountName: accountDetails.accountName,
            bankCode: accountDetails.bankCode,
            accountNumber: accountDetails.accountNumber
        }];
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    async deleteBankAccount(user: TradePerson, accountNumber: string): Promise<any> {
        const existingProfile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(user._id) });
        if (!existingProfile || !existingProfile.bankAccounts || existingProfile.bankAccounts.length === 0) {
            throw new BadRequestException('No bank accounts found for this user');
        }
        const updatedBankAccounts = existingProfile.bankAccounts.filter(acc => acc.accountNumber !== accountNumber);
        if (updatedBankAccounts.length === existingProfile.bankAccounts.length) {
            throw new BadRequestException('Bank account not found');
        }
        existingProfile.bankAccounts = updatedBankAccounts;
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, existingProfile);
        return this.mapProfileToDto(saved);
    }

    async completeMainTrade(user: TradePerson, mainTradeDto: any): Promise<any> {
        const profile: any = { ...mainTradeDto };
        const saved = await this.tradePersonKycRepo.updateWithUpsert({ user: new mongoose.Types.ObjectId(user._id) }, profile);
        return this.mapProfileToDto(saved);
    }

    async listApprovedTradePersons(params?: {
        lat?: number;
        lng?: number;
        radiusKm?: number;
        categorySlug?: string;
    }): Promise<any[]> {
        let approvedProfiles: TradePersonKycProfile[];

        // Geo-location filtering
        if (params?.lat != null && params?.lng != null && params?.radiusKm != null) {
            approvedProfiles = await this.tradePersonKycRepo.findNearLocationWithUser(
                [params.lng, params.lat],
                params.radiusKm * 1000,
            );
        } else {
            approvedProfiles = await this.tradePersonKycRepo.findApprovedProfiles();
        }

        // Pre-populate mainTradeCategory on user if not already populated
        const results: any[] = [];

        for (const kycProfile of approvedProfiles) {
            const user: any = kycProfile.user;

            // Filter out users who have disabled public profile
            if (user?.settings?.privacy?.publicProfile === false) {
                continue;
            }

            const mainTrade = user?.mainTradeCategory;

            // Filter by categorySlug if provided
            if (params?.categorySlug && mainTrade) {
                const slug = typeof mainTrade === 'object' ? mainTrade.categorySlug : null;
                if (!slug || slug !== params.categorySlug) {
                    continue;
                }
            }

            // Fetch trade person profile for stats
            const profile = await this.tradePersonProfileRepo.findByUserId(user._id.toString());

            // Calculate distance if geo params provided
            let distance: number | undefined;
            if (params?.lat != null && params?.lng != null && kycProfile.location?.coordinates) {
                distance = this.calculateDistance(
                    params.lat, params.lng,
                    kycProfile.location.coordinates[1], kycProfile.location.coordinates[0],
                );
            }

            results.push({
                _id: user?._id?.toString(),
                firstName: kycProfile.firstName || '',
                lastName: kycProfile.lastName || '',
                userName: user?.userName || '',
                phoneNumber: user?.phoneNumber || '',
                profileAvatar: user?.profileAvatar || profile?.profileAvatar || '',
                userType: user?.userType,
                mainTradeCategory: mainTrade?._id ? {
                    _id: mainTrade._id.toString(),
                    name: mainTrade.title || mainTrade.name || '',
                    categorySlug: mainTrade.categorySlug,
                } : mainTrade?.toString?.() || null,
                yearsOfExperience: profile?.yearsOfExperience || (kycProfile as any).yearsOfExperience || 0,
                serviceDescription: profile?.serviceDescription || '',
                averageRating: profile?.averageRating ?? 0,
                totalReviews: profile?.totalReviews ?? 0,
                jobsCompleted: profile?.jobsCompleted ?? 0,
                successRate: profile?.successRate ?? 0,
                distance,
                kycStatus: kycProfile.status,
            });
        }

        // Sort by distance if geo params provided
        if (params?.lat != null && params?.lng != null) {
            results.sort((a, b) => {
                if (a.distance == null && b.distance == null) return 0;
                if (a.distance == null) return 1;
                if (b.distance == null) return -1;
                return a.distance - b.distance;
            });
        }

        return results;
    }

    async getTradePersonFullProfile(tradePersonId: string): Promise<any> {
        const kycProfile = await this.tradePersonKycRepo.findOne({ user: new mongoose.Types.ObjectId(tradePersonId) });
        if (!kycProfile) {
            throw new BadRequestException('Trade person not found');
        }
        if (kycProfile.status !== 'APPROVED') {
            throw new BadRequestException('Trade person profile is not yet approved');
        }

        const user = await this.tradePersonUserRepo.findOne({ _id: tradePersonId });
        if (!user) {
            throw new BadRequestException('Trade person user not found');
        }
        if (user?.settings?.privacy?.publicProfile === false) {
            throw new BadRequestException('This trade person has disabled their public profile');
        }

        const profile = await this.tradePersonProfileRepo.findByUserId(tradePersonId);

        const reviews = await this.reviewRepo.findByTradePersonId(tradePersonId);
        const averageRating = await this.reviewRepo.getAverageRating(tradePersonId);

        const mainTrade = user?.mainTradeCategory;
        return {
            _id: user._id?.toString(),
            firstName: kycProfile.firstName || '',
            lastName: kycProfile.lastName || '',
            userName: user.userName || '',
            phoneNumber: user.phoneNumber || '',
            profileAvatar: user.profileAvatar || profile?.profileAvatar || '',
            userType: user.userType,
            mainTradeCategory: mainTrade?._id ? {
                _id: mainTrade._id.toString(),
                name: mainTrade.title || '',
                categorySlug: mainTrade.categorySlug,
            } : mainTrade?.toString?.() || null,
            businessName: profile?.businessName || '',
            serviceDescription: profile?.serviceDescription || '',
            yearsOfExperience: profile?.yearsOfExperience || 0,
            skills: profile?.skills || [],
            schedule: profile?.schedule || [],
            portfolio: (profile?.portfolio || []).map((p: any) => ({
                projectTitle: p.projectTitle,
                projectDescription: p.projectDescription,
                images: p.images || [],
            })),
            averageRating: profile?.averageRating ?? averageRating ?? 0,
            totalReviews: profile?.totalReviews ?? reviews.length,
            jobsCompleted: profile?.jobsCompleted ?? 0,
            successRate: profile?.successRate ?? 0,
            reviews: reviews.map((r: any) => ({
                _id: r._id.toString(),
                rating: r.rating,
                comment: r.comment,
                createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : undefined,
            })),
            kycStatus: kycProfile.status,
        };
    }

    /**
     * Calculate distance between two coordinates in km using the Haversine formula.
     */
    private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const R = 6371; // Earth's radius in km
        const dLat = this.toRad(lat2 - lat1);
        const dLng = this.toRad(lng2 - lng1);
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 100) / 100; // Round to 2 decimal places
    }

    private toRad(deg: number): number {
        return deg * (Math.PI / 180);
    }
}
