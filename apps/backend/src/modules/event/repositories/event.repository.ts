import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  Activity as PrismaActivity,
  Event as PrismaEvent,
  Group as PrismaGroup,
  Level as PrismaLevel,
  RequestStatus,
} from '@/generated/prisma/client';
import {
  APPROXIMATE_LAT_CELLS_PER_DEGREE,
  APPROXIMATE_LNG_CELLS_PER_DEGREE,
  approximatePosition,
} from '@/modules/event/domain/approximate-position';
import {
  ADMIN_USER_EVENTS_LIMIT,
  AdminEventDetail,
  AdminEventListItem,
  AdminUserEvents,
  CancelEventData,
  CreateEventData,
  Event,
  EVENT_LIST_TIME_ZONE,
  EventAudience,
  EventChangeResult,
  EventDetail,
  EventFacts,
  EventFriend,
  EventListFilter,
  EventListItem,
  EventListPage,
  EventLocation,
  EventPeriod,
  EventSeatFacts,
  EventSeatsChangeResult,
  EventViewerScope,
  ExternalGroup,
  externalGroupsViolations,
  ExternalSpotsChange,
  FRIEND_SEAT_STATUSES,
  GeoPoint,
  GroupEventListItem,
  GroupEventPage,
  GroupEventsPeriod,
  HiddenEventAudience,
  INVOLVED_PARTICIPATION_STATUSES,
  LandingCity,
  LandingDayEvents,
  LandingEventSelection,
  MIN_STATS_PARTICIPANTS,
  NO_EVENT_FILTER,
  occupancyOf,
  OrganizedEventFilter,
  Page,
  ParticipantEventInfo,
  promotesSubstitutes,
  SIMILAR_EVENTS_LIMIT,
  SIMILAR_EVENTS_WINDOW_DAYS,
  SubstitutePromotion,
  UpdateEventData,
  ViewerEventState,
} from '@/modules/event/domain/event';
import {
  eventLimitViolations,
  EventOn,
} from '@/modules/event/domain/event-limit';
import {
  isPaidToppingApplicable,
  isToppedAt,
  ToppedEvent,
  toppingAllowanceOf,
  ToppingPayment,
  ToppingPaymentDecision,
  ToppingPaymentStatus,
  ToppingViolation,
  toppingViolations,
} from '@/modules/event/domain/event-topping';
import { computeParticipantStats } from '@/modules/event/domain/participant-stats';
import { isPubliclyVisible } from '@/modules/group/domain/group';
import {
  hasPremiumAt,
  isAccountClosed,
} from '@/modules/subscription/domain/subscription';
import {
  ADMIN_PAGE_SIZE,
  AdminListQuery,
  AdminPage,
} from '@/shared/admin-auth/domain/administration';
import { recordAuditLogEntry } from '@/shared/audit-log/audit-log';
import { Injectable } from '@nestjs/common';
import {
  aheadFirstOrder,
  allOf,
  eventFilterConditions,
  eventListRangeConditions,
  LIST_TAKEN_STATUSES,
  notOrganizedBy,
} from './event-list.sql';

// Approved participations are the only ones that take a seat (ADR-0009).
// The composition outside the app, in a fixed order (men first, then by
// age), so the organizer's form shows it the same way every time.
const externalGroupsSelect = {
  select: { gender: true, age: true, count: true },
  orderBy: [{ gender: 'asc' }, { age: 'asc' }, { count: 'desc' }],
} as const satisfies Prisma.Event$externalGroupsArgs;

const include = {
  activity: true,
  cancellationReason: true,
  externalGroups: externalGroupsSelect,
  _count: {
    select: {
      participations: { where: { status: ParticipationStatus.APPROVED } },
    },
  },
} as const;

/**
 * What deciding a payment for topping did: TOPPED, REFUND_DUE (paid but
 * no longer applicable; the caller refunds it), NOT_PAID (refused or
 * cancelled at the gateway), ALREADY_DECIDED by someone before.
 */
export type ToppingPaymentResult =
  'TOPPED' | 'REFUND_DUE' | 'NOT_PAID' | 'ALREADY_DECIDED';

type PrismaEventWithRelations = PrismaEvent & {
  activity: PrismaActivity;
  cancellationReason: { name: string } | null;
  externalGroups: ExternalGroup[];
  _count: { participations: number };
};

// An event row as the administration lists it.
const adminListSelect = {
  id: true,
  title: true,
  status: true,
  visibility: true,
  isHidden: true,
  startAt: true,
  createdAt: true,
  activity: { select: { name: true } },
  organizer: { select: { id: true, name: true } },
  group: { select: { id: true, name: true } },
} as const satisfies Prisma.EventSelect;

const mapAdminListItem = (
  row: Prisma.EventGetPayload<{ select: typeof adminListSelect }>,
): AdminEventListItem => ({
  id: row.id,
  title: row.title,
  status: row.status,
  visibility: row.visibility,
  isHidden: row.isHidden,
  startAt: row.startAt,
  createdAt: row.createdAt,
  activityName: row.activity.name,
  organizer: row.organizer,
  group: row.group,
});

// The position of the event as `mapPosition` gives it, in SQL with the alias
// `e`: exact for a public address, the middle of the grid cell for a hidden one
// (ADR-0033), so a distance never says more than the map does.
const positionSql = (
  column: '"locationLatitude"' | '"locationLongitude"',
  cellsPerDegree: number,
): Prisma.Sql => {
  const exact = Prisma.sql`e.${Prisma.raw(column)}::float8`;
  return Prisma.sql`(CASE WHEN e."isAddressPublic" THEN ${exact}
    ELSE (floor(${exact} * ${cellsPerDegree}::float8) + 0.5) / ${cellsPerDegree}::float8 END)`;
};
const LATITUDE_SQL = positionSql(
  '"locationLatitude"',
  APPROXIMATE_LAT_CELLS_PER_DEGREE,
);
const LONGITUDE_SQL = positionSql(
  '"locationLongitude"',
  APPROXIMATE_LNG_CELLS_PER_DEGREE,
);

// Great-circle distance in km (haversine) from `near` to the event's position
// above, with the alias `e`. Null for an event without coordinates; those sort
// last.
const distanceKmSql = ({ latitude, longitude }: GeoPoint): Prisma.Sql =>
  Prisma.sql`CASE WHEN e."locationLatitude" IS NOT NULL AND e."locationLongitude" IS NOT NULL
    THEN 2 * 6371 * asin(sqrt(least(1,
      power(sin(radians(${LATITUDE_SQL} - ${latitude}::float8) / 2), 2)
      + cos(radians(${latitude}::float8)) * cos(radians(${LATITUDE_SQL}))
        * power(sin(radians(${LONGITUDE_SQL} - ${longitude}::float8) / 2), 2))))
    END`;

