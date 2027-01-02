import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { NO_EVENT_FILTER, Page } from '@/modules/event/domain/event';
import {
  allOf,
  eventFilterConditions,
  notOrganizedBy,
  organizedBy,
  ownRequest,
  ownSeat,
  signedUp,
  STORY_SEATS,
  visibleTo,
} from '@/modules/event/repositories/event-list.sql';
import {
  MyEventRow,
  MyEventRowPage,
  MyEventsPeriod,
  MyHistoryFilter,
} from '@/modules/my-events/domain/my-events';
import { RATEABLE_SEAT_STATUSES } from '@/modules/rating/domain/rating';
import { Injectable } from '@nestjs/common';

// Which events "Moje akce" lists, in one query over what the person organizes
// and what they signed up for, so the two page and count as one list. Only ids:
// the cards, the statuses and the rules belong to the other modules' services.
@Injectable()
export class MyEventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Ahead comes soonest first, past latest first. An event the person organizes
  // stays whoever hid it (ADR-0022); one they signed up for only while they may
  // see it and its organizer is not blocked from them. Drafts are on no list.
  async getPage(
    userId: string,
    period: MyEventsPeriod,
    now: Date,
    { limit, offset }: Page,
    {
      filter = NO_EVENT_FILTER,
      hiddenOrganizerIds = [],
    }: { filter?: MyHistoryFilter; hiddenOrganizerIds?: string[] } = {},
  ): Promise<MyEventRowPage> {
    const isHost = organizedBy(userId);
    const isGuest = allOf([
      Prisma.sql`NOT e."isHidden"`,
      visibleTo(userId),
      Prisma.sql`(${ownRequest(userId)} OR ${ownSeat(userId, STORY_SEATS)})`,
      ...(hiddenOrganizerIds.length > 0
        ? [notOrganizedBy(hiddenOrganizerIds)]
        : []),
    ]);
    const isOn = Prisma.sql`(e."status" = 'PUBLISHED' AND e."endAt" >= ${now})`;
    const isAhead = Prisma.sql`(${isOn} AND (${isHost} OR ${signedUp(userId)}))`;
    const where = allOf([
      Prisma.sql`e."status" IN ('PUBLISHED', 'CANCELLED', 'FINISHED')`,
      Prisma.sql`(${isHost} OR (${isGuest}))`,
      period === 'ahead' ? isAhead : Prisma.sql`NOT ${isAhead}`,
      ...eventFilterConditions(filter),
      ...(filter.role === 'HOST' ? [isHost] : []),
      ...(filter.role === 'GUEST' ? [Prisma.sql`NOT ${isHost}`] : []),
      ...(filter.onlyPrivate
        ? [isHost, Prisma.sql`e."visibility" = 'PRIVATE'`]
        : []),
    ]);
    const direction = period === 'ahead' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const [items, totalRows] = await Promise.all([
      this.prisma.$queryRaw<MyEventRow[]>`
        SELECT e."id" AS "eventId", ${isHost} AS "isHost",
          e."status" = 'CANCELLED' AS "isCancelled"
        FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
        ORDER BY e."startAt" ${direction}, e."id" ASC
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS "total" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}`,
    ]);
    return { items, total: Number(totalRows[0]?.total ?? 0) };
  }

  // The events the person organizes that have not started, soonest first.
  async getHostedNotStarted(userId: string, now: Date): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT e."id" FROM "event" e
      WHERE e."status" = 'PUBLISHED' AND e."startAt" > ${now}
        AND NOT e."isHidden" AND ${organizedBy(userId)}
      ORDER BY e."startAt", e."id"`;
    return rows.map(({ id }) => id);
  }

  // The events that ended since then and that the person organized or held a
  // seat on, the latest first. Whom they may rate there is the rating's to say.
  async getEndedSince(
    userId: string,
    since: Date,
    now: Date,
  ): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT e."id" FROM "event" e
      WHERE e."status" IN ('PUBLISHED', 'FINISHED')
        AND e."endAt" >= ${since} AND e."endAt" < ${now}
        AND (${organizedBy(userId)} OR ${ownSeat(userId, RATEABLE_SEAT_STATUSES)})
      ORDER BY e."startAt" DESC, e."id"`;
    return rows.map(({ id }) => id);
  }
}
