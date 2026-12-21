import {
  MESSAGE_REACTIONS,
  MessageReaction,
} from '@/modules/direct-message/domain/message-reactions';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

// ADR-0050: only the reaction. Who reacts is the session, to what the path.
export class ReactToMessageDto {
  @ApiProperty({ enum: MESSAGE_REACTIONS, example: 'HEART' })
  @IsIn(MESSAGE_REACTIONS)
  reaction!: MessageReaction;
}
