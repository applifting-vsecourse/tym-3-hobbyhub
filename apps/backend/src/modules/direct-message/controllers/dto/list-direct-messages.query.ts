import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// Older messages than the one named; the newest without it. The size is
// fixed (`DIRECT_MESSAGES_PAGE_SIZE`).
export class ListDirectMessagesQuery {
  @ApiPropertyOptional({
    description:
      'The id of the oldest message loaded so far (`nextBefore` of the previous page)',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  before?: string;
}
