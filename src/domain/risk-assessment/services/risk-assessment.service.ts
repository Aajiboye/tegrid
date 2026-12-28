import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RiskAssessmentRepository } from '../repositories/risk-assessment.repo';
import { HazardRepository } from '../repositories/hazard.repo';
import { EvaluateRiskDto, HazardAnswerDto } from '../dtos/evaluate-risk.dto';
import { HazardResponse, RiskAssessment } from '../models/risk-assessment.model';
import { RiskLevel, RiskAssessmentStatus } from '../enums/risk-assessment.enum';
import { JobRequest } from 'src/domain/jobs/models/job-request.model';
import { PageOptions, PaginatedResponse } from 'src/shared/dtos/pagination';

@Injectable()
export class RiskAssessmentService {
    constructor(
        private readonly riskAssessmentRepository: RiskAssessmentRepository,
        private readonly hazardRepository: HazardRepository,
        @InjectModel(JobRequest.name) private readonly jobRequestModel: Model<JobRequest>,
        @InjectModel(RiskAssessment.name) private readonly riskAssessmentModel: Model<RiskAssessment>,
    ) {}

    async getHazardsForJobType(jobTypeId: string) {
        return this.hazardRepository.findByJobType(jobTypeId);
    }

    async evaluate(
        jobRequestId: string,
        tradePersonId: string,
        dto: EvaluateRiskDto,
    ): Promise<RiskAssessment> {
        // Check if already assessed
        const existing = await this.riskAssessmentRepository.findByTradePersonAndJob(
            tradePersonId,
            jobRequestId,
        );
        if (existing) {
            throw new BadRequestException('Risk assessment already completed for this job');
        }

        // Validate and fetch hazards
        const hazardIds = dto.responses.map((r) => new Types.ObjectId(r.hazardId));
        const hazards = await this.hazardRepository.findByIds(hazardIds);

        if (hazards.length !== dto.responses.length) {
            throw new BadRequestException('One or more hazard IDs are invalid or inactive');
        }

        // Build response objects with validated data
        const hazardMap = new Map(hazards.map((h) => [h._id!.toString(), h]));
        let totalScore = 0;
        const responses: HazardResponse[] = dto.responses.map((r: HazardAnswerDto) => {
            const hazard = hazards.find((h) => h._id!.toString() === r.hazardId);
            const weight = hazard?.severityWeight || 0;
            if (r.answer) {
                totalScore += weight;
            }
            const response: HazardResponse = {
                hazardId: new Types.ObjectId(r.hazardId),
                question: hazard?.question || 'Unknown hazard',
                answer: r.answer,
                severityWeight: weight,
            };
            return response;
        });


        const riskLevel = this.computeRiskLevel(totalScore);

        const assessment = await this.riskAssessmentRepository.create({
            jobRequest: new Types.ObjectId(jobRequestId),
            tradePerson: new Types.ObjectId(tradePersonId),
            status: RiskAssessmentStatus.COMPLETED,
            responses,
            overallRiskScore: totalScore,
            riskLevel,
            completedAt: new Date(),
        });

        // Update the JobRequest with the risk assessment reference
        await this.jobRequestModel.findByIdAndUpdate(jobRequestId, {
            riskAssessmentId: assessment._id,
            indemnificationVoided: false,
        });

        return assessment;
    }

    async skip(jobRequestId: string, tradePersonId: string): Promise<RiskAssessment> {
        // Check if already assessed
        const existing = await this.riskAssessmentRepository.findByTradePersonAndJob(
            tradePersonId,
            jobRequestId,
        );
        if (existing) {
            throw new BadRequestException('Risk assessment already exists for this job');
        }

        const assessment = await this.riskAssessmentRepository.create({
            jobRequest: new Types.ObjectId(jobRequestId),
            tradePerson: new Types.ObjectId(tradePersonId),
            status: RiskAssessmentStatus.SKIPPED,
            responses: [],
            overallRiskScore: 0,
            riskLevel: RiskLevel.LOW,
            skippedAt: new Date(),
        });

        // Mark indemnification as voided on the JobRequest
        await this.jobRequestModel.findByIdAndUpdate(jobRequestId, {
            riskAssessmentId: assessment._id,
            indemnificationVoided: true,
        });

        return assessment;
    }

    async getAssessment(jobRequestId: string, userId: string, userType: string): Promise<RiskAssessment> {
        const assessment = await this.riskAssessmentRepository.findByJobId(jobRequestId);
        if (!assessment) {
            throw new NotFoundException('No risk assessment found for this job');
        }
console.log('User Type:', userType, 'User ID:', userId, 'Assessment Trade Person ID:', assessment.tradePerson.toString());
        // Trade person can only view their own assessments
        if (userType === 'TRADESPERSON') {
            if (assessment.tradePerson._id.toString() !== userId) {
                throw new ForbiddenException('You can only view your own risk assessments');
            }
        }

        return assessment;
    }

    async getRiskSummary(jobRequestId: string): Promise<{
        assessed: boolean;
        riskLevel?: RiskLevel;
        indemnificationVoided: boolean;
        assessedAt?: Date;
    }> {
        const assessment = await this.riskAssessmentRepository.findByJobId(jobRequestId);

        if (!assessment) {
            return {
                assessed: false,
                indemnificationVoided: true,
            };
        }

        return {
            assessed: assessment.status === RiskAssessmentStatus.COMPLETED,
            riskLevel: assessment.status === RiskAssessmentStatus.COMPLETED ? assessment.riskLevel : undefined,
            indemnificationVoided: assessment.status !== RiskAssessmentStatus.COMPLETED,
            assessedAt: assessment.completedAt || undefined,
        };
    }

    async listMyAssessments(
        userId: string,
        userType: string,
        pageOptions: PageOptions,
    ): Promise<PaginatedResponse<RiskAssessment[]>> {
        if (userType === 'TRADES_PERSON' || userType === 'TRADESPERSON') {
            return this.riskAssessmentRepository.findByTradePerson(userId, pageOptions);
        }

        // For homeowners, find assessments by their job requests
        const userJobs = await this.jobRequestModel
            .find({ createdBy: new Types.ObjectId(userId) })
            .select('_id')
            .lean();
        const jobIds = userJobs.map((j) => j._id);

        const limit = pageOptions?.size || 10;
        const page = pageOptions?.page || 1;
        const skip = (page - 1) * limit;

        const query = { jobRequest: { $in: jobIds } };

        const items = await this.riskAssessmentModel
            .find(query)
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .populate('jobRequest')
            .populate('tradePerson')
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

    async findAllAssessments(page: number, size: number, status?: RiskAssessmentStatus) {
        return this.riskAssessmentRepository.findAll(
            { page, size },
            { status },
        );
    }

    async getAssessmentById(id: string): Promise<RiskAssessment> {
        const assessment = await this.riskAssessmentRepository.findByJobId(id);
        if (!assessment) {
            throw new NotFoundException('Risk assessment not found');
        }
        return assessment;
    }

    private computeRiskLevel(score: number): RiskLevel {
        if (score === 0) return RiskLevel.LOW;
        if (score <= 10) return RiskLevel.MODERATE;
        if (score <= 25) return RiskLevel.HIGH;
        return RiskLevel.CRITICAL;
    }
}
