import { Module, forwardRef } from '@nestjs/common';
import { AuthService } from './services/home-owner-auth.service';
import { TokenRepository } from './repositories/token.repo';
import { HomeOwner, HomeOwnerSchema } from './models/home-owner-user.model';
import { MongooseModule } from '@nestjs/mongoose';
import { TokenService } from '../../shared/services/token.service';
import { AuthController } from './controllers/auth.controller';
import { Token, TokenSchema } from './models/token.model';
import { FirebaseAuthController } from './controllers/firebase-auth.controller';
import { FirebaseAuthService } from './services/firebase-auth.service';
import { EmailUtilService } from '../../shared/utils/email.util';
import { PasswordUtilService } from '../../shared/utils/password.util';
import { OTPUtilService } from '../../shared/utils/otp.utils';
import { PhoneUtilService } from '../../shared/utils/phone.utils';
import { SharedModule } from '../../shared/shared.module';
import { HomeOwnerKycController } from './controllers/home-owner-kyc.controller';
import { HomeOwnerKycService } from './services/home-owner-kyc.service';
import { HomeOwnerKycRepository } from './repositories/homeowner-kyc.repo';
import { AdminService } from './services/admin.service';
import { HomeOwnerKycProfile, HomeOwnerKycProfileSchema } from './models/homeowner-kyc.model';
import { PhoneNumberVerificationRepository } from './repositories/phone-verification.repo';
import { PhoneNumberVerification, PhoneNumberVerificationSchema } from './models/phone-number-verifications.model';
import { CryptoService } from '../../shared/services/crypto.service';
import { RoleGuard } from 'src/guards/role.guard';
import { VerifyMeProvider } from './providers/verifyme.provider';
import { IDENTITY_VERIFIER } from './providers/constants';
import { AuditModule } from 'src/shared/audit.module';
import { Admin, AdminSchema } from './models/admin.model';
import { AdminRepository } from './repositories/admin.repo';
import { AdminAuthController } from './controllers/admin-auth.controller';
import { AuditService } from '../../shared/services/audit.service';
import { AuditRepository } from '../../shared/repositories/audit.repo';
import { AuditLog, AuditLogSchema } from 'src/shared/models/audit.model';
import { TradePersonAuthService } from './services/trade-person-auth.service';
import { TradePersonUserRepository } from './repositories/trade-person-user.repo';
import { TradePerson, TradePersonSchema } from './models/trade-person-user.model';
import { TradePersonKycService } from './services/trade-person-kyc.service';
import { TradePersonKycController } from './controllers/trade-person-kyc.controller';
import { BaseKycService } from './services/base-kyc.service';
import { HomeOwnerRepository } from './repositories/user.repo';
import { TradePersonKycRepository } from './repositories/trade-person-kyc.repo';
import { UserTypeGuard } from 'src/guards/user-type.guard';
import { TradePersonKycProfile, TradePersonKycProfileSchema } from './models/trade-person-kyc.model';
import { TradePersonProfile, TradePersonProfileSchema } from './models/trade-person-profile.model';
import { TradePersonProfileRepository } from './repositories/trade-person-profile.repo';
import { TradePersonProfileService } from './services/trade-person-profile.service';
import { TradePersonProfileController } from './controllers/trade-person-profile.controller';
import { JobsModule } from '../jobs/jobs.module';
import { JobTypeRepository } from 'src/domain/jobs/repositories/job-type.repo';
import { JobType, JobTypeSchema } from '../jobs/models/job-type.model';
import { WalletModule } from '../wallet/wallet.module';
import { CompetencyTest, CompetencyTestSchema } from '../competency-assessment/models/competency-tests';
import { CompetencyTestRepository } from '../competency-assessment/repositories/competency-test.repo';
import { AdminKycController } from './controllers/admin-kyc.controller';
import { TradePersonListingController } from './controllers/trade-person-listing.controller';
import { AdminDashboardController } from './controllers/admin-dashboard.controller';
import { AdminDashboardService } from './services/admin-dashboard.service';
import { JobRequest, JobRequestSchema } from '../jobs/models/job-request.model';
import { JobRequestQuotation, JobRequestQuotationSchema } from '../jobs/models/job-request-quotation.model';
import { JobRequestQuotationEvent, JobRequestQuotationEventSchema } from '../jobs/models/job-request-quotation-event.model';
import { Payment, PaymentSchema } from '../jobs/models/payment.model';
import { Review, ReviewSchema } from '../jobs/models/review.model';
import { ReviewRepository } from '../jobs/repositories/review.repo';
import { JobRequestRepository } from '../jobs/repositories/job-request.repo';
import { RentalReservation, RentalReservationSchema } from '../store/models/rental-reservation.model';
import { StorePayment, StorePaymentSchema } from '../store/models/store-payment.model';


@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HomeOwner.name, schema: HomeOwnerSchema },
      { name: Token.name, schema: TokenSchema },
      { name: HomeOwnerKycProfile.name, schema: HomeOwnerKycProfileSchema },
      { name: TradePerson.name, schema: TradePersonSchema },
      { name: PhoneNumberVerification.name, schema: PhoneNumberVerificationSchema },
      { name: Admin.name, schema: AdminSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: TradePersonKycProfile.name, schema: TradePersonKycProfileSchema },
  { name: TradePersonProfile.name, schema: TradePersonProfileSchema },
  { name: JobType.name, schema: JobTypeSchema },
      { name: CompetencyTest.name, schema: CompetencyTestSchema },
      { name: JobRequest.name, schema: JobRequestSchema },
      { name: JobRequestQuotation.name, schema: JobRequestQuotationSchema },
      { name: JobRequestQuotationEvent.name, schema: JobRequestQuotationEventSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: Review.name, schema: ReviewSchema },
      { name: RentalReservation.name, schema: RentalReservationSchema },
      { name: StorePayment.name, schema: StorePaymentSchema },

    ]),
    AuditModule,
    SharedModule,
    JobsModule,
    WalletModule,
  ],
  providers: [
    TokenRepository,
    AuthService,
    TokenService,
    FirebaseAuthService,
    HomeOwnerRepository,
    EmailUtilService,
    PasswordUtilService,
    OTPUtilService,
    PhoneUtilService,
    TradePersonUserRepository,
    HomeOwnerKycService,
    HomeOwnerKycRepository,
    TradePersonAuthService,
    TradePersonKycService,
    BaseKycService,
    PhoneNumberVerificationRepository,
    CryptoService,
    RoleGuard,
    UserTypeGuard,
    AdminRepository,
    AdminService,
    AuditService,
    AuditRepository,
    // pluggable identity verifier (bound to token)
    TradePersonKycRepository,
    JobTypeRepository,
    TradePersonProfileRepository,
    TradePersonProfileService,
    CompetencyTestRepository,
    ReviewRepository,
    JobRequestRepository,
    AdminDashboardService,
    {
      provide: IDENTITY_VERIFIER,
      useClass: VerifyMeProvider,
    },
  ],
  controllers: [
    AuthController,
    FirebaseAuthController,
    HomeOwnerKycController,
    TradePersonKycController,
    TradePersonProfileController,
    TradePersonListingController,
    AdminAuthController,
    AdminKycController,
    AdminDashboardController,
    (require('./controllers/trade-person-auth.controller').TradePersonAuthController),
  ],
  exports: [
    HomeOwnerRepository,
    TradePersonUserRepository,
    TokenRepository,
    HomeOwnerKycService,
    HomeOwnerKycRepository,
    AdminService,
    AdminRepository,
    TradePersonKycService,
    TradePersonKycRepository,
    IDENTITY_VERIFIER,
  ],
})
export class UserModule { }
