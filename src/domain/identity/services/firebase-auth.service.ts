import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as admin from 'firebase-admin';
import { HomeOwnerRepository } from '../repositories/user.repo';
import { TradePersonUserRepository } from '../repositories/trade-person-user.repo';
import { TokenService } from '../../../shared/services/token.service';
import { ConfigService } from '@nestjs/config';
import { Role } from '../enums/roles.enum';
import { UserType } from '../enums/user-types.enum';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class FirebaseAuthService {
  private readonly logger = new Logger(FirebaseAuthService.name);
  private googleClient: OAuth2Client;

  constructor(
    private readonly homeOwnerRepo: HomeOwnerRepository,
    private readonly tradePersonRepo: TradePersonUserRepository,
    private readonly tokenService: TokenService,
    private readonly config: ConfigService
  ) {
    // keep constructor thin; init moved to onModuleInit
  }

  // async onModuleInit() {
  //   // Initialize Firebase Admin once when module initializes
  //   if (admin.apps.length) {
  //     this.logger.log('Firebase admin already initialized (skipping)');
  //     return;
  //   }

  //   try {
  //     const useJson = this.config.get<string>('FIREBASE_SERVICE_ACCOUNT_JSON');
  //     if (useJson) {
  //       this.logger.log('Initializing Firebase Admin SDK from JSON env');
  //       const svc = JSON.parse(useJson);
  //       admin.initializeApp({
  //         credential: admin.credential.cert(svc),
  //       });
  //     } else {
  //       this.logger.log('Initializing Firebase Admin SDK with default credentials');
  //       admin.initializeApp();
  //     }
  //     this.logger.log('Firebase admin initialized');
  //   } catch (err) {
  //     this.logger.error('Failed to init Firebase admin', err as any);
  //     // do not throw here — verification will fail later if not configured
  //   }
  // }

  async signInWithFirebase(idToken: string, userType: UserType) {
    if (!idToken) throw new BadRequestException('idToken is required');

    const googleClientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!this.googleClient) {
      if (!googleClientId) throw new BadRequestException('Google client not configured');
      this.googleClient = new OAuth2Client(googleClientId);
    }

    const ticket = await this.googleClient.verifyIdToken({ idToken, audience: googleClientId });
    const decoded: any = ticket.getPayload();
    if (!decoded) throw new BadRequestException('Invalid Google token');

    const firebaseUid = decoded.sub;
    const email = decoded.email ?? null;
    const photoURL = decoded.picture ?? null;
    const phoneNumber = decoded.phone_number ?? null;

    // Select the correct repository based on userType
    const repo = userType === UserType.TradesPerson
      ? this.tradePersonRepo
      : this.homeOwnerRepo;

    // Try find user by firebaseUid then by email
    let user = null;
    try {
      user = firebaseUid ? await repo.findOne({ firebaseUid }) : null;
      if (!user && email) {
        user = await repo.findOne({ email });
      }
    } catch (err) {
      this.logger.error('User lookup failed', err as any);
    }

    // Create minimal (partial) user if not found
    if (!user) {
      const partial: any = {
        firebaseUid,
        email,
        userName: email ? email.split('@')[0] : `user_${firebaseUid.substring(0, 8)}`,
        profileAvatar: photoURL ?? undefined,
        phone: phoneNumber ?? undefined,
        isVerified: true,
        role: Role.User,
        userType,
      };
      user = await repo.save(partial);
    }

    // Issue application JWT
    const payload = {
      email: user.email,
      _id: user._id,
      role: user.role,
      userType: user.userType,
      profileAvatar: user.profileAvatar,
      userName: user.userName,
    };
    const token = this.tokenService.generateAccessToken(payload);

    return {
      id: user._id?.toString?.() ?? user.id ?? null,
      email: user.email ?? null,
      token,
      verified: user.isVerified ?? false,
      userName: user.userName ?? null,
      userRole: user.role ?? null,
      userType: user.userType ?? null,
      profileAvatar: user.profileAvatar ?? null,
    };
  }
}