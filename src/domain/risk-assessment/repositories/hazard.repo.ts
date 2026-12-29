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
        return this.hazardModel.findById(id).populate('jobTypes').lean();
    }

    async update(id: string | Types.ObjectId, data: Partial<Hazard>): Promise<Hazard | null> {
        return this.hazardModel.findByIdAndUpdate(id, data, { new: true }).populate('jobTypes').lean();
    }

    async softDelete(id: string | Types.ObjectId): Promise<Hazard | null> {
        return this.hazardModel.findByIdAndUpdate(id, { isActive: false }, { new: true }).lean();
    }

    async findAll(filter: { isActive?: boolean; jobType?: string } = {}): Promise<Hazard[]> {
        const query: any = {};
        if (filter.isActive !== undefined) query.isActive = filter.isActive;
        if (filter.jobType) query.jobTypes = new Types.ObjectId(filter.jobType);
        return this.hazardModel.find(query).populate('jobTypes').sort({ createdAt: -1 }).lean();
    }

    async findByJobType(jobTypeId: string | Types.ObjectId | null): Promise<Hazard[]> {
        const query: any = { isActive: true };

        if (jobTypeId) {
            query.$or = [
                { jobTypes: new Types.ObjectId(jobTypeId) },
                { jobTypes: { $size: 0 } },
            ];
        } else {
            query.jobTypes = { $size: 0 };
        }

        return this.hazardModel.find(query).populate('jobTypes').sort({ severityWeight: -1 }).lean();
    }

    async findByIds(ids: Types.ObjectId[]): Promise<Hazard[]> {
        return this.hazardModel.find({ _id: { $in: ids }, isActive: true }).lean();
    }
}
