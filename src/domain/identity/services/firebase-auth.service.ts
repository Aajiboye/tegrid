import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as admin from 'firebase-admin';
import { HomeOwnerRepository } from '../repositories/user.repo';
import { TradePersonUserRepository } from '../repositories/trade-person-user.repo';
import { TokenService } from '../../../shared/services/token.service';
import { ConfigService } from '@nestjs/config';
import { Role } from '../enums/roles.enum';
import { UserType } from '../enums/user-types.enum';
import { OAuth2Client } from 'google-auth-library';
import { FirebaseAuthClient } from '../dtos/auth.payload.dto';
import * as jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';

@Injectable()
export class FirebaseAuthService {
  private readonly logger = new Logger(FirebaseAuthService.name);
  private googleClient: OAuth2Client;
  private readonly appleJwks = jwksClient({
    jwksUri: 'https://appleid.apple.com/auth/keys',
    cache: true,
    rateLimit: true,
  });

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

  async signInWithFirebase(
    idToken: string,
    userType: UserType,
    client: FirebaseAuthClient = FirebaseAuthClient.GOOGLE,
  ) {
    if (!idToken) throw new BadRequestException('idToken is required');

    const decoded = await this.verifyByClient(idToken, client, userType);
    if (!decoded) throw new BadRequestException('Invalid token');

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
        phoneNumber: phoneNumber ?? undefined,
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

  private async verifyByClient(
    idToken: string,
    client: FirebaseAuthClient,
    userType: UserType,
  ): Promise<Record<string, any>> {
    if (client === FirebaseAuthClient.APPLE) {
      return this.verifyAppleIdToken(idToken, userType);
    }

    return this.verifyGoogleIdToken(idToken);
  }

  private async verifyGoogleIdToken(idToken: string): Promise<Record<string, any>> {
    const googleClientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!googleClientId) {
      throw new BadRequestException('Google client not configured');
    }

    if (!this.googleClient) {
      this.googleClient = new OAuth2Client(googleClientId);
    }

    const ticket = await this.googleClient.verifyIdToken({ idToken, audience: googleClientId });
    const payload = ticket.getPayload();
    if (!payload) {
      throw new BadRequestException('Invalid Google token');
    }

    return payload as Record<string, any>;
  }

  private resolveAppleClientId(userType: UserType): string | undefined {
    if (userType === UserType.HomeOwner) {
      return (
        this.config.get<string>('APPLE_CLIENT_ID_HOME_OWNER')
      );
    }

    return (
      this.config.get<string>('APPLE_CLIENT_ID_TRADE_PERSON')
    );
  }

  private async verifyAppleIdToken(
    idToken: string,
    userType: UserType,
  ): Promise<Record<string, any>> {
    const appleClientId = this.resolveAppleClientId(userType);
    if (!appleClientId) {
      throw new BadRequestException('Apple client not configured');
    }

    const decoded = jwt.decode(idToken, { complete: true }) as
      | { header?: { kid?: string } }
      | null;

    const kid = decoded?.header?.kid;
    if (!kid) {
      throw new BadRequestException('Invalid Apple token header');
    }

    const signingKey = await this.appleJwks.getSigningKey(kid);
    const publicKey = signingKey.getPublicKey();

    try {
      const verified = jwt.verify(idToken, publicKey, {
        algorithms: ['RS256'],
        issuer: 'https://appleid.apple.com',
        audience: appleClientId,
      }) as Record<string, any>;

      return verified;
    } catch (error) {
      this.logger.warn(`Apple token verification failed: ${(error as Error).message}`);
      throw new BadRequestException('Invalid Apple token');
    }
  }
}