import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const EVENT_ID_MAX_LENGTH = 50;

export class WatchEventQueryDto {
  @ApiPropertyOptional({
    maxLength: EVENT_ID_MAX_LENGTH,
    description:
      'An event the user watches and gives up for this one, in one step; ignored when they do not watch it',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(EVENT_ID_MAX_LENGTH)
  insteadOf?: string;
}