// ADR-0037: the topped events of a list first, while they are published
// and have not started (`isToppedAt`); the list's own order goes on inside both
// parts.
const toppedFirstSql = (now: Date): Prisma.Sql =>
  Prisma.sql`(EXISTS (SELECT 1 FROM "event_topping" et WHERE et."eventId" = e."id")
    AND e."status" = 'PUBLISHED' AND e."startAt" > ${now}) DESC`;

// The condition of the public event list, with the alias `e` for the event and
// `a` for its activity: what is public and not over, narrowed by the filter.
const listCondition = (
  now: Date,
  filter: EventListFilter,
  withRadius = true,
): Prisma.Sql =>
  allOf([
    Prisma.sql`e."status" = 'PUBLISHED'`,
    Prisma.sql`e."visibility" = 'PUBLIC'`,
    Prisma.sql`NOT e."isHidden"`,
    Prisma.sql`e."endAt" > ${now}`,
    ...eventFilterConditions(filter),
    ...eventListRangeConditions(filter),
    // "Last minute": not started yet, and starting soon.
    ...(filter.startsWithinHours !== undefined
      ? [
          Prisma.sql`e."startAt" > ${now}`,
          Prisma.sql`e."startAt" <= ${new Date(now.getTime() + filter.startsWithinHours * 3600 * 1000)}`,
        ]
      : []),
    // No position gives a NULL distance, which is never within a radius.
    ...(withRadius && filter.around
      ? [
          Prisma.sql`${distanceKmSql(filter.around)} <= ${filter.around.radiusKm}`,
        ]
      : []),
  ]);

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

// What may be shown to someone, depending on who they are: never a
// draft or an event hidden by a moderator. Whether this person may see a
// group-only or a private one is the service's to decide (`canSeeEvent`).
const SHOWABLE_EVENT = {
  status: { not: 'DRAFT' },
  isHidden: false,
} as const satisfies Prisma.EventWhereInput;

// ADR-0026: an event the viewer may see through a friend, the same as
// `canSeeEvent` decides for its detail: public, or group-only for the group's
// members and those involved. Never a draft, a private event, one hidden by a
// moderator or one organized by someone whose events do not exist for the
// viewer. A cancelled event and one that did not take place are not
// where anyone goes, so they never count either.
const visibleThroughFriend = (
  viewer: EventViewerScope,
  period: EventPeriod,
  now: Date,
): Prisma.EventWhereInput => ({
  status:
    period === 'upcoming' ? 'PUBLISHED' : { in: ['PUBLISHED', 'FINISHED'] },
  isHidden: false,
  endAt: period === 'upcoming' ? { gt: now } : { lte: now },
  OR: [
    { visibility: 'PUBLIC' },
    {
      visibility: 'GROUP_ONLY',
      OR: [
        ...(viewer.groupIds.length > 0
          ? [{ groupId: { in: viewer.groupIds } }]
          : []),
        { organizerId: viewer.userId },
        { coOrganizers: { some: { id: viewer.userId } } },
        {
          participations: {
            some: {
              userId: viewer.userId,
              status: { in: [...INVOLVED_PARTICIPATION_STATUSES] },
            },
          },
        },
        {
          participationRequests: {
            some: { userId: viewer.userId, status: RequestStatus.PENDING },
          },
        },
      ],
    },
  ],
  ...(viewer.hiddenOrganizerIds.length > 0
    ? {
        organizerId: { notIn: viewer.hiddenOrganizerIds },
        coOrganizers: { none: { id: { in: viewer.hiddenOrganizerIds } } },
      }
    : {}),
});

// A seat friends may hear of. ADR-0056: marked as not having come counts as
// a no-show, which friends are never told. Unmarked (null) stays.
const friendSeat = {
  status: { in: [...FRIEND_SEAT_STATUSES] },
  OR: [{ attended: null }, { attended: true }],
} satisfies Prisma.ParticipationWhereInput;

// An event one of these people organizes, co-organizes or holds a seat on.
const withAnyOf = (peopleIds: string[]): Prisma.EventWhereInput => ({
  OR: [
    { organizerId: { in: peopleIds } },
    { coOrganizers: { some: { id: { in: peopleIds } } } },
    {
      participations: {
        some: { userId: { in: peopleIds }, ...friendSeat },
      },
    },
  ],
});

const friendSelect = { id: true, name: true, image: true } as const;

// What the rules about seats read of an event (`EventFacts`). The approved
// people come along, so a caller can find one of them without a second query.
const eventFactsSelect = {
  id: true,
  status: true,
  visibility: true,
  groupId: true,
  inviteToken: true,
  startAt: true,
  endAt: true,
  approvalMode: true,
  minParticipants: true,
  maxParticipants: true,
  externalOccupiedSpots: true,
  organizerId: true,
  isHidden: true,
  allowsSubstitutes: true,
  maxSubstitutes: true,
  coOrganizers: { select: { id: true } },
  participations: {
    where: {
      status: {
        in: [ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED],
      },
    },
    select: { userId: true, status: true },
  },
} as const satisfies Prisma.EventSelect;

type EventFactsRow = Prisma.EventGetPayload<{
  select: typeof eventFactsSelect;
}>;

const holdersOf = (
  event: EventFactsRow,
  status: ParticipationStatus,
): string[] =>
  event.participations
    .filter((participation) => participation.status === status)
    .map((participation) => participation.userId);

const mapEventFacts = (event: EventFactsRow): EventFacts => {
  const { freeSpots } = occupancyOf({
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: holdersOf(event, ParticipationStatus.APPROVED).length,
  });
  return {
    id: event.id,
    status: event.status,
    visibility: event.visibility,
    groupId: event.groupId,
    inviteToken: event.inviteToken,
    startAt: event.startAt,
    endAt: event.endAt,
    approvalMode: event.approvalMode,
    organizerIds: [
      event.organizerId,
      ...event.coOrganizers.map((coOrganizer) => coOrganizer.id),
    ],
    freeSpots,
    isHidden: event.isHidden,
    allowsSubstitutes: event.allowsSubstitutes,
    maxSubstitutes: event.maxSubstitutes,
    substituteCount: holdersOf(event, ParticipationStatus.WAITLISTED).length,
  };
};

