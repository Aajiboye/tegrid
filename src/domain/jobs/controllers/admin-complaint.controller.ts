import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { RoleGuard } from 'src/guards/role.guard';
import { user } from 'src/decorators/user.decorator';
import { ComplaintService } from '../services/complaint.service';
import { UpdateComplaintStatusDto, ComplaintQueryDto } from '../dtos/complaint.dto';
import { adaptResponse } from 'src/shared/adapters/response.adapter';

@ApiTags('Admin Complaints')
@ApiBearerAuth()
@UseGuards(AuthGuard, RoleGuard)
@Controller('v1/admin/complaints')
export class AdminComplaintController {
  constructor(private readonly complaintService: ComplaintService) {}

  @Get()
  @ApiOperation({ summary: 'List all complaints (paginated, Admin only)' })
  async list(@Query() query: ComplaintQueryDto) {
    const docs = await this.complaintService.adminList(query);
    return adaptResponse(docs, 'Complaints retrieved successfully');
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single complaint with full details (Admin only)' })
  @ApiParam({ name: 'id', description: 'Complaint ID' })
  async getOne(@Param('id') id: string) {
    const doc = await this.complaintService.adminGetOne(id);
    return adaptResponse(doc, 'Complaint retrieved successfully');
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update complaint status and add admin notes (Admin only)' })
  @ApiParam({ name: 'id', description: 'Complaint ID' })
  async updateStatus(
    @user() currentUser: any,
    @Param('id') id: string,
    @Body() dto: UpdateComplaintStatusDto,
  ) {
    const doc = await this.complaintService.adminUpdateStatus(currentUser._id, id, dto);
    return adaptResponse(doc, 'Complaint status updated successfully');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a complaint (Admin only)' })
  @ApiParam({ name: 'id', description: 'Complaint ID' })
  async delete(@user() currentUser: any, @Param('id') id: string) {
    const doc = await this.complaintService.adminSoftDelete(currentUser._id, id);
    return adaptResponse(doc, 'Complaint deleted successfully');
  }
}