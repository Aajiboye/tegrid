import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TradePerson } from '../models/trade-person-user.model';

@Injectable()
export class TradePersonUserRepository {
  constructor(
    @InjectModel(TradePerson.name)
    private readonly model: Model<TradePerson>,
  ) {}

  async findById(id: string, options?: { includePassword?: boolean }): Promise<TradePerson> {
    let dbQuery = this.model.findById(id);
    if (options?.includePassword) {
      dbQuery = dbQuery.select('+password');
    }
    return dbQuery;
  }

  async findOne(query: any, options?: { includePassword?: boolean }): Promise<TradePerson> {
    let dbQuery = this.model.findOne(query).populate('mainTradeCategory');
    if (options?.includePassword) {
      dbQuery = dbQuery.select('+password');
    }
    return dbQuery;
  }

  async updateWithUpsert(query: any, payload: any): Promise<TradePerson> {
    return this.model.findOneAndUpdate(query, payload, { upsert: true, new: true });
  }

  async save(payload: TradePerson) {
    const newProfile = new this.model(payload);
    return newProfile.save();
  }

  // Admin actions (optional)
  async approveById(id: string, approverId: string) {
    return this.model.findByIdAndUpdate(id, { status: 'APPROVED', approvedBy: approverId, approvedAt: new Date() }, { new: true });
  }

  async rejectById(id: string, approverId: string, reason: string) {
    return this.model.findByIdAndUpdate(id, { status: 'REJECTED', approvedBy: approverId, approvedAt: new Date(), rejectionReason: reason }, { new: true });
  }
}
