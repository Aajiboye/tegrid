import { Module, Global } from '@nestjs/common';
import { EmailUtilService } from './utils/email.util';
import { PasswordUtilService } from './utils/password.util';
import { OTPUtilService } from './utils/otp.utils';
import { PhoneUtilService } from './utils/phone.utils';
import { CryptoService } from './services/crypto.service';
import { TokenService } from './services/token.service';
import { EmailService } from './services/email.service';
import { AuthGuard } from 'src/guards/auth.guard';
import { PushModule } from './push/push.module';
import { CloudinaryService } from './Cloudinary.service';
import { CloudinaryController } from './controllers/cloudinary.controller';

@Global()
@Module({
  imports: [PushModule],
  controllers: [CloudinaryController],
  providers: [
    EmailUtilService,
    PasswordUtilService,
    OTPUtilService,
    PhoneUtilService,
    CryptoService,
    TokenService,
    EmailService,
    AuthGuard,
    CloudinaryService,
  ],
  exports: [
    EmailUtilService,
    PasswordUtilService,
    OTPUtilService,
    PhoneUtilService,
    CryptoService,
    TokenService,
    EmailService,
    AuthGuard,
    CloudinaryService,
  ],
})
export class SharedModule {}
