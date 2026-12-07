import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CloudinaryService } from '../Cloudinary.service';
import { CreateSignedUrlDto } from '../dtos/cloudinary.dto';
import { AuthGuard } from 'src/guards/auth.guard';
import { adaptResponse } from 'src/shared/adapters/response.adapter';

@ApiTags('Uploads')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('v1/uploads')
export class CloudinaryController {
  constructor(private readonly cloudinaryService: CloudinaryService) {}

  @Post('signed-url')
  @ApiOperation({ summary: 'Generate a signed URL for client-side upload to Cloudinary' })
  async generateSignedUrl(@Body() dto: CreateSignedUrlDto) {
    const result = await this.cloudinaryService.generateSignedUrl(dto);
    return adaptResponse(result, 'Signed URL generated successfully');
  }
}