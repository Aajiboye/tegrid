import { IsArray, IsBoolean, IsMongoId, IsNotEmpty, IsNumber, IsString, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class HazardAnswerDto {
    @ApiProperty({ description: 'Hazard ID' })
    @IsMongoId()
    @IsNotEmpty()
    hazardId: string;

    @ApiProperty({ description: 'Whether the hazard is present at the site' })
    @IsBoolean()
    answer: boolean;
}

export class EvaluateRiskDto {
    @ApiProperty({ type: [HazardAnswerDto], description: 'Answers to the hazard questions' })
    @IsArray()
    @ValidateNested({ each: true })
    @ArrayMinSize(1)
    @Type(() => HazardAnswerDto)
    responses: HazardAnswerDto[];
}
