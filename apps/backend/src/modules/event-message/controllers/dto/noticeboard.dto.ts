import { CharLength } from '@/core/validation/char-length.decorator';
import { EVENT_MESSAGE_MAX_LENGTH } from '@/modules/event-message/domain/event-message';
import {
  BOARD_PAGE_MAX_SIZE,
  BOARD_PAGE_SIZE,
  BOARD_REACTIONS,
  BoardReaction,
} from '@/modules/event-message/domain/noticeboard';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class ListBoardQuery {
  @ApiPropertyOptional({ default: BOARD_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(BOARD_PAGE_MAX_SIZE)
  limit: number = BOARD_PAGE_SIZE;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}

export class EditBoardMessageDto {
  @ApiProperty({ maxLength: EVENT_MESSAGE_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @CharLength(1, EVENT_MESSAGE_MAX_LENGTH)
  message!: string;
}

export class BoardReactionDto {
  @ApiProperty({ enum: BOARD_REACTIONS })
  @IsIn(BOARD_REACTIONS)
  emoji!: BoardReaction;

  @ApiProperty({ description: 'False takes the reaction back' })
  @IsBoolean()
  isOn!: boolean;
}

export class BoardVoteDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  optionId!: string;
}
