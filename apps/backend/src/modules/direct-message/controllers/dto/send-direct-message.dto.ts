import { CharLength } from '@/core/validation/char-length.decorator';
import { DIRECT_MESSAGE_MAX_LENGTH } from '@/modules/direct-message/domain/direct-message';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// ADR-0049: only the words, and which message they answer (ADR-0050). Who writes is the session, to whom the path.
export class SendDirectMessageDto {
  @ApiProperty({
    description:
      'The message, plain text. The whitespace at its edges does not count.',
    example: 'Jdeš ve čtvrtek na florbal?',
    minLength: 1,
    maxLength: DIRECT_MESSAGE_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @CharLength(1, DIRECT_MESSAGE_MAX_LENGTH)
  body!: string;

  @ApiPropertyOptional({
    description:
      'The id of the message this one answers, from the same conversation; one person answers one message once',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  replyToId?: string;
}
