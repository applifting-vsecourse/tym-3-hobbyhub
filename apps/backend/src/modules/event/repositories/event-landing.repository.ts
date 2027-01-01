import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  EVENT_LIST_TIME_ZONE,
  EventListFilter,
  LandingCity,
  LandingDayEvents,
  LandingEventSelection,
} from '@/modules/event/domain/event';
import { Injectable } from '@nestjs/common';
import {
  allOf,
  distanceKmSql,
  LIST_TAKEN_STATUSES,
  listCondition,
  notOrganizedBy,
  toppedFirstSql,
} from './event-list.sql';

// What every landing row starts from: the public list, not started yet,
// a free seat left, and never what the viewer organizes.
const landingBaseCondition = (
  now: Date,
  filter: Pick<EventListFilter, 'around' | 'dateFrom' | 'dateTo'>,
  hiddenOrganizerIds: string[],
  viewerId: string | undefined,
): Prisma.Sql[] => [
  listCondition(now, {
    activityIds: [],
    hiddenOrganizerIds,
    onlyWithFreeSpots: true,
    ...filter,
  }),
  Prisma.sql`e."startAt" > ${now}`,
  ...(viewerId ? [notOrganizedBy([viewerId])] : []),
];

// "Top akce": how full the event is and how the organizer is rated, with
// the same weight. A rating counts from the public average only (three
// revealed ratings, ADR-0027); below that it adds nothing.
const topScoreSql = Prisma.sql`(
  (e."externalOccupiedSpots" + (
    SELECT count(*) FROM "participation" p
    WHERE p."eventId" = e."id" AND p."status" IN (${Prisma.join(LIST_TAKEN_STATUSES)})
  ))::float8 / greatest(e."maxParticipants", 1)
  + coalesce((
    SELECT s."publicAverage" FROM "user_rating_score" s
    WHERE s."userId" = e."organizerId" AND s."direction" = 'TO_ORGANIZER'
  ), 0) / 5
)`;

@Injectable()
export class EventLandingRepository {
  constructor(private readonly prisma: PrismaService) {}

  // The ids of one row of the landing page, in the row's order.
  async getLandingEventIds(
    now: Date,
    selection: LandingEventSelection,
    hiddenOrganizerIds: string[],
    viewerId?: string,
  ): Promise<string[]> {
    const where = allOf([
      ...landingBaseCondition(
        now,
        { around: selection.around },
        hiddenOrganizerIds,
        viewerId,
      ),
      ...(selection.city
        ? [
            Prisma.sql`lower(trim(e."locationCity")) = lower(trim(${selection.city}))`,
          ]
        : []),
    ]);
    // Topped events first, except in a row by distance.
    const orderBy =
      selection.order === 'top'
        ? Prisma.sql`${toppedFirstSql(now)}, ${topScoreSql} DESC, e."startAt" ASC, e."id" ASC`
        : selection.order === 'nearest' && selection.around
          ? Prisma.sql`${distanceKmSql(selection.around)} ASC NULLS LAST, e."startAt" ASC, e."id" ASC`
          : Prisma.sql`${toppedFirstSql(now)}, e."startAt" ASC, e."id" ASC`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT e."id" FROM "event" e
      JOIN "activity" a ON a."id" = e."activityId"
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ${selection.limit}`;
    return rows.map((row) => row.id);
  }

  // The given days (in order, YYYY-MM-DD) with how many events start on each
  // and the ids of the first `perDay`: topped first, then as they start. A day
  // without events stays, with zero.
  async getLandingDays(
    now: Date,
    days: string[],
    perDay: number,
    hiddenOrganizerIds: string[],
    viewerId?: string,
  ): Promise<LandingDayEvents[]> {
    const where = allOf(
      landingBaseCondition(
        now,
        { dateFrom: days[0], dateTo: days[days.length - 1] },
        hiddenOrganizerIds,
        viewerId,
      ),
    );
    const day = Prisma.sql`to_char(e."startAt" AT TIME ZONE 'UTC' AT TIME ZONE ${EVENT_LIST_TIME_ZONE}, 'YYYY-MM-DD')`;
    const rows = await this.prisma.$queryRaw<
      { id: string; day: string; eventCount: number }[]
    >`
      SELECT "id", "day", "eventCount" FROM (
        SELECT e."id",
          ${day} AS "day",
          count(*) OVER (PARTITION BY ${day})::int AS "eventCount",
          row_number() OVER (
            PARTITION BY ${day}
            ORDER BY ${toppedFirstSql(now)}, e."startAt" ASC, e."id" ASC
          ) AS "rank"
        FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
      ) ranked
      WHERE "rank" <= ${perDay}
      ORDER BY "day", "rank"`;
    return days.map((date) => {
      const ofDay = rows.filter((row) => row.day === date);
      return {
        date,
        eventCount: ofDay[0]?.eventCount ?? 0,
        eventIds: ofDay.map((row) => row.id),
      };
    });
  }

  // The cities with upcoming events a landing row could show, most
  // events first. Spelled as most of their events spell them.
  async getLandingCities(
    now: Date,
    hiddenOrganizerIds: string[],
    limit: number,
  ): Promise<LandingCity[]> {
    const where = allOf([
      ...landingBaseCondition(now, {}, hiddenOrganizerIds, undefined),
      Prisma.sql`trim(coalesce(e."locationCity", '')) <> ''`,
    ]);
    const rows = await this.prisma.$queryRaw<
      { city: string; eventCount: number }[]
    >`
      SELECT mode() WITHIN GROUP (ORDER BY trim(e."locationCity")) AS "city",
        count(*)::int AS "eventCount"
      FROM "event" e
      JOIN "activity" a ON a."id" = e."activityId"
      WHERE ${where}
      GROUP BY lower(trim(e."locationCity"))
      ORDER BY "eventCount" DESC, "city" ASC
      LIMIT ${limit}`;
    return rows;
  }
}
