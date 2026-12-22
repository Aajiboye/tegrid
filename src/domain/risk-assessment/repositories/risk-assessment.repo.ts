import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RiskAssessment } from '../models/risk-assessment.model';
import { RiskAssessmentStatus } from '../enums/risk-assessment.enum';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';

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

    async findByTradePerson(
        tradePersonId: string | Types.ObjectId,
        pageOptions: PageOptions,
    ): Promise<PaginatedResponse<RiskAssessment[]>> {
        const limit = pageOptions?.size || 10;
        const page = pageOptions?.page || 1;
        const skip = (page - 1) * limit;

        const query = { tradePerson: new Types.ObjectId(tradePersonId) };

        const items = await this.riskAssessmentModel
            .find(query)
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .populate('jobRequest')
            .lean();

        const count = await this.riskAssessmentModel.countDocuments(query).exec();
        const pageTotal = Math.ceil(count / limit);

        const pagedResponse = new PaginatedResponse<RiskAssessment[]>();
        pagedResponse.data = items;
        pagedResponse.page = page;
        pagedResponse.size = limit;
        pagedResponse.pageTotal = pageTotal;
        pagedResponse.hasNext = page < pageTotal;
        pagedResponse.hasPrevious = page > 1;

        return pagedResponse;
    }

    async findAll(
        pageOptions: PageOptions,
        filters: { status?: RiskAssessmentStatus; jobTypeId?: string } = {},
    ): Promise<PaginatedResponse<RiskAssessment[]>> {
        const limit = pageOptions?.size || 10;
        const page = pageOptions?.page || 1;
        const skip = (page - 1) * limit;

        const query: any = {};
        if (filters.status) query.status = filters.status;

        const items = await this.riskAssessmentModel
            .find(query)
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();

        const count = await this.riskAssessmentModel.countDocuments(query).exec();
        const pageTotal = Math.ceil(count / limit);

        const pagedResponse = new PaginatedResponse<RiskAssessment[]>();
        pagedResponse.data = items;
        pagedResponse.page = page;
        pagedResponse.size = limit;
        pagedResponse.pageTotal = pageTotal;
        pagedResponse.hasNext = page < pageTotal;
        pagedResponse.hasPrevious = page > 1;

        return pagedResponse;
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
