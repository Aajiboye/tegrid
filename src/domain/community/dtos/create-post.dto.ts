import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional, IsArray, ArrayMinSize, MaxLength } from 'class-validator';

export class CreatePostDto {
  @ApiProperty({
    example: 'How do I fix a leaking pipe under my kitchen sink?',
    description: 'Question title for the post',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiProperty({
    example: 'I noticed water dripping from the pipe under my sink. I have tried tightening it but the leak persists. Any advice?',
    description: 'Detailed description of the question',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  description: string;

  @ApiPropertyOptional({
    example: ['https://res.cloudinary.com/example/image1.jpg'],
    description: 'Optional array of image URLs',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  images?: string[];
}