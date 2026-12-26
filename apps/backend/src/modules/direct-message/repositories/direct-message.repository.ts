import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  ConversationPartner,
  ConversationSummary,
  DirectMessage,
  DirectMessageViolation,
} from '@/modules/direct-message/domain/direct-message';
import { MessageReaction } from '@/modules/direct-message/domain/message-reactions';
import { friendPairOf } from '@/modules/friendship/domain/friendship';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;

export type CreateDirectMessageResult =
  | {
      ok: true;
      message: DirectMessage;
      // Every message of the sender within the window, the new one included.
      sentAtInWindow: Date[];
    }
  // Another request of the sender got there first and the window is full now.
  | {
      ok: false;
      violation: Extract<DirectMessageViolation, 'MESSAGE_LIMIT_REACHED'>;
      sentAtInWindow: Date[];
    }
  | {
      ok: false;
      violation: Exclude<DirectMessageViolation, 'MESSAGE_LIMIT_REACHED'>;
    };

// The first key of the lock the messages of one sender take; the second is
// the sender. Any number no other lock of the app uses.
const DIRECT_MESSAGE_LOCK = 387_049;

const MESSAGE_SELECT = {
  id: true,
  body: true,
  createdAt: true,
  senderId: true,
  replyTo: { select: { id: true, senderId: true, body: true } },
  reactions: {
    select: { userId: true, reaction: true },
    orderBy: [{ createdAt: 'asc' }, { userId: 'asc' }],
  },
} satisfies Prisma.DirectMessageSelect;

type SummaryRow = {
  friendId: string;
  friendName: string;
  friendImage: string | null;
  body: string;
  createdAt: Date;
  senderId: string;
  unreadCount: number;
};

// The user's conversations (as `c`) with one of `friendIds`.
const isVisible = (
  userId: string,
  friendIds: readonly string[],
): Prisma.Sql => Prisma.sql`(
  (c."userAId" = ${userId} AND c."userBId" IN (${Prisma.join([...friendIds])}))
  OR (c."userBId" = ${userId} AND c."userAId" IN (${Prisma.join([...friendIds])})))`;

const friendColumn = (userId: string): Prisma.Sql =>
  Prisma.sql`CASE WHEN c."userAId" = ${userId} THEN c."userBId" ELSE c."userAId" END`;

const myLastReadAt = (userId: string): Prisma.Sql =>
  Prisma.sql`COALESCE(CASE WHEN c."userAId" = ${userId} THEN c."userALastReadAt" ELSE c."userBLastReadAt" END, '-infinity'::timestamp)`;

