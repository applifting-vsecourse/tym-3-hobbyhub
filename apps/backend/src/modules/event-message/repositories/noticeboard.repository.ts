import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { BoardMessageRecord } from '@/modules/event-message/domain/noticeboard';
import { Injectable } from '@nestjs/common';

/** Whose eyes the board is read with. */
export type BoardReader = {
  userId: string;
  isOrganizer: boolean;
  // People whose messages do not exist for the reader.
  mutedIds: readonly string[];
};

const readableBy = (
  eventId: string,
  reader: BoardReader,
): Prisma.EventMessageWhereInput => ({
  eventId,
  deletedAt: null,
  // Null: sent before the noticeboard, whom it was for was never saved.
  isForEveryone: { not: null },
  // The words of a deleted account are not shown.
  senderId:
    reader.mutedIds.length > 0
      ? { not: null, notIn: [...reader.mutedIds] }
      : { not: null },
  AND: [
    ...(reader.isOrganizer
      ? []
      : [
          {
            OR: [
              { isForEveryone: true },
              { recipients: { some: { userId: reader.userId } } },
            ],
          },
        ]),
  ],
});

// The type is what `satisfies` infers: Prisma derives the row from it.
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const messageSelect = (eventId: string) =>
  ({
    id: true,
    createdAt: true,
    editedAt: true,
    body: true,
    isForEveryone: true,
    event: { select: { organizerId: true } },
    sender: { select: { id: true, name: true, image: true } },
    reactions: { select: { userId: true, emoji: true } },
    pollOptions: {
      select: { id: true, label: true },
      orderBy: { position: 'asc' },
    },
    // Only the votes of those still coming: the organizer plans by the answer,
    // so whoever gave the seat back no longer counts into it.
    pollVotes: {
      where: {
        user: {
          OR: [
            {
              participations: {
                some: { eventId, status: { in: ['APPROVED', 'ATTENDED'] } },
              },
            },
            { organizedEvents: { some: { id: eventId } } },
            { coOrganizedEvents: { some: { id: eventId } } },
          ],
        },
      },
      select: { userId: true, optionId: true },
    },
  }) satisfies Prisma.EventMessageSelect;

type Row = Prisma.EventMessageGetPayload<{
  select: ReturnType<typeof messageSelect>;
}>;

const toRecord = ({
  event,
  sender,
  isForEveryone,
  ...row
}: Row): BoardMessageRecord => ({
  ...row,
  isForEveryone: isForEveryone === true,
  // `readableBy` takes only messages that have one.
  sender: sender!,
  mainOrganizerId: event.organizerId,
});

@Injectable()
export class NoticeboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. */
  async findPage(
    eventId: string,
    reader: BoardReader,
    page: { offset: number; limit: number },
  ): Promise<{ items: BoardMessageRecord[]; total: number }> {
    const where = readableBy(eventId, reader);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.eventMessage.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        select: messageSelect(eventId),
      }),
      this.prisma.eventMessage.count({ where }),
    ]);
    return { items: rows.map(toRecord), total };
  }

  async findOne(
    eventId: string,
    messageId: string,
    reader: BoardReader,
  ): Promise<BoardMessageRecord | null> {
    const row = await this.prisma.eventMessage.findFirst({
      where: { ...readableBy(eventId, reader), id: messageId },
      select: messageSelect(eventId),
    });
    return row ? toRecord(row) : null;
  }

  async edit(messageId: string, body: string, at: Date): Promise<void> {
    await this.prisma.eventMessage.updateMany({
      where: { id: messageId, deletedAt: null },
      data: { body, editedAt: at },
    });
  }

  async softDelete(messageId: string, at: Date): Promise<void> {
    await this.prisma.eventMessage.updateMany({
      where: { id: messageId, deletedAt: null },
      data: { deletedAt: at },
    });
  }

  async setReaction(
    messageId: string,
    userId: string,
    emoji: string,
    isOn: boolean,
  ): Promise<void> {
    const reaction = { messageId, userId, emoji };
    if (isOn) {
      // Two taps at once leave one row.
      await this.prisma.eventMessageReaction.createMany({
        data: [reaction],
        skipDuplicates: true,
      });
    } else {
      await this.prisma.eventMessageReaction.deleteMany({ where: reaction });
    }
  }

  async vote(
    messageId: string,
    userId: string,
    optionId: string,
  ): Promise<void> {
    await this.prisma.eventPollVote.upsert({
      where: { messageId_userId: { messageId, userId } },
      create: { messageId, userId, optionId },
      update: { optionId },
    });
  }
}
