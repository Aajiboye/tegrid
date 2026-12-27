import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Body,
    Param,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { user } from 'src/decorators/user.decorator';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { HazardService } from '../services/hazard.service';
import { CreateHazardDto } from '../dtos/create-hazard.dto';
import { UpdateHazardDto } from '../dtos/update-hazard.dto';

@ApiTags('Admin - Risk Assessment Hazards')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/risk-assessment/hazards')
export class AdminHazardController {
    constructor(private readonly hazardService: HazardService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new hazard/risk question' })
    async create(@Body() dto: CreateHazardDto, @user() user: any) {
        const result = await this.hazardService.create(dto, user._id);
        return adaptResponse(result, 'Hazard created successfully');
    }

    @Put(':id')
    @ApiOperation({ summary: 'Update a hazard/risk question' })
    async update(@Param('id') id: string, @Body() dto: UpdateHazardDto) {
        const result = await this.hazardService.update(id, dto);
        return adaptResponse(result, 'Hazard updated successfully');
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Soft delete a hazard/risk question' })
    async remove(@Param('id') id: string) {
        await this.hazardService.softDelete(id);
        return adaptResponse(null, 'Hazard deleted successfully');
    }

    @Get()
    @ApiOperation({ summary: 'List all hazards (with optional filters)' })
    @ApiQuery({ name: 'isActive', required: false, type: Boolean })
    @ApiQuery({ name: 'jobType', required: false, type: String })
    async findAll(
        @Query('isActive') isActive?: string,
        @Query('jobType') jobType?: string,
    ) {
        const filter: any = {};
        if (isActive !== undefined) filter.isActive = isActive === 'true';
        if (jobType) filter.jobType = jobType;
        const result = await this.hazardService.findAll(filter);
        return adaptResponse(result, 'Hazards fetched successfully');
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a single hazard by ID' })
    async findById(@Param('id') id: string) {
        const result = await this.hazardService.findById(id);
        return adaptResponse(result, 'Hazard fetched successfully');
    }

    @Post('seed')
    @ApiOperation({ summary: 'Seed default hazards for all job types' })
    async seed(@user() user: any) {
        const result = await this.hazardService.seedDefaultHazards(user._id);
        return adaptResponse(result, 'Default hazards seeded successfully');
    }

    @Post('assign-job-types')
    @ApiOperation({ summary: 'Assign existing global hazards to specific job types based on their hazard category' })
    async assignJobTypes() {
        const result = await this.hazardService.assignJobTypesToHazards();
        return adaptResponse(result, 'Job types assigned to hazards successfully');
    }
}