const listInclude = {
  activity: true,
  level: true,
  organizer: { select: { name: true } },
  // Whether it is promoted; nothing else of the promotion.
  promotion: { select: { id: true } },
  group: { select: { id: true, name: true, visibility: true, status: true } },
  // Since when it is topped, to know whether it still is.
  topping: { select: { createdAt: true } },
  _count: {
    select: {
      participations: { where: { status: { in: LIST_TAKEN_STATUSES } } },
    },
  },
};

// Where the event goes on a map (ADR-0033): a public address where it is, a
// hidden one only in the middle of its grid cell.
const mapPosition = (
  event: Pick<
    PrismaEvent,
    'isAddressPublic' | 'locationLatitude' | 'locationLongitude'
  >,
): Pick<EventListItem, 'latitude' | 'longitude' | 'approximateRadiusM'> => {
  if (event.locationLatitude == null || event.locationLongitude == null) {
    return { latitude: null, longitude: null, approximateRadiusM: null };
  }
  const latitude = event.locationLatitude.toNumber();
  const longitude = event.locationLongitude.toNumber();
  if (event.isAddressPublic) {
    return { latitude, longitude, approximateRadiusM: null };
  }
  const area = approximatePosition(latitude, longitude);
  return {
    latitude: area.latitude,
    longitude: area.longitude,
    approximateRadiusM: area.radiusM,
  };
};

export const mapPrismaEventToListItem = (
  event: PrismaEvent & {
    activity: PrismaActivity;
    level: PrismaLevel | null;
    organizer: { name: string };
    group: Pick<PrismaGroup, 'id' | 'name' | 'visibility' | 'status'> | null;
    promotion: { id: string } | null;
    topping: { createdAt: Date } | null;
    _count: { participations: number };
  },
  distanceKm: number | null = null,
  now: Date = new Date(),
): EventListItem => ({
  id: event.id,
  title: event.title,
  imageUrl: event.imageUrl,
  startAt: event.startAt,
  endAt: event.endAt,
  venueType: event.venueType,
  isAddressPublic: event.isAddressPublic,
  // A hidden address may be someone's home: neither the name of the
  // place nor its exact position leaves the server.
  placeName: event.isAddressPublic ? event.locationPlaceName : null,
  district: event.locationDistrict,
  city: event.locationCity,
  level: event.level?.name ?? null,
  ...mapPosition(event),
  distanceKm,
  activity: {
    id: event.activity.id,
    name: event.activity.name,
    icon: event.activity.icon,
    defaultMinParticipants: event.activity.defaultMinParticipants,
    defaultMaxParticipants: event.activity.defaultMaxParticipants,
  },
  minParticipants: event.minParticipants,
  maxParticipants: event.maxParticipants,
  takenCount: event._count.participations + event.externalOccupiedSpots,
  organizerId: event.organizerId,
  organizerName: event.organizer.name,
  // A private or cancelled group has no public page to link to.
  group:
    event.group && isPubliclyVisible(event.group)
      ? { id: event.group.id, name: event.group.name }
      : null,
  contributionAmount:
    event.contributionAmount === null ? null : Number(event.contributionAmount),
  isHidden: event.isHidden,
  // ADR-0034: paid promotion is labelled for everyone who sees it.
  isPromoted: event.promotion !== null,
  // ADR-0037: topped, while published and until the event starts.
  isTopped: isToppedAt(
    {
      status: event.status,
      startAt: event.startAt,
      toppedAt: event.topping?.createdAt ?? null,
    },
    now,
  ),
  visibility: event.visibility,
});

// The address is all-or-nothing (CHECK in the migration), so one column
// decides whether there is one.
const mapLocation = (event: PrismaEvent): EventLocation | null =>
  event.locationStreet !== null &&
  event.locationCity !== null &&
  event.locationPostalCode !== null &&
  event.locationCountry !== null
    ? {
        street: event.locationStreet,
        city: event.locationCity,
        postalCode: event.locationPostalCode,
        country: event.locationCountry,
        placeName: event.locationPlaceName,
        latitude: event.locationLatitude?.toNumber() ?? null,
        longitude: event.locationLongitude?.toNumber() ?? null,
      }
    : null;

const mapPrismaEventToDomain = (event: PrismaEventWithRelations): Event => ({
  id: event.id,
  title: event.title,
  description: event.description,
  equipment: event.equipment,
  imageUrl: event.imageUrl,
  status: event.status,
  visibility: event.visibility,
  venueType: event.venueType,
  isAddressPublic: event.isAddressPublic,
  startAt: event.startAt,
  endAt: event.endAt,
  publishedAt: event.publishedAt,
  createdAt: event.createdAt,
  minParticipants: event.minParticipants,
  maxParticipants: event.maxParticipants,
  contributionAmount: event.contributionAmount?.toNumber() ?? null,
  contributionNote: event.contributionNote,
  contact: event.contact,
  externalChatUrl: event.externalChatUrl,
  accessNote: event.accessNote,
  location: mapLocation(event),
  activity: {
    id: event.activity.id,
    name: event.activity.name,
    icon: event.activity.icon,
    defaultMinParticipants: event.activity.defaultMinParticipants,
    defaultMaxParticipants: event.activity.defaultMaxParticipants,
  },
  approvalMode: event.approvalMode,
  allowsSubstitutes: event.allowsSubstitutes,
  maxSubstitutes: event.maxSubstitutes,
  organizerId: event.organizerId,
  cancellationReason: event.cancellationReason?.name ?? null,
  cancellationNote: event.cancellationNote,
  isHidden: event.isHidden,
  hiddenReason: event.hiddenReason,
  externalGroups: event.externalGroups.map(({ gender, age, count }) => ({
    gender,
    age,
    count,
  })),
  ...occupancyOf({
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: event._count.participations,
  }),
});

// The free seats of the event locked by the caller, before it writes.
const freeSpotsOfLocked = async (
  tx: Prisma.TransactionClient,
  id: string,
  approvedCount: number,
): Promise<number> => {
  const event = await tx.event.findUniqueOrThrow({
    where: { id },
    select: {
      minParticipants: true,
      maxParticipants: true,
      externalOccupiedSpots: true,
    },
  });
  return occupancyOf({ ...event, approvedCount }).freeSpots;
};

// ADR-0039: whether the groups fit into the seats outside the app the
// event will have, checked under the caller's lock of the event. Groups that
// come with the change are the ones to check; without them, the event's own,
// which another organizer may have changed since the service read them.
const externalGroupsFit = async (
  tx: Prisma.TransactionClient,
  id: string,
  seats: number,
  groups: ExternalGroup[] | undefined,
): Promise<boolean> => {
  const checked =
    groups ??
    (await tx.eventExternalGroup.findMany({
      where: { eventId: id },
      select: { gender: true, age: true, count: true },
    }));
  return externalGroupsViolations(seats, checked).length === 0;
};

