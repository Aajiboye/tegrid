import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class SkipRiskDto {
    @ApiPropertyOptional({ description: 'Reason for skipping the risk assessment' })
    @IsString()
    @IsOptional()
    reason?: string;
}
