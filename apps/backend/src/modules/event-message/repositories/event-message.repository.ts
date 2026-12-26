import { PrismaService } from '@/core/prisma/prisma.service';
import { ParticipationStatus, Prisma } from '@/generated/prisma/client';
import { MessageRecipient } from '@/modules/event-message/domain/event-message';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;

export type CreateMessageResult =
  | {
      ok: true;
      message: { id: string; createdAt: Date };
      // Every message of the window, the new one included.
      sentAtInWindow: Date[];
    }
  // Another message got there first and the window is full now.
  | { ok: false; sentAtInWindow: Date[] };

// The first key of the lock a message of one event takes; the second is the
// event. Any number no other lock of the app uses.
const EVENT_MESSAGE_LOCK = 329_040;

// ADR-0040: the messages of an event and whom they may reach. The rules
// come from the domain through the service; the limit, which two requests at
// once could break, is checked again here under a lock of the event.
@Injectable()
export class EventMessageRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The approved participants of the event without the excluded people. */
  async findApprovedParticipants(
    eventId: string,
    excludedUserIds: readonly string[],
  ): Promise<MessageRecipient[]> {
    const rows = await this.prisma.participation.findMany({
      where: {
        eventId,
        status: ParticipationStatus.APPROVED,
        ...(excludedUserIds.length > 0
          ? { userId: { notIn: [...excludedUserIds] } }
          : {}),
      },
      orderBy: [{ user: { name: 'asc' } }, { userId: 'asc' }],
      select: { user: { select: { id: true, name: true, image: true } } },
    });
    return rows.map(({ user }) => ({
      id: user.id,
      name: user.name,
      image: user.image,
    }));
  }

  /** When the messages of the event since `since` went out. */
  findSentAtSince(
    eventId: string,
    since: Date,
    tx: Tx = this.prisma,
  ): Promise<Date[]> {
    return tx.eventMessage
      .findMany({
        where: { eventId, createdAt: { gt: since } },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
      })
      .then((rows) => rows.map((row) => row.createdAt));
  }

  /**
   * Takes back a recorded message nobody got (its notifications failed), so it
   * does not count towards the limit.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.eventMessage.deleteMany({ where: { id } });
  }

  /**
   * Records the message unless the event sent `limit` of them since
   * `windowStart` already, in one transaction under a lock of the event.
   */
  create(input: {
    eventId: string;
    senderId: string;
    body: string;
    recipientCount: number;
    /** The people picked; null for a message to everyone. */
    pickedIds: readonly string[] | null;
    pollOptions: readonly string[];
    windowStart: Date;
    limit: number;
    now: Date;
  }): Promise<CreateMessageResult> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${EVENT_MESSAGE_LOCK}::int, hashtext(${input.eventId}))`;
      const sentAtInWindow = await this.findSentAtSince(
        input.eventId,
        input.windowStart,
        tx,
      );
      if (sentAtInWindow.length >= input.limit) {
        return { ok: false, sentAtInWindow };
      }
      const message = await tx.eventMessage.create({
        data: {
          eventId: input.eventId,
          senderId: input.senderId,
          body: input.body,
          recipientCount: input.recipientCount,
          createdAt: input.now,
          isForEveryone: input.pickedIds === null,
          recipients: {
            create: (input.pickedIds ?? []).map((userId) => ({ userId })),
          },
          pollOptions: {
            create: input.pollOptions.map((label, position) => ({
              label,
              position,
            })),
          },
        },
        select: { id: true, createdAt: true },
      });
      return {
        ok: true,
        message,
        sentAtInWindow: [message.createdAt, ...sentAtInWindow],
      };
    });
  }
}
