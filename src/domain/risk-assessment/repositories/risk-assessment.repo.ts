import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RiskAssessment } from '../models/risk-assessment.model';
import { RiskAssessmentStatus } from '../enums/risk-assessment.enum';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';
import { paginateQuery } from 'src/shared/utils/pagination.util';

@Injectable()
export class RiskAssessmentRepository {
    constructor(
        @InjectModel(RiskAssessment.name)
        private readonly riskAssessmentModel: Model<RiskAssessment>,
    ) {}

    async create(data: Partial<RiskAssessment>): Promise<RiskAssessment> {
        const assessment = new this.riskAssessmentModel(data);
        return assessment.save();
    }

    async findByJobId(jobRequestId: string | Types.ObjectId): Promise<RiskAssessment | null> {
        return this.riskAssessmentModel
            .findOne({ jobRequest: new Types.ObjectId(jobRequestId) })
            .populate('jobRequest')
            .populate('tradePerson')
            .lean();
    }

    async findByTradePersonAndJob(
        tradePersonId: string | Types.ObjectId,
        jobRequestId: string | Types.ObjectId,
    ): Promise<RiskAssessment | null> {
        return this.riskAssessmentModel
            .findOne({
                tradePerson: new Types.ObjectId(tradePersonId),
                jobRequest: new Types.ObjectId(jobRequestId),
            })
            .lean();
    }

    async findAll(
        pageOptions: PageOptions,
        filters: { status?: RiskAssessmentStatus; jobTypeId?: string } = {},
    ): Promise<PaginatedResponse<RiskAssessment>> {
        const query: any = {};
        if (filters.status) query.status = filters.status;

        const baseQuery = this.riskAssessmentModel.find(query);

        return paginateQuery(baseQuery, pageOptions);
    }

    async countByJobId(jobRequestId: string | Types.ObjectId): Promise<number> {
        return this.riskAssessmentModel.countDocuments({
            jobRequest: new Types.ObjectId(jobRequestId),
        });
    }

    async update(
        id: string | Types.ObjectId,
        data: Partial<RiskAssessment>,
    ): Promise<RiskAssessment | null> {
        return this.riskAssessmentModel
            .findByIdAndUpdate(id, data, { new: true })
            .lean();
    }
}
