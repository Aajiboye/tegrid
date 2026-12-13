import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from 'src/guards/auth.guard';
import { UserTypeGuard } from 'src/guards/user-type.guard';
import { RequireUserType } from 'src/decorators/require-user-type.decorator';
import { user } from 'src/decorators/user.decorator';
import { Body } from '@nestjs/common';
import { ComplaintService } from '../services/complaint.service';
import { CreateComplaintDto, ComplaintQueryDto } from '../dtos/complaint.dto';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { UserType } from 'src/domain/identity/enums/user-types.enum';

@ApiTags('Complaints')
@Controller('v1')
@UseGuards(AuthGuard, UserTypeGuard)
@RequireUserType([UserType.HomeOwner, UserType.TRADESPERSON])
export class ComplaintController {
  constructor(private readonly complaintService: ComplaintService) {}

  @Post('jobs/:jobId/complaints')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'File a complaint about a job (Home Owners and Tradespeople)' })
  @ApiParam({ name: 'jobId', description: 'Job request ID' })
  async create(
    @user() currentUser: any,
    @Param('jobId') jobId: string,
    @Body() dto: CreateComplaintDto,
  ) {
    const doc = await this.complaintService.create(currentUser, jobId, dto);
    return adaptResponse(doc, 'Complaint filed successfully');
  }

  @Get('complaints')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List my complaints (paginated)' })
  async listMyComplaints(
    @user() currentUser: any,
    @Query() query: ComplaintQueryDto,
  ) {
    const docs = await this.complaintService.listMyComplaints(currentUser, query);
    return adaptResponse(docs, 'Complaints retrieved successfully');
  }

  @Get('complaints/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a single complaint details' })
  @ApiParam({ name: 'id', description: 'Complaint ID' })
  async getMyComplaint(
    @user() currentUser: any,
    @Param('id') id: string,
  ) {
    const doc = await this.complaintService.getMyComplaint(currentUser, id);
    return adaptResponse(doc, 'Complaint retrieved successfully');
  }
}