import {
  ConversationPage,
  ConversationPartner,
  ConversationSummary,
  DirectMessage,
  DirectMessagePage,
} from '@/modules/direct-message/domain/direct-message';
import { ApiProperty } from '@nestjs/swagger';

// ADR-0049: only the two friends ever get these. When the other read a
// message is in no response (no read receipts).

export class ConversationPartnerDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: 'The nickname' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;

  static fromDomain(partner: ConversationPartner): ConversationPartnerDto {
    return { id: partner.id, name: partner.name, image: partner.image };
  }
}

export class RepliedMessageDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  senderId!: string;

  @ApiProperty({ description: 'Plain text, never markup' })
  body!: string;
}

export class MessageReactionDto {
  @ApiProperty({ description: 'Who reacted: the user or the friend' })
  userId!: string;

  @ApiProperty({
    description:
      'One of the reactions on offer, or an older one no longer offered',
    example: 'HEART',
  })
  reaction!: string;
}

export class DirectMessageResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: 'Plain text, never markup' })
  body!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ description: 'Who wrote it: the user or the friend' })
  senderId!: string;

  @ApiProperty({
    type: RepliedMessageDto,
    nullable: true,
    description: 'The message this one answers',
  })
  replyTo!: RepliedMessageDto | null;

  @ApiProperty({
    type: [MessageReactionDto],
    description: 'At most one of each side, the earliest first',
  })
  reactions!: MessageReactionDto[];

  static fromDomain(message: DirectMessage): DirectMessageResponseDto {
    return {
      id: message.id,
      body: message.body,
      createdAt: message.createdAt,
      senderId: message.senderId,
      replyTo: message.replyTo
        ? {
            id: message.replyTo.id,
            senderId: message.replyTo.senderId,
            body: message.replyTo.body,
          }
        : null,
      reactions: message.reactions.map(({ userId, reaction }) => ({
        userId,
        reaction,
      })),
    };
  }
}

export class LastDirectMessageDto {
  @ApiProperty()
  body!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ description: 'Whether the user wrote it' })
  isMine!: boolean;
}

export class ConversationSummaryDto {
  @ApiProperty({ type: ConversationPartnerDto })
  friend!: ConversationPartnerDto;

  @ApiProperty({ type: LastDirectMessageDto })
  lastMessage!: LastDirectMessageDto;

  @ApiProperty({ description: "The friend's messages the user has not read" })
  unreadCount!: number;

  static fromDomain(summary: ConversationSummary): ConversationSummaryDto {
    return {
      friend: ConversationPartnerDto.fromDomain(summary.friend),
      lastMessage: {
        body: summary.lastMessage.body,
        createdAt: summary.lastMessage.createdAt,
        isMine: summary.lastMessage.isMine,
      },
      unreadCount: summary.unreadCount,
    };
  }
}

export class ConversationPageResponseDto {
  @ApiProperty({
    type: [ConversationSummaryDto],
    description: 'Conversations with friends, the latest message first',
  })
  items!: ConversationSummaryDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The offset of the next page; null on the last one',
  })
  nextOffset!: number | null;

  static fromDomain(page: ConversationPage): ConversationPageResponseDto {
    return {
      items: page.items.map((item) => ConversationSummaryDto.fromDomain(item)),
      nextOffset: page.nextOffset,
    };
  }
}

export class DirectMessagePageResponseDto {
  @ApiProperty({ type: ConversationPartnerDto })
  friend!: ConversationPartnerDto;

  @ApiProperty({
    type: [DirectMessageResponseDto],
    description: 'Newest first',
  })
  items!: DirectMessageResponseDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: '`before` for the older messages; null when there are none',
  })
  nextBefore!: string | null;

  static fromDomain(page: DirectMessagePage): DirectMessagePageResponseDto {
    return {
      friend: ConversationPartnerDto.fromDomain(page.friend),
      items: page.items.map((item) =>
        DirectMessageResponseDto.fromDomain(item),
      ),
      nextBefore: page.nextBefore,
    };
  }
}

export class UnreadDirectMessagesResponseDto {
  @ApiProperty({
    description: "Friends' messages the user has not read, all conversations",
  })
  count!: number;
}