// ADR-0049: conversations and their messages. Who may see them the service
// decides and hands in as `friendIds`; this only reads and writes. The limit,
// which two requests at once could break, is checked again here under a lock
// of the sender.
@Injectable()
export class DirectMessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The public face of the person, for the head of a conversation. */
  findPartner(userId: string): Promise<ConversationPartner | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, image: true },
    });
  }

  /**
   * The user's conversations with `friendIds` that have a message, the
   * latest message first; `limit` of them from `offset`.
   */
  async listConversations(
    userId: string,
    friendIds: readonly string[],
    offset: number,
    limit: number,
  ): Promise<ConversationSummary[]> {
    if (friendIds.length === 0) return [];
    const rows = await this.prisma.$queryRaw<SummaryRow[]>`
      SELECT
        f."id" AS "friendId",
        f."name" AS "friendName",
        f."image" AS "friendImage",
        last."body",
        last."createdAt",
        last."senderId",
        (
          SELECT count(*)::int FROM "direct_message" u
          WHERE u."conversationId" = c."id"
            AND u."senderId" <> ${userId}
            AND u."createdAt" > ${myLastReadAt(userId)}
        ) AS "unreadCount"
      FROM "conversation" c
      JOIN "user" f ON f."id" = ${friendColumn(userId)}
      JOIN LATERAL (
        SELECT m."body", m."createdAt", m."senderId" FROM "direct_message" m
        WHERE m."conversationId" = c."id"
        ORDER BY m."createdAt" DESC, m."id" DESC
        LIMIT 1
      ) last ON true
      WHERE ${isVisible(userId, friendIds)}
      ORDER BY c."lastMessageAt" DESC, c."id" DESC
      OFFSET ${offset} LIMIT ${limit}`;
    return rows.map((row) => ({
      friend: {
        id: row.friendId,
        name: row.friendName,
        image: row.friendImage,
      },
      lastMessage: {
        body: row.body,
        createdAt: row.createdAt,
        isMine: row.senderId === userId,
      },
      unreadCount: row.unreadCount,
    }));
  }

  /** The friends' messages the user has not read, over all `friendIds`. */
  async countUnread(
    userId: string,
    friendIds: readonly string[],
  ): Promise<number> {
    if (friendIds.length === 0) return 0;
    const [row] = await this.prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS "count"
      FROM "direct_message" m
      JOIN (
        SELECT c."id", ${myLastReadAt(userId)} AS "readAt"
        FROM "conversation" c
        WHERE ${isVisible(userId, friendIds)}
      ) v ON v."id" = m."conversationId"
      WHERE m."senderId" <> ${userId} AND m."createdAt" > v."readAt"`;
    return row?.count ?? 0;
  }

  /**
   * `limit` messages of the two people's conversation, newest first, older
   * than the message `before` when given. None when there is no conversation
   * yet, or `before` is not one of its messages.
   */
  async findMessages(
    oneId: string,
    otherId: string,
    before: string | undefined,
    limit: number,
  ): Promise<DirectMessage[]> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { userAId_userBId: friendPairOf(oneId, otherId) },
      select: { id: true },
    });
    if (!conversation) return [];
    let olderThan: Prisma.DirectMessageWhereInput = {};
    if (before) {
      const cursor = await this.prisma.directMessage.findFirst({
        where: { id: before, conversationId: conversation.id },
        select: { id: true, createdAt: true },
      });
      if (!cursor) return [];
      olderThan = {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      };
    }
    return this.prisma.directMessage.findMany({
      where: { conversationId: conversation.id, ...olderThan },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: MESSAGE_SELECT,
    });
  }

  /** When the sender's messages since `since` went out, newest first. */
  findSentAtSince(
    senderId: string,
    since: Date,
    tx: Tx = this.prisma,
  ): Promise<Date[]> {
    return tx.directMessage
      .findMany({
        where: { senderId, createdAt: { gt: since } },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
      })
      .then((rows) => rows.map((row) => row.createdAt));
  }

  /**
   * Records the message, and the conversation with its first one, unless the
   * sender sent `limit` messages since `windowStart` already, or answers a
   * message that is not there or that they answered before: in one
   * transaction under a lock of the sender.
   */
  create(input: {
    senderId: string;
    recipientId: string;
    body: string;
    replyToId?: string;
    windowStart: Date;
    limit: number;
    now: Date;
  }): Promise<CreateDirectMessageResult> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DIRECT_MESSAGE_LOCK}::int, hashtext(${input.senderId}))`;
      const sentAtInWindow = await this.findSentAtSince(
        input.senderId,
        input.windowStart,
        tx,
      );
      if (sentAtInWindow.length >= input.limit) {
        return {
          ok: false,
          violation: 'MESSAGE_LIMIT_REACHED',
          sentAtInWindow,
        };
      }
      const pair = friendPairOf(input.senderId, input.recipientId);
      if (input.replyToId !== undefined) {
        const target = await tx.directMessage.findFirst({
          where: { id: input.replyToId, conversation: pair },
          select: {
            replies: { where: { senderId: input.senderId }, take: 1 },
          },
        });
        if (!target) return { ok: false, violation: 'REPLY_TARGET_NOT_FOUND' };
        if (target.replies.length > 0) {
          return { ok: false, violation: 'ALREADY_REPLIED' };
        }
      }
      const conversation = await tx.conversation.upsert({
        where: { userAId_userBId: pair },
        create: { ...pair, lastMessageAt: input.now },
        update: { lastMessageAt: input.now },
        select: { id: true },
      });
      const message = await tx.directMessage.create({
        data: {
          conversationId: conversation.id,
          senderId: input.senderId,
          body: input.body,
          replyToId: input.replyToId,
          createdAt: input.now,
        },
        select: MESSAGE_SELECT,
      });
      return {
        ok: true,
        message,
        sentAtInWindow: [message.createdAt, ...sentAtInWindow],
      };
    });
  }

  /**
   * Sets the user's one reaction to a message of the two people's
   * conversation, or takes it away (null). The message as it is now; null when
   * the conversation has no such message.
   */
  async setReaction(input: {
    userId: string;
    friendId: string;
    messageId: string;
    reaction: MessageReaction | null;
    now: Date;
  }): Promise<DirectMessage | null> {
    const { userId, messageId, reaction, now } = input;
    const where = {
      id: messageId,
      conversation: friendPairOf(userId, input.friendId),
    };
    const found = await this.prisma.directMessage.findFirst({
      where,
      select: { id: true },
    });
    if (!found) return null;
    if (reaction === null) {
      await this.prisma.directMessageReaction.deleteMany({
        where: { messageId, userId },
      });
    } else {
      await this.prisma.directMessageReaction.upsert({
        where: { messageId_userId: { messageId, userId } },
        create: { messageId, userId, reaction, createdAt: now },
        update: { reaction, createdAt: now },
      });
    }
    return this.prisma.directMessage.findFirst({
      where,
      select: MESSAGE_SELECT,
    });
  }

  /**
   * The reader has read the other's messages up to the newest one. Whether
   * anything changed: false without a conversation or an unread message.
   */
  async markRead(readerId: string, otherId: string): Promise<boolean> {
    const pair = friendPairOf(readerId, otherId);
    const column =
      pair.userAId === readerId
        ? Prisma.raw('"userALastReadAt"')
        : Prisma.raw('"userBLastReadAt"');
    const updated = await this.prisma.$executeRaw`
      UPDATE "conversation" c
      SET ${column} = newest."createdAt"
      FROM (
        SELECT m."conversationId", max(m."createdAt") AS "createdAt"
        FROM "direct_message" m
        JOIN "conversation" c2 ON c2."id" = m."conversationId"
        WHERE c2."userAId" = ${pair.userAId} AND c2."userBId" = ${pair.userBId}
          AND m."senderId" = ${otherId}
        GROUP BY m."conversationId"
      ) newest
      WHERE c."id" = newest."conversationId"
        AND (c.${column} IS NULL OR c.${column} < newest."createdAt")`;
    return updated > 0;
  }
}
