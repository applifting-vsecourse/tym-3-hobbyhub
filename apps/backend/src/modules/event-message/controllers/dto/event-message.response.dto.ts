import {
  EVENT_MESSAGE_VIOLATIONS,
  EventMessageViolation,
  EventMessagingState,
  MessageRecipient,
  SentEventMessage,
} from '@/modules/event-message/domain/event-message';
import { ApiProperty } from '@nestjs/swagger';

export class MessageRecipientDto {
  @ApiProperty({ description: 'The user id, for `recipientIds`' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;
}

// #329, ADR-0040: the organizers' own view. The names are the participants
// they already see on the participants page (visibility matrix).
export class EventMessagingStateResponseDto {
  @ApiProperty({
    type: [MessageRecipientDto],
    description:
      'The approved participants the user may write to, by name; never the user',
  })
  recipients!: MessageRecipientDto[];

  @ApiProperty({
    enum: EVENT_MESSAGE_VIOLATIONS,
    isArray: true,
    description: 'Why no message can go now; empty when one can',
  })
  violations!: EventMessageViolation[];

  @ApiProperty({ description: 'Messages per event in any 24 hours' })
  limit!: number;

  @ApiProperty({ description: 'Messages the event may still send now' })
  remaining!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the next message may go; null while one is left',
  })
  nextAllowedAt!: Date | null;

  static fromDomain(
    state: EventMessagingState,
  ): EventMessagingStateResponseDto {
    return {
      recipients: state.recipients.map(
        (recipient: MessageRecipient): MessageRecipientDto => ({
          id: recipient.id,
          name: recipient.name,
          image: recipient.image,
        }),
      ),
      violations: state.violations,
      limit: state.limit,
      remaining: state.remaining,
      nextAllowedAt: state.nextAllowedAt,
    };
  }
}

export class SentEventMessageResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ description: 'How many people got it' })
  recipientCount!: number;

  @ApiProperty({ description: 'Messages the event may still send now' })
  remaining!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the next message may go; null while one is left',
  })
  nextAllowedAt!: Date | null;

  static fromDomain(sent: SentEventMessage): SentEventMessageResponseDto {
    return {
      id: sent.id,
      createdAt: sent.createdAt,
      recipientCount: sent.recipientCount,
      remaining: sent.remaining,
      nextAllowedAt: sent.nextAllowedAt,
    };
  }
}
