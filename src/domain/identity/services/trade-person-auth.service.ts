import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { IAuth } from '../interfaces/IAuth';
import {
  LoginPayload,
  LoginResponse,
  SignUpResponse,
  ResetPasswordPayload,
  VerifyEmailPayload,
  VerifyEmailResponse,
  UserSignUpPayLoad,
  UserNameExistenceResponse,
  ForgotPasswordDto,
  AuthProfileResponseDto,
} from '../dtos/auth.payload.dto';
import { TokenService } from '../../../shared/services/token.service';
import { DuplicateUserError } from '../../../shared/errors';
import { TokenRepository } from '../repositories/token.repo';
import { Role } from '../enums/roles.enum';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EmailUtilService } from '../../../shared/utils/email.util';
import { PasswordUtilService } from '../../../shared/utils/password.util';
import { OTPUtilService } from '../../../shared/utils/otp.utils';
import { PhoneUtilService } from '../../../shared/utils/phone.utils';
import { ConfigService } from '@nestjs/config';
import { UserType } from '../enums/user-types.enum';
import { BaseAuthService } from './base.auth.service';
import { TradePersonUserRepository } from '../repositories/trade-person-user.repo';
import { TradePerson } from '../models/trade-person-user.model';
import { Types } from 'mongoose';
import { JobTypeRepository } from 'src/domain/jobs/repositories/job-type.repo';
import { TradePersonKycRepository } from '../repositories/trade-person-kyc.repo';

@Injectable()
export class TradePersonAuthService extends BaseAuthService implements IAuth {
  constructor(
    private readonly tradePersonUserRepo: TradePersonUserRepository,
    private readonly tradePersonKycRepo: TradePersonKycRepository,
    protected readonly tokenRepo: TokenRepository,
    private readonly emailUtil: EmailUtilService,
    private readonly passwordUtil: PasswordUtilService,
    protected readonly otpUtil: OTPUtilService,
    private readonly phoneUtil: PhoneUtilService,
    private readonly tokenService: TokenService,
    private readonly eventEmitter: EventEmitter2,
    protected readonly configService: ConfigService,
    private readonly jobTypeRepo: JobTypeRepository,
  ) {
    super(tokenRepo, otpUtil, configService);
  }



  async getUserNameAvailability(userName: string): Promise<UserNameExistenceResponse> {
    const normalized = (userName || '').trim();
    if (!normalized) {
      return { isTaken: false };
    }

    const user = await this.tradePersonUserRepo.findOne({ userName: normalized });
    return {
      isTaken: user != null,
    };
  }

