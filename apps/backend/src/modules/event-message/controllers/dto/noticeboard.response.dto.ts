import {
  BOARD_REACTIONS,
  BoardMessage,
  BoardPage,
  BoardReaction,
} from '@/modules/event-message/domain/noticeboard';
import { ApiProperty } from '@nestjs/swagger';

export class BoardSenderDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;

  @ApiProperty()
  isMainOrganizer!: boolean;
}

export class BoardReactionCountDto {
  @ApiProperty({ enum: BOARD_REACTIONS })
  emoji!: BoardReaction;

  @ApiProperty()
  count!: number;

  @ApiProperty()
  isMine!: boolean;
}

export class BoardPollOptionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty()
  count!: number;
}

export class BoardPollDto {
  @ApiProperty({ type: [BoardPollOptionDto] })
  options!: BoardPollOptionDto[];

  @ApiProperty({ type: String, nullable: true })
  myOptionId!: string | null;
}

export class BoardMessageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: Date | null;

  @ApiProperty()
  body!: string;

  @ApiProperty({
    type: BoardSenderDto,
    nullable: true,
    description: 'Null once the organizer deleted their account',
  })
  sender!: BoardSenderDto | null;

  @ApiProperty({ description: 'Organizers only: it went to picked people' })
  isForPicked!: boolean;

  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty()
  canDelete!: boolean;

  @ApiProperty({ type: [BoardReactionCountDto] })
  reactions!: BoardReactionCountDto[];

  @ApiProperty({ type: BoardPollDto, nullable: true })
  poll!: BoardPollDto | null;
}

export class BoardPageResponseDto {
  @ApiProperty({ type: [BoardMessageDto], description: 'Newest first' })
  items!: BoardMessageDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  isOrganizer!: boolean;

  @ApiProperty({ description: 'Whether reactions and votes are taken now' })
  isOpen!: boolean;

  // The domain type holds no one else's id, only counts.
  static fromDomain(page: BoardPage): BoardPageResponseDto {
    return {
      items: page.items.map((item: BoardMessage): BoardMessageDto => item),
      total: page.total,
      isOrganizer: page.isOrganizer,
      isOpen: page.isOpen,
    };
  }
}
