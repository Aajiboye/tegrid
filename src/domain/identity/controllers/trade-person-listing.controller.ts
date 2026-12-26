import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { adaptResponse } from 'src/shared/adapters/response.adapter';
import { TradePersonListingItemDto } from '../dtos/TradePersonProfileDto';
import { TradePersonKycService } from '../services/trade-person-kyc.service';

@ApiTags('TradePerson Listing')
@Controller('v1/trade-persons')
export class TradePersonListingController {
  constructor(private readonly tradePersonKycService: TradePersonKycService) {}

  @Get()
  @ApiOperation({ summary: 'List approved tradespersons with complete KYC' })
  @ApiResponse({ description: 'List of approved tradespersons', type: [TradePersonListingItemDto] })
  @ApiQuery({ name: 'lat', required: false, type: Number, description: 'Latitude for geo-location filtering' })
  @ApiQuery({ name: 'lng', required: false, type: Number, description: 'Longitude for geo-location filtering' })
  @ApiQuery({ name: 'radiusKm', required: false, type: Number, description: 'Search radius in kilometers' })
  @ApiQuery({ name: 'categorySlug', required: false, type: String, description: 'Filter by trade category slug' })
  async listApprovedTradePersons(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('categorySlug') categorySlug?: string,
  ) {
    const params: any = {};
    if (lat != null) params.lat = parseFloat(lat);
    if (lng != null) params.lng = parseFloat(lng);
    if (radiusKm != null) params.radiusKm = parseFloat(radiusKm);
    if (categorySlug) params.categorySlug = categorySlug;

    const res = await this.tradePersonKycService.listApprovedTradePersons(params);
    return adaptResponse(res);
  }

  @Get(':tradePersonId/profile')
  @ApiOperation({ summary: 'Get public trade person profile by ID' })
  @ApiResponse({ description: 'Full public profile of the trade person' })
  async getTradePersonProfile(@Param('tradePersonId') tradePersonId: string) {
    const res = await this.tradePersonKycService.getTradePersonFullProfile(tradePersonId);
    return adaptResponse(res);
  }
}