  async login(_loginPayload: LoginPayload): Promise<LoginResponse> {
    const identifier = _loginPayload.identifier;
    let query = {};
    if (identifier.includes('@')) {
      query = { email: this.emailUtil.normalizeEmail(identifier) };
    } else {
      query = { phoneNumber: this.phoneUtil.normalizePhone(identifier) };
    }
  const user = await this.tradePersonUserRepo.findOne(query, { includePassword: true });
    if (!user) throw new UnauthorizedException('Invalid Credentials');

    // prevent login if user is soft-deleted
    if ((user as any).deletedAt) {
      throw new UnauthorizedException('Account has been deleted');
    }

    // Ensure stored password exists before comparing
    if (!user.password || !this.passwordUtil.comparePasswords(_loginPayload.password, user.password)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = this.tokenService.generateAccessToken({
      email: user.email,
      _id: user._id,
      role: user.role,
      profileAvatar: user.profileAvatar,
      userName: user.userName,
      userType: user.userType,
    });

    user.accessToken = accessToken;
    await this.tradePersonUserRepo.updateWithUpsert({ _id: user._id }, user);

    return {
      _id: user._id.toString(),
      email: user.email,
      token: user.accessToken,
      verified: user.isVerified,
      userName: user.userName,
      userRole: user.role,
      profileAvatar: user.profileAvatar,
      userType: user.userType,
      mainTradeCategory: user.mainTradeCategory,
      location: user.location,
    };
  }
  async completeProfile(_signupPayload: UserSignUpPayLoad): Promise<SignUpResponse> {
    const identifier = _signupPayload.identifier;
    let query = {};
    if (identifier.includes('@')) {
      query = { email: this.emailUtil.normalizeEmail(identifier) };
    } else {
      query = { phoneNumber: this.phoneUtil.normalizePhone(identifier) };
    }

  let user = await this.tradePersonUserRepo.findOne(query, { includePassword: true });

    if (!user) throw new NotFoundException(`User with specified ${identifier.includes('@') ? 'email' : 'phone number'} not found`);

    if (user.password) throw new BadRequestException("Profile is already completed.");

    if (!user.isVerified) throw new BadRequestException(`User ${identifier.includes('@') ? 'email' : 'phone number'} is not verified`);

    user.password = this.passwordUtil.hashPassword(_signupPayload.password);
    user.profileAvatar = _signupPayload.profileAvatar;
    user.userName = _signupPayload.userName;
    user.role = Role.User;
    user.locationAddress = _signupPayload.locationAddress
    
    if (_signupPayload.location?.coordinates?.length === 2) {
      user.location = {
        type: 'Point',
        coordinates: _signupPayload.location.coordinates,
      };
    }

    if (_signupPayload.mainTradeCategory) {

      const jobType = await this.jobTypeRepo.findOne({ _id: new Types.ObjectId(_signupPayload.mainTradeCategory) });
      if (!jobType) {
        throw new BadRequestException('mainTradeCategory does not match any valid job category.');
      }

      user.mainTradeCategory = jobType;
    } else {
      user.mainTradeCategory = null;
    }

    user = await this.tradePersonUserRepo.save(user);

    // Fire asynchronous LMS registration with EduVelox
    this.eventEmitter.emit('lms.tradeperson.registered', {
      tradePersonId: user._id.toString(),
    });

    return {
      userName: user.userName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      verified: user.isVerified,
      profileAvatar: user.profileAvatar,
    };
  }

  


  async forgotPassword(forgotPasswordDto: ForgotPasswordDto): Promise<void> {
    const email = this.emailUtil.normalizeEmail(forgotPasswordDto.email);
    const user = await this.tradePersonUserRepo.findOne({ email });
    if (!user) return;

    const otp = await this.requestOtp(email, 'RESET_PASSWORD');
    this.eventEmitter.emit('Send.ForgotPassword', {
      name: user.userName,
      to: email,
      otp,
      subject: 'TradeExpertsGrid Forgot Password',
    });
  }

  async resetPassword(
    _resetPasswordPayload: ResetPasswordPayload,
  ): Promise<void> {
    const email = this.emailUtil.normalizeEmail(_resetPasswordPayload.email);
    const user = await this.tradePersonUserRepo.findOne({
      email,
    }, { includePassword: true });
    if (!user) throw new UnauthorizedException('Invalid Credentials');

    const token = await this.tokenRepo.findOne({
      tokenType: 'RESET_PASSWORD',
      userId: user.email,
      otp: _resetPasswordPayload.otp,
      expiresAt: { $gte: Date.now() },
    });

    if (!token) throw new BadRequestException("OTP expired or doesn't exist");

    user.password = this.passwordUtil.hashPassword(_resetPasswordPayload.newPassword);
    this.tradePersonUserRepo.save(user);
    this.tokenRepo.deleteById(token._id.toString());
  }

  async requestVerificationOtp(identifier: string): Promise<void> {
    if ((identifier || '').includes('@')) {
      await this.requestEmailVerificationOtp(identifier);
    } else {
      await this.requestPhoneNumberVerificationOtp(identifier);
    }
  }

  async requestEmailVerificationOtp(identifier: string): Promise<void> {
    const email = this.emailUtil.normalizeEmail(identifier);
    const user = await this.tradePersonUserRepo.findOne({ email });
    if (user && user.isVerified) throw new DuplicateUserError("User email is already verified");

    const otp = await this.requestOtp(email, 'TRADEPERSON_ONBOARDING');
    this.eventEmitter.emit('Send.NewUser', {
      name: email,
      to: email,
      otp,
      subject: 'TradeExpertsGrid Email Verification',
    });
    return;
  }

  async requestPhoneNumberVerificationOtp(phoneNumber: string): Promise<void> {
    const phone = this.phoneUtil.normalizePhone(phoneNumber);
    const user = await this.tradePersonUserRepo.findOne({ phoneNumber: phone });
    if (user && user.isVerified) throw new DuplicateUserError("User phone number is already verified");
    
    const otp = await this.requestOtp(phone, 'TRADEPERSON_ONBOARDING');

    this.eventEmitter.emit('Send.PhoneVerification', {
      name: phone,
      to: phone,
      otp,
      subject: 'TradeExpertsGrid Phone Verification',
    });
    return;
  }

   async verifyEmail(
    verifyEmailPayload: VerifyEmailPayload,
  ): Promise<VerifyEmailResponse> {

    const identifier = verifyEmailPayload.identifier;
    let emailNormalized = '';
    let phoneNormalized = '';
    const query = {tokenType: 'TRADEPERSON_ONBOARDING',
      otp: verifyEmailPayload.otp,
      expiresAt: { $gte: Date.now() },}

    if ((identifier || '').includes('@')) {
      query['userId'] = this.emailUtil.normalizeEmail(identifier);
      emailNormalized = this.emailUtil.normalizeEmail(identifier);
    } else {
      query['userId'] = this.phoneUtil.normalizePhone(identifier);
      phoneNormalized = this.phoneUtil.normalizePhone(identifier);
    }
    const token = await this.tokenRepo.findOne(query);

    if (!token) throw new BadRequestException("OTP expired or doesn't exist");

  const tradePerson = new TradePerson();
  tradePerson.externalId = randomUUID();
  tradePerson.isVerified = true;
  if(emailNormalized) tradePerson.email = emailNormalized;
  if(phoneNormalized) tradePerson.phoneNumber = phoneNormalized;
    tradePerson.userType = UserType.TRADESPERSON;
    this.tradePersonUserRepo.save(tradePerson);

    this.tokenRepo.deleteById(token._id.toString());

    return { verified: tradePerson.isVerified };
  }

  async getProfile(user: TradePerson): Promise<AuthProfileResponseDto> {
    const userProfile = await this.tradePersonUserRepo.findOne({ _id: new Types.ObjectId(user._id) });
    if (!userProfile) throw new NotFoundException('User profile not found');
    return {
      _id: userProfile._id.toString(),
      userName: userProfile.userName,
      email: userProfile.email,
      phoneNumber: userProfile?.phoneNumber || '',
      userType: userProfile.userType,
      profileAvatar: userProfile.profileAvatar,
      verified: userProfile.isVerified,
    };
  }
}
