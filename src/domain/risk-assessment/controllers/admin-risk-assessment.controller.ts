import {
    Controller,
    Get,
    Param,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { RiskAssessmentService } from '../services/risk-assessment.service';
import { RiskAssessmentStatus } from '../enums/risk-assessment.enum';

@ApiTags('Admin - Risk Assessments')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/risk-assessment/assessments')
export class AdminRiskAssessmentController {
    constructor(private readonly riskAssessmentService: RiskAssessmentService) {}

    @Get()
    @ApiOperation({ summary: 'List all risk assessments (admin view)' })
    @ApiQuery({ name: 'page', required: false, type: Number })
    @ApiQuery({ name: 'limit', required: false, type: Number })
    @ApiQuery({ name: 'status', required: false, enum: RiskAssessmentStatus })
    async findAll(
        @Query('page') page: number = 1,
        @Query('limit') limit: number = 10,
        @Query('status') status?: RiskAssessmentStatus,
    ) {
        const result = await this.riskAssessmentService.findAllAssessments(
            page,
            limit,
            status,
        );
        return adaptResponse(result, 'Assessments fetched successfully');
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get full risk assessment detail by job ID' })
    async findById(@Param('id') id: string) {
        const result = await this.riskAssessmentService.getAssessmentById(id);
        return adaptResponse(result, 'Assessment fetched successfully');
    }
}
