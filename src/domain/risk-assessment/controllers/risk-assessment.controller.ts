import {
    Controller,
    Get,
    Post,
    Body,
    Param,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { UserTypeGuard } from 'src/guards/user-type.guard';
import { RequireUserType } from 'src/decorators/require-user-type.decorator';
import { UserType } from 'src/domain/identity/enums/user-types.enum';
import { user } from 'src/decorators/user.decorator';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { RiskAssessmentService } from '../services/risk-assessment.service';
import { EvaluateRiskDto } from '../dtos/evaluate-risk.dto';
import { SkipRiskDto } from '../dtos/skip-risk.dto';
import { PageOptions } from 'src/shared/dtos/pagination';

@ApiTags('Risk Assessment')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('v1/risk-assessment')
export class RiskAssessmentController {
    constructor(private readonly riskAssessmentService: RiskAssessmentService) {}

    @Get('my')
    @ApiOperation({ summary: 'List my risk assessments (for trade person or homeowner)' })
    @ApiQuery({ name: 'page', required: false, type: Number })
    @ApiQuery({ name: 'size', required: false, type: Number })
    async listMyAssessments(
        @user() user: any,
        @Query('page') page: number = 1,
        @Query('size') size: number = 10,
    ) {
        const pageOptions: PageOptions = { page, size };
        const result = await this.riskAssessmentService.listMyAssessments(
            user._id,
            user.userType,
            pageOptions,
        );
        return adaptResponse(result, 'Assessments fetched successfully');
    }

    @Get('hazards/by-job-type/:jobTypeId')
    @ApiOperation({ summary: 'Get applicable hazards/risk questions for a job type' })
    async getHazardsByJobType(@Param('jobTypeId') jobTypeId: string) {
        const result = await this.riskAssessmentService.getHazardsForJobType(jobTypeId);
        return adaptResponse(result, 'Hazards fetched successfully');
    }

    @Post('jobs/:jobId/evaluate')
    @UseGuards(UserTypeGuard)
    @RequireUserType([UserType.TRADESPERSON])
    @ApiOperation({ summary: 'Submit or re-evaluate risk assessment for a job' })
    async evaluate(
        @Param('jobId') jobId: string,
        @Body() dto: EvaluateRiskDto,
        @user() user: any,
    ) {
        const result = await this.riskAssessmentService.evaluate(jobId, user._id, dto);
        return adaptResponse(result, 'Risk assessment completed successfully');
    }

    @Post('jobs/:jobId/skip')
    @UseGuards(UserTypeGuard)
    @RequireUserType([UserType.TRADESPERSON, UserType.TRADESPERSON])
    @ApiOperation({ summary: 'Skip risk evaluation (indemnification will be voided)' })
    async skip(
        @Param('jobId') jobId: string,
        @Body() dto: SkipRiskDto,
        @user() user: any,
    ) {
        const result = await this.riskAssessmentService.skip(jobId, user._id, dto);
        return adaptResponse(result, 'Risk assessment skipped. Indemnification is voided for this job.');
    }

    @Get('jobs/:jobId/assessment')
    @ApiOperation({ summary: 'View risk assessment for a job' })
    async getAssessment(
        @Param('jobId') jobId: string,
        @user() user: any,
    ) {
        const result = await this.riskAssessmentService.getAssessment(
            jobId,
            user._id,
            user.userType,
        );
        return adaptResponse(result, 'Assessment fetched successfully');
    }
}
