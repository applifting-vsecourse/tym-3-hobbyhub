import { CharLength } from '@/core/validation/char-length.decorator';
import { EVENT_MESSAGE_MAX_LENGTH } from '@/modules/event-message/domain/event-message';
import {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_OPTION_MAX_LENGTH,
} from '@/modules/event-message/domain/noticeboard';
import { EVENT_PARTICIPANTS_LIMIT } from '@/modules/event/domain/event';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimEach = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value.map((item: unknown) => trim({ value: item }))
    : value;

// ADR-0040: the words and, optionally, whom of the approved participants
// they are for. Who writes is the session, never the body.
export class SendEventMessageDto {
  @ApiProperty({
    description:
      'The message to the participants, plain text. The whitespace at its edges does not count.',
    example: 'Vezměte si sálovky, sraz je u zadního vchodu.',
    minLength: 1,
    maxLength: EVENT_MESSAGE_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @CharLength(1, EVENT_MESSAGE_MAX_LENGTH)
  message!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Only these approved participants (user ids); every approved participant the sender may write to without it',
    minItems: 1,
    maxItems: EVENT_PARTICIPANTS_LIMIT,
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(EVENT_PARTICIPANTS_LIMIT)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  recipientIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Answers of a poll the message asks (ADR-0052); no poll without it',
    minItems: POLL_MIN_OPTIONS,
    maxItems: POLL_MAX_OPTIONS,
  })
  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(POLL_MIN_OPTIONS)
  @ArrayMaxSize(POLL_MAX_OPTIONS)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(POLL_OPTION_MAX_LENGTH, { each: true })
  pollOptions?: string[];
}
