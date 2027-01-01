import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  RequestStatus,
} from '@/generated/prisma/client';
import {
  EventListFilter,
  EventListItem,
  EventListPage,
  GroupEventListItem,
  GroupEventPage,
  GroupEventsPeriod,
  NO_EVENT_FILTER,
  OrganizedEventFilter,
  Page,
  SIMILAR_EVENTS_LIMIT,
  SIMILAR_EVENTS_WINDOW_DAYS,
  ViewerEventState,
} from '@/modules/event/domain/event';
import { Injectable } from '@nestjs/common';
import {
  aheadFirstOrder,
  allOf,
  distanceKmSql,
  eventFilterConditions,
  eventListRangeConditions,
  listCondition,
  notOrganizedBy,
  toppedFirstSql,
} from './event-list.sql';
import { listInclude, mapPrismaEventToListItem } from './event.mapper';

@Injectable()
export class EventListRepository {
  constructor(private readonly prisma: PrismaService) {}

  // The same set the map shows: public, published, not hidden by a moderator
  // and not over yet. Soonest first. Several activities match any of them.
  //
  // The text conditions need folding (event-list.sql.ts), which Prisma cannot
  // express, so the whole filter is one SQL condition: it picks the ids of the
  // page and counts the total, and Prisma only loads those few events with
  // their relations. The rule of what is public is written once, in
  // `listCondition`.
  async getUpcomingPublicEvents(
    now: Date,
    { limit, offset }: Page,
    filter: EventListFilter = { activityIds: [] },
  ): Promise<EventListPage> {
    const where = listCondition(now, filter);
    // Sorting by distance and the radius both measure from a point; the radius
    // wins when both are sent, so the list is nearest first around the place.
    const origin = filter.around ?? filter.near;
    const distance = origin ? distanceKmSql(origin) : Prisma.sql`NULL::float8`;
    // Topped events first, unless the visitor sorts by distance.
    const orderBy = origin
      ? Prisma.sql`"distanceKm" ASC NULLS LAST, e."startAt" ASC, e."id" ASC`
      : Prisma.sql`${toppedFirstSql(now)}, e."startAt" ASC, e."id" ASC`;
    // With a radius the total and the events it cannot place come from one
    // query over the filter without the radius.
    const { around } = filter;
    const [pageRows, totalRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; distanceKm: number | null }[]>`
        SELECT e."id", ${distance} AS "distanceKm" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
        ORDER BY ${orderBy}
        LIMIT ${limit} OFFSET ${offset}`,
      around
        ? this.prisma.$queryRaw<{ total: bigint; withoutLocation: bigint }[]>`
            SELECT
              count(*) FILTER (WHERE ${distanceKmSql(around)} <= ${around.radiusKm}) AS "total",
              count(*) FILTER (
                WHERE e."venueType" <> 'ONLINE' AND ${distanceKmSql(around)} IS NULL
              ) AS "withoutLocation"
            FROM "event" e
            JOIN "activity" a ON a."id" = e."activityId"
            WHERE ${listCondition(now, filter, false)}`
        : this.prisma.$queryRaw<{ total: bigint; withoutLocation?: bigint }[]>`
            SELECT count(*) AS "total" FROM "event" e
            JOIN "activity" a ON a."id" = e."activityId"
            WHERE ${where}`,
    ]);
    const distances = new Map(pageRows.map((row) => [row.id, row.distanceKm]));
    return {
      items: await this.listItemsInOrder(
        pageRows.map((row) => row.id),
        distances,
        now,
      ),
      total: Number(totalRows[0]?.total ?? 0),
      ...(around
        ? { withoutLocationCount: Number(totalRows[0]?.withoutLocation ?? 0) }
        : {}),
    };
  }

  // Events like the given one, for the detail page: upcoming, public, with a
  // free seat, never the event itself. Those with the same activity, in the
  // same city (any place for an online source) and starting within the window
  // come first, nearest in time first; the rest of the same activity fills up
  // to the limit, also nearest in time first.
  async getSimilarEvents(
    eventId: string,
    now: Date,
    hiddenOrganizerIds: string[] = [],
  ): Promise<EventListItem[]> {
    const where = allOf([
      Prisma.sql`e."id" <> s."id"`,
      Prisma.sql`e."activityId" = s."activityId"`,
      Prisma.sql`e."status" = 'PUBLISHED'`,
      Prisma.sql`e."visibility" = 'PUBLIC'`,
      Prisma.sql`NOT e."isHidden"`,
      Prisma.sql`e."endAt" > ${now}`,
      ...eventListRangeConditions({ onlyWithFreeSpots: true }),
      ...(hiddenOrganizerIds.length > 0
        ? [notOrganizedBy(hiddenOrganizerIds)]
        : []),
    ]);
    const sameCity = Prisma.sql`(s."venueType" = 'ONLINE' OR (
      s."locationCity" IS NOT NULL
      AND lower(e."locationCity") = lower(s."locationCity")))`;
    const closeInTime = Prisma.sql`abs(extract(epoch FROM (e."startAt" - s."startAt"))) <= ${SIMILAR_EVENTS_WINDOW_DAYS * 86400}`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT e."id" FROM "event" e
      JOIN "event" s ON s."id" = ${eventId}
      WHERE ${where}
      ORDER BY
        CASE WHEN ${sameCity} AND ${closeInTime} THEN 0 ELSE 1 END ASC,
        ${toppedFirstSql(now)},
        abs(extract(epoch FROM (e."startAt" - s."startAt"))) ASC,
        e."id" ASC
      LIMIT ${SIMILAR_EVENTS_LIMIT}`;
    return this.listItemsInOrder(
      rows.map((row) => row.id),
      new Map(),
      now,
    );
  }

  // The list cards of the ids in the order given; an id that is gone by now
  // (deleted between the two queries) is left out.
  // `now` is the one the query sorted by, so "topped" says what the order did.
  private async listItemsInOrder(
    ids: string[],
    distances: Map<string, number | null> = new Map(),
    now: Date = new Date(),
  ): Promise<EventListItem[]> {
    const events = await this.prisma.event.findMany({
      where: { id: { in: ids } },
      include: listInclude,
    });
    const byId = new Map(events.map((event) => [event.id, event]));
    return ids.flatMap((id) => {
      const event = byId.get(id);
      return event
        ? [mapPrismaEventToListItem(event, distances.get(id) ?? null, now)]
        : [];
    });
  }

  // The list cards of the given events, for a caller that already knows which
  // ones it wants. Visibility is the caller's business.
  async getListItemsByIds(ids: string[]): Promise<EventListItem[]> {
    const events = await this.prisma.event.findMany({
      where: { id: { in: ids } },
      include: listInclude,
    });
    return events.map((event) => mapPrismaEventToListItem(event));
  }

  // A page of the events a person organizes (or co-organizes),
  // whoever else may see them, narrowed by the filter. The ones still on come first,
  // soonest first; then the ones that are over, latest first. A draft and an
  // event that was called off are left out: the list has no word for them.
  async getOrganizedBy(
    userId: string,
    now: Date,
    { limit, offset }: Page,
    filter: OrganizedEventFilter = NO_EVENT_FILTER,
  ): Promise<EventListPage> {
    // A hidden event stays on the organizer's own list (ADR-0022).
    const where = allOf([
      Prisma.sql`e."status" IN ('PUBLISHED', 'FINISHED')`,
      Prisma.sql`(e."organizerId" = ${userId} OR EXISTS (
        SELECT 1 FROM "_EventCoOrganizers" c
        WHERE c."A" = e."id" AND c."B" = ${userId}))`,
      ...eventFilterConditions(filter),
      ...(filter.onlyPrivate ? [Prisma.sql`e."visibility" = 'PRIVATE'`] : []),
    ]);
    const isAhead = Prisma.sql`(e."status" = 'PUBLISHED' AND e."endAt" >= ${now})`;
    const [pageRows, totalRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT e."id" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
        ORDER BY ${aheadFirstOrder(isAhead)}
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS "total" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}`,
    ]);
    return {
      items: await this.listItemsInOrder(
        pageRows.map((row) => row.id),
        new Map(),
        now,
      ),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  // A page of a group's events. Upcoming: not over yet, soonest
  // first. Past: over, newest first. Cancelled ones stay, drafts, private and
  // hidden ones never show; which visibilities the viewer gets is the
  // service's to decide.
  async countGroupEvents(
    groupId: string,
    filter: {
      period: GroupEventsPeriod;
      visibilities: GroupEventListItem['visibility'][];
      now: Date;
      hiddenOrganizerIds?: string[];
    },
  ): Promise<number> {
    return this.prisma.event.count({
      where: groupEventsWhere(groupId, filter),
    });
  }

  async getGroupEvents(
    groupId: string,
    {
      period,
      visibilities,
      now,
      hiddenOrganizerIds = [],
    }: {
      period: GroupEventsPeriod;
      visibilities: GroupEventListItem['visibility'][];
      now: Date;
      // People whose events do not exist for the one asking.
      hiddenOrganizerIds?: string[];
    },
    { limit, offset }: Page,
  ): Promise<GroupEventPage> {
    const where = groupEventsWhere(groupId, {
      period,
      visibilities,
      now,
      hiddenOrganizerIds,
    });
    const direction = period === 'upcoming' ? 'asc' : 'desc';
    const [events, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: listInclude,
        orderBy: [{ startAt: direction }, { id: direction }],
        skip: offset,
        take: limit,
      }),
      this.prisma.event.count({ where }),
    ]);
    return {
      items: events.map((event) => ({
        ...mapPrismaEventToListItem(event),
        status: event.status as GroupEventListItem['status'],
        visibility: event.visibility as GroupEventListItem['visibility'],
      })),
      total,
    };
  }

  // What the person already is on these events: an approved seat, or a
  // request waiting for the organizer. The seat wins.
  async getViewerStates(
    eventIds: string[],
    userId: string,
  ): Promise<Map<string, ViewerEventState>> {
    if (eventIds.length === 0) return new Map();
    const [participations, requests] = await Promise.all([
      this.prisma.participation.findMany({
        where: {
          eventId: { in: eventIds },
          userId,
          status: ParticipationStatus.APPROVED,
        },
        select: { eventId: true },
      }),
      this.prisma.participationRequest.findMany({
        where: {
          eventId: { in: eventIds },
          userId,
          status: RequestStatus.PENDING,
        },
        select: { eventId: true },
      }),
    ]);
    return new Map<string, ViewerEventState>([
      ...requests.map(
        ({ eventId }) => [eventId, 'PENDING'] as [string, ViewerEventState],
      ),
      ...participations.map(
        ({ eventId }) => [eventId, 'JOINED'] as [string, ViewerEventState],
      ),
    ]);
  }
}

function groupEventsWhere(
  groupId: string,
  {
    period,
    visibilities,
    now,
    hiddenOrganizerIds = [],
  }: {
    period: GroupEventsPeriod;
    visibilities: GroupEventListItem['visibility'][];
    now: Date;
    hiddenOrganizerIds?: string[];
  },
): Prisma.EventWhereInput {
  return {
    groupId,
    status: { not: EventStatus.DRAFT },
    isHidden: false,
    visibility: { in: visibilities },
    endAt: period === 'upcoming' ? { gt: now } : { lte: now },
    ...(hiddenOrganizerIds.length > 0
      ? {
          organizerId: { notIn: hiddenOrganizerIds },
          coOrganizers: { none: { id: { in: hiddenOrganizerIds } } },
        }
      : {}),
  };
}