// Groups that come with a change replace the event's whole composition;
// none sent leaves it as it is.
const replaceExternalGroups = async (
  tx: Prisma.TransactionClient,
  id: string,
  groups: ExternalGroup[] | undefined,
): Promise<void> => {
  if (groups === undefined) return;
  await tx.eventExternalGroup.deleteMany({ where: { eventId: id } });
  if (groups.length === 0) return;
  await tx.eventExternalGroup.createMany({
    data: groups.map(({ gender, age, count }) => ({
      eventId: id,
      gender,
      age,
      count,
    })),
  });
};

type NewEventData = CreateEventData & {
  organizerId: string;
  publishedAt: Date;
  // The invite link of a private event; null for a public one.
  inviteToken: string | null;
};

const createEventRow = async (
  db: Pick<Prisma.TransactionClient, 'event'>,
  data: NewEventData,
): Promise<Event> => {
  const event = await db.event.create({
    data: {
      title: data.title,
      description: data.description,
      equipment: data.equipment ?? null,
      status: EventStatus.PUBLISHED,
      visibility: data.visibility,
      inviteToken: data.inviteToken,
      publishedAt: data.publishedAt,
      venueType: 'PLACE',
      isAddressPublic: data.isAddressPublic,
      approvalMode: data.approvalMode,
      allowsSubstitutes: data.allowsSubstitutes,
      maxSubstitutes: data.maxSubstitutes,
      startAt: data.startAt,
      endAt: data.endAt,
      minParticipants: data.minParticipants,
      maxParticipants: data.maxParticipants,
      externalOccupiedSpots: data.externalOccupiedSpots,
      externalGroups: {
        create: (data.externalGroups ?? []).map(({ gender, age, count }) => ({
          gender,
          age,
          count,
        })),
      },
      contributionAmount: data.contributionAmount ?? null,
      contributionNote: data.contributionNote ?? null,
      contact: data.contact ?? null,
      externalChatUrl: data.externalChatUrl ?? null,
      imageUrl: data.imageUrl ?? null,
      accessNote: data.accessNote ?? null,
      locationStreet: data.location.street,
      locationCity: data.location.city,
      locationPostalCode: data.location.postalCode,
      locationCountry: data.location.country,
      locationPlaceName: data.location.placeName ?? null,
      locationLatitude: data.location.latitude ?? null,
      locationLongitude: data.location.longitude ?? null,
      activity: { connect: { id: data.activityId } },
      organizer: { connect: { id: data.organizerId } },
    },
    include,
  });
  return mapPrismaEventToDomain(event);
};

// ADR-0055: what counts to the limit of events without premium.
const eventsOnOf = (
  organizerId: string,
  now: Date,
): Prisma.EventWhereInput => ({
  organizerId,
  status: EventStatus.PUBLISHED,
  endAt: { gt: now },
});

@Injectable()
export class EventRepository {
  constructor(private readonly prisma: PrismaService) {}

