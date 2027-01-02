import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma, RequestStatus } from '@/generated/prisma/client';
import {
  EventInterestPage,
  EventInterestRow,
} from '@/modules/event-interest/domain/event-interest';
import {
  WatchedEvent,
  watchLimitViolations,
} from '@/modules/event-interest/domain/watch-limit';
import { Page } from '@/modules/event/domain/event';
import {
  allOf,
  hasFreeSeat,
  headStartOfOthers,
  notOrganizedBy,
  ownRequest,
  signedUp,
  visibleTo,
} from '@/modules/event/repositories/event-list.sql';
import { Injectable } from '@nestjs/common';

// ADR-0030: the rows of the "Uložené" list. Validates nothing: the
// service has checked who saves what.
@Injectable()
export class EventInterestRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Idempotent: a second save, from a double tap or another window, is a
  // no-op on the unique pair, never a second row or an error.
  async save(userId: string, eventId: string): Promise<void> {
    await this.prisma.eventInterest.createMany({
      data: [{ userId, eventId }],
      skipDuplicates: true,
    });
  }

  // Idempotent as well: removing what is not there removes nothing. The
  // watching goes with the row.
  async remove(userId: string, eventId: string): Promise<void> {
    await this.prisma.eventInterest.deleteMany({ where: { userId, eventId } });
  }

  // Watching saves the event too; watching it again changes nothing (a double
  // tap, two windows). `insteadOf` stops being watched in the same step. When
  // the others the person watches already make up the `limit`, nothing changes
  // and they are returned, else null. A lock of the user keeps two watches
  // started at once from both slipping under the limit.
  async watch(
    userId: string,
    eventId: string,
    {
      limit,
      insteadOf,
      hiddenOrganizerIds,
      now,
    }: {
      limit: number | null;
      insteadOf?: string;
      hiddenOrganizerIds: string[];
      now: Date;
    },
  ): Promise<WatchedEvent[] | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      const key = { userId_eventId: { userId, eventId } };
      const row = await tx.eventInterest.findUnique({
        where: key,
        select: { watchesFreeSpot: true },
      });
      if (limit !== null && !row?.watchesFreeSpot) {
        const watched = await this.listWatched(tx, userId, {
          exceptIds: [eventId, ...(insteadOf ? [insteadOf] : [])],
          hiddenOrganizerIds,
          now,
        });
        if (watchLimitViolations(watched.length, limit).length > 0) {
          return this.listWatched(tx, userId, {
            exceptIds: [eventId],
            hiddenOrganizerIds,
            now,
          });
        }
      }
      if (insteadOf && insteadOf !== eventId) {
        await tx.eventInterest.updateMany({
          where: { userId, eventId: insteadOf, watchesFreeSpot: true },
          data: { watchesFreeSpot: false },
        });
      }
      await tx.eventInterest.upsert({
        where: key,
        create: { userId, eventId, watchesFreeSpot: true },
        update: { watchesFreeSpot: true },
      });
      return null;
    });
  }

  // The watched events that count to the limit, soonest first: ahead, and ones
  // the person may see. A watch left on an event that is over, was called off
  // or got out of their sight must not hold the place of a new one.
  private listWatched(
    tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
    userId: string,
    {
      exceptIds,
      hiddenOrganizerIds,
      now,
    }: { exceptIds: string[]; hiddenOrganizerIds: string[]; now: Date },
  ): Promise<WatchedEvent[]> {
    return tx.$queryRaw<WatchedEvent[]>`
      SELECT e."id", e."title", e."startAt" FROM "event" e
      JOIN "event_interest" i ON i."eventId" = e."id"
      WHERE ${allOf([
        Prisma.sql`i."userId" = ${userId} AND i."watchesFreeSpot"`,
        ...(exceptIds.length > 0
          ? [Prisma.sql`e."id" NOT IN (${Prisma.join(exceptIds)})`]
          : []),
        Prisma.sql`e."status" = 'PUBLISHED' AND e."startAt" > ${now}`,
        Prisma.sql`NOT e."isHidden"`,
        visibleTo(userId),
        ...(hiddenOrganizerIds.length > 0
          ? [notOrganizedBy(hiddenOrganizerIds)]
          : []),
      ])}
      ORDER BY e."startAt", e."id"`;
  }

  // How many of them there are.
  async countWatched(
    userId: string,
    options: { hiddenOrganizerIds: string[]; now: Date },
  ): Promise<number> {
    const watched = await this.listWatched(this.prisma, userId, {
      ...options,
      exceptIds: [],
    });
    return watched.length;
  }

  // The event stays on the list. Nothing to stop is no error.
  async unwatch(userId: string, eventId: string): Promise<void> {
    await this.prisma.eventInterest.updateMany({
      where: { userId, eventId, watchesFreeSpot: true },
      data: { watchesFreeSpot: false },
    });
  }

  async getRow(userId: string, eventId: string): Promise<EventInterestRow> {
    const row = await this.prisma.eventInterest.findUnique({
      where: { userId_eventId: { userId, eventId } },
      select: { watchesFreeSpot: true },
    });
    return { isSaved: row !== null, isWatching: row?.watchesFreeSpot ?? false };
  }

  // A page of the saved events the person still decides about: on, and one they
  // neither signed up for nor were turned down on. Signing off brings the event
  // back, for the row stays (ADR-0064). Watched ones come first, and before them
  // those with a free seat, which is not told, by the order either, while
  // others have a head start; then the soonest. An event the person may no longer
  // see (hidden by an administrator, a group they left, an organizer blocked
  // from them) is left out of the page and of the total alike, and comes back
  // once it is visible again.
  async getPage(
    userId: string,
    now: Date,
    { limit, offset }: Page,
    hiddenOrganizerIds: string[] = [],
  ): Promise<EventInterestPage> {
    const where = allOf([
      Prisma.sql`i."userId" = ${userId}`,
      Prisma.sql`e."status" = 'PUBLISHED' AND e."endAt" >= ${now}`,
      Prisma.sql`NOT e."isHidden"`,
      visibleTo(userId),
      Prisma.sql`NOT ${signedUp(userId)}`,
      Prisma.sql`NOT ${ownRequest(userId, RequestStatus.REJECTED)}`,
      ...(hiddenOrganizerIds.length > 0
        ? [notOrganizedBy(hiddenOrganizerIds)]
        : []),
    ]);
    const isWatched = Prisma.sql`(i."watchesFreeSpot" AND e."startAt" > ${now})`;
    const hasFreedSpot = Prisma.sql`(${isWatched} AND ${hasFreeSeat()}
      AND NOT ${headStartOfOthers(userId, now)})`;
    const [items, totalRows] = await Promise.all([
      this.prisma.$queryRaw<EventInterestPage['items']>`
        SELECT e."id" AS "eventId", i."watchesFreeSpot",
          ${hasFreedSpot} AS "hasFreedSpot"
        FROM "event" e
        JOIN "event_interest" i ON i."eventId" = e."id"
        WHERE ${where}
        ORDER BY "hasFreedSpot" DESC, ${isWatched} DESC, e."startAt" ASC, e."id" ASC
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS "total" FROM "event" e
        JOIN "event_interest" i ON i."eventId" = e."id"
        WHERE ${where}`,
    ]);
    return { items, total: Number(totalRows[0]?.total ?? 0) };
  }
}
