import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PlatformConfig } from '../models/platform-config.model';

@Injectable()
export class PlatformConfigRepository {
  constructor(
    @InjectModel(PlatformConfig.name)
    private readonly model: Model<PlatformConfig>,
  ) {}

  async findGlobal(): Promise<PlatformConfig | null> {
    return this.model.findOne({ key: 'global' }).lean();
  }

  async upsertManagementFeeRate(managementFeeRate: number): Promise<PlatformConfig> {
    return this.model
      .findOneAndUpdate(
        { key: 'global' },
        { $set: { managementFeeRate } },
        { upsert: true, new: true },
      )
      .lean();
  }

  async getManagementFeeRate(): Promise<number> {
    const config = await this.findGlobal();
    return config?.managementFeeRate ?? 7.5;
  }
}