  // There are no drafts: an event is created published, in one write. With a
  // `limit`, null when the organizer already has that many events on. They are
  // counted under a lock of the user, so two events published at once cannot
  // both slip under it.
  async createPublishedEvent(
    data: NewEventData,
    limit: number | null,
  ): Promise<Event | null> {
    if (limit === null) return createEventRow(this.prisma, data);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${data.organizerId} FOR UPDATE`;
      const count = await tx.event.count({
        where: eventsOnOf(data.organizerId, data.publishedAt),
      });
      return eventLimitViolations(count, limit).length > 0
        ? null
        : createEventRow(tx, data);
    });
  }

  // The events that make up the limit of `createPublishedEvent`, soonest first.
  async listEventsOn(organizerId: string, now: Date): Promise<EventOn[]> {
    return this.prisma.event.findMany({
      where: eventsOnOf(organizerId, now),
      select: { id: true, title: true, startAt: true },
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });
  }

  // How many there are of them.
  async countEventsOn(organizerId: string, now: Date): Promise<number> {
    return this.prisma.event.count({ where: eventsOnOf(organizerId, now) });
  }

  // The service checked the rules on a copy it read earlier, so the write
  // repeats them: it only matches an event that is still editable, and the
  // seats taken are counted in the same transaction. The location is
  // all-or-nothing and is sent whole (none for an online event); optional
  // texts the client left out are cleared.
  async updateEvent(
    id: string,
    data: UpdateEventData,
    now: Date,
  ): Promise<EventSeatsChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      // Lock first, as createApproved does, so a request cannot be approved
      // between counting the seats and writing the new maximum.
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const approved = await tx.participation.count({
        where: { eventId: id, status: ParticipationStatus.APPROVED },
      });
      const freeSpotsBefore = await freeSpotsOfLocked(tx, id, approved);
      if (data.maxParticipants < data.externalOccupiedSpots + approved) {
        return { ok: false, violation: 'MAX_BELOW_OCCUPIED' } as const;
      }
      if (
        !(await externalGroupsFit(
          tx,
          id,
          data.externalOccupiedSpots,
          data.externalGroups,
        ))
      ) {
        return {
          ok: false,
          violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        } as const;
      }
      const { count } = await tx.event.updateMany({
        where: {
          id,
          status: { in: [EventStatus.DRAFT, EventStatus.PUBLISHED] },
          startAt: { gt: now },
        },
        data: {
          title: data.title,
          description: data.description,
          equipment: data.equipment ?? null,
          venueType: data.venueType,
          isAddressPublic: data.isAddressPublic,
          approvalMode: data.approvalMode,
          allowsSubstitutes: data.allowsSubstitutes,
          maxSubstitutes: data.maxSubstitutes,
          startAt: data.startAt,
          endAt: data.endAt,
          minParticipants: data.minParticipants,
          maxParticipants: data.maxParticipants,
          externalOccupiedSpots: data.externalOccupiedSpots,
          contributionAmount: data.contributionAmount ?? null,
          contributionNote: data.contributionNote ?? null,
          contact: data.contact ?? null,
          externalChatUrl: data.externalChatUrl ?? null,
          // Left out: the event keeps its photo; null takes it away.
          imageUrl: data.imageUrl,
          accessNote: data.accessNote ?? null,
          locationStreet: data.location?.street ?? null,
          locationCity: data.location?.city ?? null,
          locationPostalCode: data.location?.postalCode ?? null,
          locationCountry: data.location?.country ?? null,
          locationPlaceName: data.location?.placeName ?? null,
          locationLatitude: data.location?.latitude ?? null,
          locationLongitude: data.location?.longitude ?? null,
          activityId: data.activityId,
        },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CHANGEABLE' } as const;
      }
      await replaceExternalGroups(tx, id, data.externalGroups);
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return {
        ok: true,
        event: mapPrismaEventToDomain(event),
        freeSpotsBefore,
      } as const;
    });
  }

  // The seats taken outside the app, under the same lock as an edit
  // and an approval, so the seats are counted and written in one go,
  // with the groups, when they come along. Groups sent without a number are
  // checked against the seats the event has now, under the lock, and the
  // seats stay as they are: a number changed meanwhile is never undone.
  async updateExternalOccupiedSpots(
    id: string,
    change: ExternalSpotsChange,
    now: Date,
  ): Promise<EventSeatsChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const approved = await tx.participation.count({
        where: { eventId: id, status: ParticipationStatus.APPROVED },
      });
      const freeSpotsBefore = await freeSpotsOfLocked(tx, id, approved);
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        select: { maxParticipants: true, externalOccupiedSpots: true },
      });
      const externalOccupiedSpots =
        change.externalOccupiedSpots ?? event.externalOccupiedSpots;
      if (
        change.externalOccupiedSpots !== undefined &&
        event.maxParticipants < externalOccupiedSpots + approved
      ) {
        return { ok: false, violation: 'MAX_BELOW_OCCUPIED' } as const;
      }
      if (
        !(await externalGroupsFit(
          tx,
          id,
          externalOccupiedSpots,
          change.externalGroups,
        ))
      ) {
        return {
          ok: false,
          violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        } as const;
      }
      const { count } = await tx.event.updateMany({
        where: {
          id,
          status: { in: [EventStatus.DRAFT, EventStatus.PUBLISHED] },
          startAt: { gt: now },
        },
        data: { externalOccupiedSpots },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CHANGEABLE' } as const;
      }
      await replaceExternalGroups(tx, id, change.externalGroups);
      const updated = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return {
        ok: true,
        event: mapPrismaEventToDomain(updated),
        freeSpotsBefore,
      } as const;
    });
  }

  // Matches only a published event that has not started, so two cancels in a
  // row cannot overwrite the first reason.
  async cancelEvent(
    id: string,
    data: CancelEventData,
    now: Date,
  ): Promise<EventChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      // Same lock as createApproved and updateEvent: a seat is approved
      // either before the cancellation or after it, never in between.
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const { count } = await tx.event.updateMany({
        where: { id, status: EventStatus.PUBLISHED, startAt: { gt: now } },
        data: {
          status: EventStatus.CANCELLED,
          cancelledAt: now,
          cancellationNote: data.cancellationNote ?? null,
          cancellationReasonId: data.cancellationReasonId,
        },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CANCELLABLE' } as const;
      }
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return { ok: true, event: mapPrismaEventToDomain(event) } as const;
    });
  }

  // ADR-0037: how many toppings the person spent in the month. Those
  // paid for one by one are no part of the month's.
  countToppings(
    userId: string,
    month: { start: Date; end: Date },
  ): Promise<number> {
    return this.prisma.eventTopping.count({
      where: {
        userId,
        paymentId: null,
        createdAt: { gte: month.start, lt: month.end },
      },
    });
  }

  // Whether the event was ever topped.
  async isTopped(eventId: string): Promise<boolean> {
    return (await this.prisma.eventTopping.count({ where: { eventId } })) > 0;
  }

  // ADR-0037: tops the event, repeating the checks under the locks of
  // the person (two events topped at once could spend more than the month
  // gives) and of the event (a cancellation in between).
  async topEvent(
    eventId: string,
    userId: string,
    month: { start: Date; end: Date },
    now: Date,
  ): Promise<{ ok: true } | { ok: false; violation: ToppingViolation }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      await tx.$queryRaw`SELECT 1 FROM "event" WHERE "id" = ${eventId} FOR UPDATE`;
      const [event, used] = await Promise.all([
        tx.event.findUniqueOrThrow({
          where: { id: eventId },
          select: {
            status: true,
            visibility: true,
            isHidden: true,
            startAt: true,
            topping: { select: { id: true } },
          },
        }),
        tx.eventTopping.count({
          where: {
            userId,
            paymentId: null,
            createdAt: { gte: month.start, lt: month.end },
          },
        }),
      ]);
      const [violation] = toppingViolations(
        { ...event, isTopped: event.topping !== null },
        toppingAllowanceOf(month, used),
        now,
      );
      if (violation) return { ok: false, violation } as const;
      await tx.eventTopping.create({
        data: { eventId, userId, createdAt: now },
      });
      return { ok: true } as const;
    });
  }

  // The events the person tops now, soonest first, for /premium,
  // with whether the topping was paid for. Not a cancelled one: its topping is
  // spent, but it is no longer topped.
  async getToppedEvents(userId: string, now: Date): Promise<ToppedEvent[]> {
    const events = await this.prisma.event.findMany({
      where: {
        topping: { userId },
        status: EventStatus.PUBLISHED,
        startAt: { gt: now },
      },
      include: {
        ...listInclude,
        topping: { select: { createdAt: true, paymentId: true } },
      },
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });
    return events.map((event) => ({
      ...mapPrismaEventToListItem(event, null, now),
      isPaidTopping: event.topping?.paymentId != null,
    }));
  }

  // ADR-0038: a payment for topping the event, waiting for the gateway.
  async createToppingPayment(data: {
    userId: string;
    eventId: string;
    amount: number;
    currency: string;
  }): Promise<{ id: string }> {
    return this.prisma.payment.create({
      data: { ...data, type: 'EVENT_TOPPING', status: 'PENDING' },
      select: { id: true },
    });
  }

  async setToppingCheckoutId(
    paymentId: string,
    checkoutId: string,
  ): Promise<void> {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: { gatewayCheckoutId: checkoutId },
    });
  }

  // A payment for topping, and nothing else, by our id.
  findToppingPayment(id: string): Promise<ToppingPayment | null> {
    return this.prisma.payment.findFirst({
      where: { id, type: 'EVENT_TOPPING' },
      select: {
        id: true,
        userId: true,
        eventId: true,
        status: true,
        amount: true,
        currency: true,
      },
    });
  }

  /**
   * ADR-0038: decides a payment for topping, once, together with the
   * topping, under the locks of the person and of the event. Paid and still
   * applicable, the event is topped; paid but no longer applicable (started,
   * cancelled, hidden, topped meanwhile, premium over, account blocked), the
   * payment waits for
   * its refund; refused or cancelled at the gateway, it is only recorded.
   */
  decideToppingPayment(data: {
    paymentId: string;
    userId: string;
    decision: ToppingPaymentDecision;
    now: Date;
  }): Promise<ToppingPaymentResult> {
    const { paymentId, userId, decision, now } = data;
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      const payment = await tx.payment.findFirst({
        where: {
          id: paymentId,
          userId,
          type: 'EVENT_TOPPING',
          status: 'PENDING',
        },
        select: { eventId: true },
      });
      if (!payment) return 'ALREADY_DECIDED';
      const decide = (status: ToppingPaymentStatus): Promise<unknown> =>
        tx.payment.update({
          where: { id: paymentId },
          data: {
            status,
            gatewayPaymentId: decision.gatewayPaymentId,
            cardLast4: decision.cardLast4,
            decidedAt: now,
          },
        });
      if (decision.outcome !== 'SUCCEEDED') {
        await decide(decision.outcome);
        return 'NOT_PAID';
      }

      const { eventId } = payment;
      if (eventId) {
        await tx.$queryRaw`SELECT 1 FROM "event" WHERE "id" = ${eventId} FOR UPDATE`;
      }
      const event =
        eventId === null
          ? null
          : await tx.event.findUnique({
              where: { id: eventId },
              select: {
                status: true,
                visibility: true,
                isHidden: true,
                startAt: true,
                topping: { select: { id: true } },
              },
            });
      // Read under the lock of the person, so premium ending or the account
      // being closed meanwhile is seen.
      const payer = await tx.user.findUnique({
        where: { id: userId },
        select: {
          status: true,
          subscription: { select: { currentPeriodEnd: true } },
        },
      });
      if (
        !event ||
        !isPaidToppingApplicable(
          { ...event, isTopped: event.topping !== null },
          {
            hasPremium: hasPremiumAt(payer?.subscription ?? null, now),
            isAccountOpen: !isAccountClosed(payer?.status ?? null),
          },
          now,
        )
      ) {
        await decide('REFUND_PENDING');
        return 'REFUND_DUE';
      }
      await decide('SUCCEEDED');
      await tx.eventTopping.create({
        data: { eventId: eventId!, userId, paymentId, createdAt: now },
      });
      return 'TOPPED';
    });
  }

  // Who an edit or a cancellation concerns. The waiting requests are
  // the request module's rows; reading their ids here spares the event module
  // a dependency on it, which would run in a circle (ADR-0015).
  async getEventAudience(eventId: string): Promise<EventAudience> {
    const [participations, requests] = await Promise.all([
      this.prisma.participation.findMany({
        where: {
          eventId,
          status: {
            in: [ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED],
          },
        },
        select: { userId: true, status: true },
      }),
      this.prisma.participationRequest.findMany({
        where: { eventId, status: RequestStatus.PENDING },
        select: { userId: true },
      }),
    ]);
    const holdersOf = (status: ParticipationStatus): string[] =>
      participations
        .filter((row) => row.status === status)
        .map((row) => row.userId);
    return {
      participantIds: holdersOf(ParticipationStatus.APPROVED),
      applicantIds: requests.map((row) => row.userId),
      waitlistedIds: holdersOf(ParticipationStatus.WAITLISTED),
    };
  }

  // Who hiding the event concerns, the organizers too.
  async getHiddenEventAudience(eventId: string): Promise<HiddenEventAudience> {
    const [audience, event] = await Promise.all([
      this.getEventAudience(eventId),
      this.prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { organizerId: true, coOrganizers: { select: { id: true } } },
      }),
    ]);
    return {
      ...audience,
      organizerIds: [
        event.organizerId,
        ...event.coOrganizers.map((coOrganizer) => coOrganizer.id),
      ],
    };
  }

  // Who watches the event for a free seat and could still ask for it:
  // no seat, and no request waiting or rejected (ADR-0013: a rejection is
  // final). Asking switches the watching off already; this is the safety net.
  // The rows are the "Zajímá mě" list's (ADR-0030); reading their ids here
  // spares the event module a dependency on that module, which depends on this
  // one. Who of them may still see the event is the service's to decide.
  async getFreeSpotWatcherIds(eventId: string): Promise<string[]> {
    const rows = await this.prisma.eventInterest.findMany({
      where: {
        eventId,
        watchesFreeSpot: true,
        user: {
          participations: {
            none: { eventId, status: ParticipationStatus.APPROVED },
          },
          participationRequests: {
            none: {
              eventId,
              status: { in: [RequestStatus.PENDING, RequestStatus.REJECTED] },
            },
          },
        },
      },
      select: { userId: true },
    });
    return rows.map((row) => row.userId);
  }

  // ADR-0051: the free seats of the event go to its first substitutes, in
  // their order, under the same lock as every other change of the seats. Only
  // while the substitutes may move up (`promotesSubstitutes`); otherwise
  // nobody does and the seats stay free.
  async promoteSubstitutes(
    eventId: string,
    now: Date,
  ): Promise<SubstitutePromotion> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${eventId} FOR UPDATE`;
      const event = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { status: true, isHidden: true, startAt: true },
      });
      const approved = await tx.participation.count({
        where: { eventId, status: ParticipationStatus.APPROVED },
      });
      const freeSpots = await freeSpotsOfLocked(tx, eventId, approved);
      if (freeSpots <= 0 || !promotesSubstitutes(event, now)) {
        return { promotedIds: [], freeSpots };
      }
      const promoted = await tx.participation.findMany({
        where: { eventId, status: ParticipationStatus.WAITLISTED },
        orderBy: [
          { waitlistPosition: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
        take: freeSpots,
        select: { id: true, userId: true },
      });
      if (promoted.length === 0) return { promotedIds: [], freeSpots };
      await tx.participation.updateMany({
        where: {
          id: { in: promoted.map((row) => row.id) },
          status: ParticipationStatus.WAITLISTED,
        },
        data: {
          status: ParticipationStatus.APPROVED,
          waitlistPosition: null,
          offerExpiresAt: null,
        },
      });
      const promotedIds = promoted.map((row) => row.userId);
      // The "Zajímá mě" rows (ADR-0030): someone with a seat watches for
      // none, as taking a seat in the request module clears it too.
      await tx.eventInterest.updateMany({
        where: { eventId, userId: { in: promotedIds }, watchesFreeSpot: true },
        data: { watchesFreeSpot: false },
      });
      return { promotedIds, freeSpots: freeSpots - promoted.length };
    });
  }

  // ADR-0022: an administrator hides an event, or brings it back, and
  // the audit log records it in the same transaction. Matches only an event
  // in the expected state, so two administrators at once cannot both act.
  async setHidden(
    id: string,
    change:
      | { kind: 'HIDE'; adminId: string; reason: string; at: Date }
      | { kind: 'RESTORE'; adminId: string },
  ): Promise<Event | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.event.updateMany({
        where:
          change.kind === 'HIDE'
            ? { id, isHidden: false, status: { not: EventStatus.DRAFT } }
            : { id, isHidden: true },
        data:
          change.kind === 'HIDE'
            ? {
                isHidden: true,
                hiddenAt: change.at,
                hiddenReason: change.reason,
                hiddenById: change.adminId,
              }
            : {
                isHidden: false,
                hiddenAt: null,
                hiddenReason: null,
                hiddenById: null,
              },
      });
      if (count === 0) return null;
      await recordAuditLogEntry(tx, {
        adminId: change.adminId,
        action: change.kind === 'HIDE' ? 'EVENT_HIDDEN' : 'EVENT_RESTORED',
        targetType: 'EVENT',
        targetId: id,
        description: change.kind === 'HIDE' ? change.reason : undefined,
      });
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return mapPrismaEventToDomain(event);
    });
  }

  async getEventById(id: string): Promise<Event | null> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include,
    });
    return event ? mapPrismaEventToDomain(event) : null;
  }

  // The same set the map shows: public, published, not hidden by a moderator
  // and not over yet. Soonest first. Several activities match any of them.
  //
  // The text conditions need the folding above, which Prisma cannot express, so
  // the whole filter is one SQL condition: it picks the ids of the page and
  // counts the total, and Prisma only loads those few events with their
  // relations. The rule of what is public is written once, here.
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

  // The detail, whoever may see it (the service checks who asks), and an
  // event that was cancelled or is over stays reachable, so a shared link
  // still explains what happened.
  async getShowableEventById(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({ id, ...SHOWABLE_EVENT });
  }

  // ADR-0022: the same detail of an event an administrator hid, with the
  // reason. Only for its organizers; the service checks who asks.
  async getHiddenEventDetail(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({
      id,
      ...SHOWABLE_EVENT,
      isHidden: true,
    });
  }

  private async getDetailWhere(
    where: Prisma.EventWhereInput,
  ): Promise<EventDetail | null> {
    const event = await this.prisma.event.findFirst({
      where,
      include: {
        activity: true,
        level: true,
        cancellationReason: true,
        organizer: { select: { id: true, name: true } },
        group: {
          select: { id: true, name: true, visibility: true, status: true },
        },
        topping: { select: { createdAt: true } },
        participations: {
          where: { status: { in: LIST_TAKEN_STATUSES } },
          select: { user: { select: { birthYear: true, gender: true } } },
        },
        externalGroups: externalGroupsSelect,
        promotion: { select: { id: true } },
      },
    });
    if (!event) return null;

    const participants = event.participations.map(({ user }) => user);
    const substituteCount = await this.prisma.participation.count({
      where: { eventId: event.id, status: ParticipationStatus.WAITLISTED },
    });
    const listItem = mapPrismaEventToListItem({
      ...event,
      _count: { participations: participants.length },
    });

    return {
      ...listItem,
      description: event.description,
      equipment: event.equipment,
      contributionNote: event.contributionNote,
      status: event.status as EventDetail['status'],
      approvalMode: event.approvalMode,
      allowsSubstitutes: event.allowsSubstitutes,
      maxSubstitutes: event.maxSubstitutes,
      substituteCount,
      organizerId: event.organizer.id,
      cancellationReason: event.cancellationReason?.name ?? null,
      cancellationNote: event.cancellationNote,
      visibility: event.visibility,
      stats: computeParticipantStats(
        participants,
        event.externalGroups,
        event.startAt,
        listItem.takenCount,
      ),
      // Who asks is the service's to know (`statsViewOf`).
      statsAccess: 'NOT_OFFERED',
      statsMinParticipants: MIN_STATS_PARTICIPANTS,
      hiddenReason: event.isHidden ? event.hiddenReason : null,
      rating: await this.getPublicRatingScore(event.id),
      // The exact address only when the organizer made it public.
      location: event.isAddressPublic ? mapLocation(event) : null,
    };
  }

  // ADR-0027: the event's score from the view `event_rating_score`,
  // which counts only revealed ratings. Others see it from three ratings on
  // (`publicAverage`); below that neither number, so none cannot be told from
  // two.
  private async getPublicRatingScore(
    eventId: string,
  ): Promise<EventDetail['rating']> {
    const rows = await this.prisma.$queryRaw<
      { count: number; publicAverage: number | null }[]
    >`
      SELECT "count", "publicAverage"
      FROM "event_rating_score"
      WHERE "eventId" = ${eventId}`;
    const row = rows[0];
    return row?.publicAverage != null
      ? { count: row.count, average: row.publicAverage }
      : { count: null, average: null };
  }

  // What the organizers and approved participants see on top of the
  // public detail. The caller has already checked who is asking.
  async getParticipantInfo(id: string): Promise<ParticipantEventInfo | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      include: { organizer: { select: { name: true } } },
    });
    if (!event) return null;
    return {
      venueType: event.venueType,
      location: mapLocation(event),
      organizerName: event.organizer.name,
      contact: event.contact,
      externalChatUrl: event.externalChatUrl,
      accessNote: event.accessNote,
    };
  }

  // The same events as the detail, seen by one person.
  async getShowableEventSeatFacts(
    id: string,
    userId: string,
  ): Promise<EventSeatFacts | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      select: eventFactsSelect,
    });
    if (!event) return null;
    return {
      ...mapEventFacts(event),
      hasSeat: holdersOf(event, ParticipationStatus.APPROVED).includes(userId),
      isSubstitute: holdersOf(event, ParticipationStatus.WAITLISTED).includes(
        userId,
      ),
    };
  }

  // ADR-0035: a new invite link (the old one stops working), or null to
  // turn it off. Matches only a private event that is not over, and says
  // whether it did.
  async setInviteToken(
    id: string,
    inviteToken: string | null,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.event.updateMany({
      where: { id, visibility: 'PRIVATE', endAt: { gt: now } },
      data: { inviteToken },
    });
    return count > 0;
  }

  // Whether someone holds or awaits a seat on the event, so a
  // group-only one stays visible to them after they leave the group.
  async isInvolvedIn(eventId: string, userId: string): Promise<boolean> {
    const [participations, requests] = await Promise.all([
      this.prisma.participation.count({
        where: {
          eventId,
          userId,
          status: { in: [...INVOLVED_PARTICIPATION_STATUSES] },
        },
      }),
      this.prisma.participationRequest.count({
        where: { eventId, userId, status: RequestStatus.PENDING },
      }),
    ]);
    return participations + requests > 0;
  }

  // Whether someone has a seat on the event, or had one when it is over: the
  // people who see its participants by name.
  async isParticipantOf(eventId: string, userId: string): Promise<boolean> {
    const count = await this.prisma.participation.count({
      where: { eventId, userId, status: { in: LIST_TAKEN_STATUSES } },
    });
    return count > 0;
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

  // Any event, public or not, for its organizers' own tools. Who may
  // see it is the service's to decide (`isOrganizerOf`): the organizer runs a
  // hidden or private event as well.
  async getEventFacts(id: string): Promise<EventFacts | null> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      select: eventFactsSelect,
    });
    return event ? mapEventFacts(event) : null;
  }

  // The newest events a person organizes or holds a seat on.
  async getUserEventsForAdministration(
    userId: string,
  ): Promise<AdminUserEvents> {
    const [organized, participations] = await Promise.all([
      this.prisma.event.findMany({
        where: {
          OR: [
            { organizerId: userId },
            { coOrganizers: { some: { id: userId } } },
          ],
        },
        select: adminListSelect,
        orderBy: [{ startAt: 'desc' }, { id: 'asc' }],
        take: ADMIN_USER_EVENTS_LIMIT,
      }),
      this.prisma.participation.findMany({
        where: { userId },
        select: { status: true, event: { select: adminListSelect } },
        orderBy: [{ event: { startAt: 'desc' } }, { id: 'asc' }],
        take: ADMIN_USER_EVENTS_LIMIT,
      }),
    ]);
    return {
      organized: organized.map(mapAdminListItem),
      participations: participations.map((row) => ({
        ...mapAdminListItem(row.event),
        participationStatus: row.status,
      })),
    };
  }

  // Every event for the administration, newest first, by title.
  async listForAdministration(
    query: AdminListQuery,
  ): Promise<AdminPage<AdminEventListItem>> {
    const where: Prisma.EventWhereInput = query.search
      ? { title: { contains: query.search, mode: 'insensitive' } }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: query.offset,
        take: ADMIN_PAGE_SIZE,
        select: adminListSelect,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { total, items: rows.map(mapAdminListItem) };
  }

  // The whole event with who runs it and who is on it, for the
  // administration. Hidden and draft events too.
  async getAdministrationDetail(
    id: string,
    now: Date = new Date(),
  ): Promise<AdminEventDetail | null> {
    const row = await this.prisma.event.findUnique({
      where: { id },
      include: {
        ...include,
        organizer: { select: { id: true, name: true, email: true } },
        group: { select: { id: true, name: true } },
        hiddenBy: { select: { id: true, name: true } },
        topping: {
          select: {
            createdAt: true,
            paymentId: true,
            user: { select: { id: true, name: true } },
          },
        },
        participations: {
          select: {
            userId: true,
            status: true,
            waitlistPosition: true,
            user: { select: { name: true } },
          },
          orderBy: [
            { status: 'asc' },
            { waitlistPosition: 'asc' },
            { id: 'asc' },
          ],
        },
      },
    });
    if (!row) return null;
    return {
      event: mapPrismaEventToDomain(row),
      isHidden: row.isHidden,
      hiddenAt: row.hiddenAt,
      hiddenBy: row.hiddenBy,
      organizer: row.organizer,
      group: row.group,
      topping: row.topping && {
        toppedAt: row.topping.createdAt,
        toppedBy: row.topping.user,
        isActive: isToppedAt(
          {
            status: row.status,
            startAt: row.startAt,
            toppedAt: row.topping.createdAt,
          },
          now,
        ),
        isPaid: row.topping.paymentId !== null,
      },
      participants: row.participations.map((participation) => ({
        userId: participation.userId,
        name: participation.user.name,
        status: participation.status,
        waitlistPosition: participation.waitlistPosition,
      })),
    };
  }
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

  /**
   * A page of the events any of `peopleIds` goes to or organizes, as
   * the viewer may see them, and how many there are. Upcoming soonest first,
   * past newest first. Which people may be shown is the caller's to decide.
   */
  async getEventsWithPeople(
    peopleIds: string[],
    {
      period,
      now,
      viewer,
    }: { period: EventPeriod; now: Date; viewer: EventViewerScope },
    { limit, offset }: Page,
  ): Promise<EventListPage> {
    if (peopleIds.length === 0) return { items: [], total: 0 };
    const where: Prisma.EventWhereInput = {
      AND: [visibleThroughFriend(viewer, period, now), withAnyOf(peopleIds)],
    };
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
      items: events.map((event) => mapPrismaEventToListItem(event)),
      total,
    };
  }

  /**
   * Which of `peopleIds` go to or organize each of the events, each
   * person once per event, by name. An event without any of them is absent.
   */
  async getPeopleOnEvents(
    eventIds: string[],
    peopleIds: string[],
  ): Promise<Map<string, EventFriend[]>> {
    const found = new Map<string, EventFriend[]>();
    if (eventIds.length === 0 || peopleIds.length === 0) return found;
    const events = await this.prisma.event.findMany({
      where: { id: { in: eventIds } },
      select: {
        id: true,
        organizerId: true,
        organizer: { select: friendSelect },
        coOrganizers: {
          where: { id: { in: peopleIds } },
          select: friendSelect,
        },
        participations: {
          where: { userId: { in: peopleIds }, ...friendSeat },
          select: { user: { select: friendSelect } },
        },
      },
    });
    for (const event of events) {
      const people = new Map<string, EventFriend>();
      const add = (person: EventFriend): void => {
        people.set(person.id, person);
      };
      if (peopleIds.includes(event.organizerId)) add(event.organizer);
      event.coOrganizers.forEach(add);
      event.participations.forEach((participation) => add(participation.user));
      if (people.size > 0) {
        found.set(
          event.id,
          [...people.values()].sort(
            (one, other) =>
              one.name.localeCompare(other.name, 'cs') ||
              one.id.localeCompare(other.id),
          ),
        );
      }
    }
    return found;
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
