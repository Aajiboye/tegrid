import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Hazard } from '../models/hazard.model';

@Injectable()
export class HazardRepository {
    constructor(@InjectModel(Hazard.name) private readonly hazardModel: Model<Hazard>) {}

    async create(data: Partial<Hazard>): Promise<Hazard> {
        const hazard = new this.hazardModel(data);
        return hazard.save();
    }

    async findById(id: string | Types.ObjectId): Promise<Hazard | null> {
        return this.hazardModel.findById(id).populate('jobType').lean();
    }

    async update(id: string | Types.ObjectId, data: Partial<Hazard>): Promise<Hazard | null> {
        return this.hazardModel.findByIdAndUpdate(id, data, { new: true }).populate('jobType').lean();
    }

    async softDelete(id: string | Types.ObjectId): Promise<Hazard | null> {
        return this.hazardModel.findByIdAndUpdate(id, { isActive: false }, { new: true }).lean();
    }

    async findAll(filter: { isActive?: boolean; jobType?: string } = {}): Promise<Hazard[]> {
        const query: any = {};
        if (filter.isActive !== undefined) query.isActive = filter.isActive;
        if (filter.jobType) query.jobType = new Types.ObjectId(filter.jobType);
        return this.hazardModel.find(query).populate('jobType').sort({ createdAt: -1 }).lean();
    }

    async findByJobType(jobTypeId: string | Types.ObjectId | null): Promise<Hazard[]> {
        const query: any = { isActive: true };
        if (jobTypeId) {
            query.$or = [
                { jobType: new Types.ObjectId(jobTypeId) },
                { jobType: null },
            ];
        } else {
            query.jobType = null;
        }
        return this.hazardModel.find(query).populate('jobType').sort({ severityWeight: -1 }).lean();
    }

    async findByIds(ids: Types.ObjectId[]): Promise<Hazard[]> {
        return this.hazardModel.find({ _id: { $in: ids }, isActive: true }).lean();
    }
}
