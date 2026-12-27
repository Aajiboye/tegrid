import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Hazard, HazardSchema } from './models/hazard.model';
import { RiskAssessment, RiskAssessmentSchema } from './models/risk-assessment.model';
import { HazardRepository } from './repositories/hazard.repo';
import { RiskAssessmentRepository } from './repositories/risk-assessment.repo';
import { HazardService } from './services/hazard.service';
import { RiskAssessmentService } from './services/risk-assessment.service';
import { AdminHazardController } from './controllers/admin-hazard.controller';
import { RiskAssessmentController } from './controllers/risk-assessment.controller';
import { AdminRiskAssessmentController } from './controllers/admin-risk-assessment.controller';
import { JobRequest, JobRequestSchema } from '../jobs/models/job-request.model';
import { JobTypeRepository } from '../jobs/repositories/job-type.repo';
import { JobsModule } from '../jobs/jobs.module';
import { JobType, JobTypeSchema } from '../jobs/models/job-type.model';

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: Hazard.name, schema: HazardSchema },
            { name: RiskAssessment.name, schema: RiskAssessmentSchema },
            { name: JobRequest.name, schema: JobRequestSchema },
            {name: JobType.name, schema: JobTypeSchema}
        ]),
        forwardRef(() => JobsModule),
    ],
    providers: [
        HazardRepository,
        RiskAssessmentRepository,
        HazardService,
        RiskAssessmentService,
        JobTypeRepository,
    ],
    controllers: [
        AdminHazardController,
        RiskAssessmentController,
        AdminRiskAssessmentController,
    ],
    exports: [RiskAssessmentService, HazardService],
})
export class RiskAssessmentModule {}
