import { Injectable } from '@nestjs/common';
import { PlatformConfigRepository } from '../repositories/platform-config.repo';

@Injectable()
export class PlatformConfigService {
  constructor(
    private readonly configRepo: PlatformConfigRepository,
  ) {}

  async getManagementFeeRate(): Promise<number> {
    return this.configRepo.getManagementFeeRate();
  }

  async getConfig(): Promise<{ managementFeeRate: number }> {
    const rate = await this.getManagementFeeRate();
    return { managementFeeRate: rate };
  }

  async updateManagementFeeRate(managementFeeRate: number): Promise<{ managementFeeRate: number }> {
    await this.configRepo.upsertManagementFeeRate(managementFeeRate);
    return { managementFeeRate };
  }
}
