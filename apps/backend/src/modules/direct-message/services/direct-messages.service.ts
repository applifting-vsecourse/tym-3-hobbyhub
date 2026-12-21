import {
  ConversationPage,
  CONVERSATIONS_PAGE_SIZE,
  DIRECT_MESSAGES_PAGE_SIZE,
  DIRECT_MESSAGES_PER_WINDOW,
  DirectMessage,
  DirectMessagePage,
  DirectMessageViolation,
  directMessageViolations,
  directMessageWindowStart,
  nextDirectMessageAllowedAt,
} from '@/modules/direct-message/domain/direct-message';
import { MessageReaction } from '@/modules/direct-message/domain/message-reactions';
import { DirectMessageRepository } from '@/modules/direct-message/repositories/direct-message.repository';
import { FriendshipService } from '@/modules/friendship/services/friendship.service';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DirectMessageEvents } from './direct-message-events';

const VIOLATION_MESSAGES: Record<DirectMessageViolation, string> = {
  MESSAGE_LIMIT_REACHED: `The sender sent ${DIRECT_MESSAGES_PER_WINDOW} messages in the last minute`,
  REPLY_TARGET_NOT_FOUND: 'The message to reply to is not in this conversation',
  ALREADY_REPLIED: 'The sender already replied to this message',
};

const REPLY_STATUS = {
  REPLY_TARGET_NOT_FOUND: HttpStatus.NOT_FOUND,
  ALREADY_REPLIED: HttpStatus.CONFLICT,
} as const;

const limitError = (sentAtInWindow: readonly Date[]): HttpException => {
  const nextAllowedAt = nextDirectMessageAllowedAt(sentAtInWindow);
  return apiError(HttpStatus.TOO_MANY_REQUESTS, ['MESSAGE_LIMIT_REACHED'], {
    messages: VIOLATION_MESSAGES,
    ...(nextAllowedAt
      ? { details: { nextAllowedAt: nextAllowedAt.toISOString() } }
      : {}),
  });
};

// ADR-0049: two friends write to each other. Who reads or writes is the
// session; whom they may write to is a friend now, asked of the friendship
// module on every read and every message. Anyone else's conversation does
// not exist (404), exactly as one that was never started with a stranger.
@Injectable()
export class DirectMessagesService {
  constructor(
    private readonly repository: DirectMessageRepository,
    private readonly friendships: FriendshipService,
    private readonly events: DirectMessageEvents,
  ) {}

  async listConversations(
    user: Identity,
    offset: number,
  ): Promise<ConversationPage> {
    const friendIds = await this.friendships.friendIdsOf(user.id);
    // One row more than the page tells whether another page follows.
    const rows = await this.repository.listConversations(
      user.id,
      friendIds,
      offset,
      CONVERSATIONS_PAGE_SIZE + 1,
    );
    const items = rows.slice(0, CONVERSATIONS_PAGE_SIZE);
    return {
      items,
      nextOffset:
        rows.length > CONVERSATIONS_PAGE_SIZE ? offset + items.length : null,
    };
  }

  async countUnread(user: Identity): Promise<number> {
    const friendIds = await this.friendships.friendIdsOf(user.id);
    return this.repository.countUnread(user.id, friendIds);
  }

  async listMessages(
    user: Identity,
    friendId: string,
    before: string | undefined,
  ): Promise<DirectMessagePage> {
    await this.assertFriend(user, friendId);
    const [friend, rows] = await Promise.all([
      this.repository.findPartner(friendId),
      this.repository.findMessages(
        user.id,
        friendId,
        before,
        DIRECT_MESSAGES_PAGE_SIZE + 1,
      ),
    ]);
    if (!friend) throw new NotFoundException();
    const items = rows.slice(0, DIRECT_MESSAGES_PAGE_SIZE);
    return {
      friend,
      items,
      nextBefore:
        rows.length > DIRECT_MESSAGES_PAGE_SIZE
          ? items[items.length - 1].id
          : null,
    };
  }

  async send(
    user: Identity,
    friendId: string,
    { body, replyToId }: { body: string; replyToId?: string },
    now: Date = new Date(),
  ): Promise<DirectMessage> {
    await this.assertFriend(user, friendId);
    const windowStart = directMessageWindowStart(now);
    const sentAtInWindow = await this.repository.findSentAtSince(
      user.id,
      windowStart,
    );
    if (directMessageViolations(sentAtInWindow.length).length > 0) {
      throw limitError(sentAtInWindow);
    }
    const result = await this.repository.create({
      senderId: user.id,
      recipientId: friendId,
      body,
      replyToId,
      windowStart,
      limit: DIRECT_MESSAGES_PER_WINDOW,
      now,
    });
    if (!result.ok) {
      // Another message of the sender, from another window, got there first.
      if (result.violation === 'MESSAGE_LIMIT_REACHED') {
        throw limitError(result.sentAtInWindow);
      }
      throw apiError(REPLY_STATUS[result.violation], [result.violation], {
        messages: VIOLATION_MESSAGES,
      });
    }
    this.publishToBoth('message', user, friendId, result.message);
    return result.message;
  }

  /** The user's one reaction to a message of either side; null takes it away. */
  async react(
    user: Identity,
    friendId: string,
    messageId: string,
    reaction: MessageReaction | null,
    now: Date = new Date(),
  ): Promise<DirectMessage> {
    await this.assertFriend(user, friendId);
    const message = await this.repository.setReaction({
      userId: user.id,
      friendId,
      messageId,
      reaction,
      now,
    });
    if (!message) throw new NotFoundException();
    this.publishToBoth('message-changed', user, friendId, message);
    return message;
  }

  /** The friend's messages are read; the reader's other windows are told. */
  async markRead(user: Identity, friendId: string): Promise<void> {
    await this.assertFriend(user, friendId);
    if (await this.repository.markRead(user.id, friendId)) {
      this.events.publish(user.id, { type: 'read', friendId });
    }
  }

  // The friend sees it at once; the user's other windows too.
  private publishToBoth(
    type: 'message' | 'message-changed',
    user: Identity,
    friendId: string,
    message: DirectMessage,
  ): void {
    this.events.publish(friendId, { type, friendId: user.id, message });
    this.events.publish(user.id, { type, friendId, message });
  }

  private async assertFriend(user: Identity, friendId: string): Promise<void> {
    if (!(await this.friendships.isFriend(user.id, friendId))) {
      throw new NotFoundException();
    }
  }
}
