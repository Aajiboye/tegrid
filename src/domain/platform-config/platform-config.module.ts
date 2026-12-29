import { Module, OnModuleInit } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PlatformConfig, PlatformConfigSchema } from './models/platform-config.model';
import { PlatformConfigRepository } from './repositories/platform-config.repo';
import { PlatformConfigService } from './services/platform-config.service';
import { PlatformConfigController } from './controllers/platform-config.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PlatformConfig.name, schema: PlatformConfigSchema },
    ]),
  ],
  providers: [PlatformConfigRepository, PlatformConfigService],
  controllers: [PlatformConfigController],
  exports: [PlatformConfigService],
})
export class PlatformConfigModule implements OnModuleInit {
  constructor(private readonly configService: PlatformConfigService) {}

  async onModuleInit() {
    // Seed the default management fee rate (7.5%) on app startup if not already set
    await this.configService.updateManagementFeeRate(7.5);
  }
}
