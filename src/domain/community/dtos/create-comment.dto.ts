import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCommentDto {
  @ApiProperty({
    example: 'You should try using plumber tape on the threads before tightening.',
    description: 'Comment content',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(2000)
  content: string;
}