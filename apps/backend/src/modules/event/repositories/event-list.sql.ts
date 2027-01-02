import {
  ParticipationStatus,
  Prisma,
  RequestStatus,
} from '@/generated/prisma/client';
import {
  APPROXIMATE_LAT_CELLS_PER_DEGREE,
  APPROXIMATE_LNG_CELLS_PER_DEGREE,
} from '@/modules/event/domain/approximate-position';
import {
  EVENT_LIST_TIME_ZONE,
  EventFilter,
  EventListFilter,
  EventListRanges,
  GeoPoint,
  INVOLVED_PARTICIPATION_STATUSES,
} from '@/modules/event/domain/event';
import { searchWords } from '@/shared/search/fold-for-search';
import { containsInAny } from '@/shared/search/folded-search';

// The filter of an event listing (`EventFilter`) as SQL, written once for every
// list that offers it: the public list and a person's own overview. The text conditions need folding that Prisma cannot express, so the
// callers pick ids with `$queryRaw` and load the rows with Prisma.
//
// The conditions read the event with the alias `e` and its activity with `a`:
//   FROM "event" e JOIN "activity" a ON a."id" = e."activityId"

// TODO: this is an exact "contains" match, so "Brno" misses a
// typo like "Brnoo". Similarity search (e.g. pg_trgm `similarity`, ranked by
// closeness) belongs here. The radius filter is not text: see `listCondition`
// below.
// A hidden address may be someone's home: its name is never matched, like it
// is never shown.
const PLACE_COLUMNS = [
  Prisma.sql`CASE WHEN e."isAddressPublic" THEN e."locationPlaceName" END`,
  Prisma.sql`e."locationCity"`,
  Prisma.sql`e."locationDistrict"`,
];

// The organizer's name (the nickname the event shows, `name` is always
// a copy of `displayUsername`) and the name of the event's group. The search
// only narrows the list it is given, so it never finds an event the list
// itself would leave out. Co-organizers are not searched yet.
const PEOPLE_COLUMNS = [
  Prisma.sql`(SELECT u."name" FROM "user" u WHERE u."id" = e."organizerId")`,
  // `isPubliclyVisible` of the group as SQL, kept in step by hand: the list card
  // hides a private or cancelled group, so the search must not reveal it.
  Prisma.sql`(SELECT g."name" FROM "group" g
    WHERE g."id" = e."groupId" AND g."visibility" = 'PUBLIC' AND g."status" = 'ACTIVE')`,
];

// ADR-0022: nobody of these organizes the event, neither as its
// organizer nor as a co-organizer.
export const notOrganizedBy = (userIds: string[]): Prisma.Sql =>
  Prisma.sql`(e."organizerId" NOT IN (${Prisma.join(userIds)}) AND NOT EXISTS (
    SELECT 1 FROM "_EventCoOrganizers" c
    WHERE c."A" = e."id" AND c."B" IN (${Prisma.join(userIds)})))`;

// `canSeeEvent` as SQL, for a list of one person's own that may hold
// a group-only or a private event: a public event, a group-only
// one of a group they are in, or any they organize, or hold or await a seat on
// (`INVOLVED_PARTICIPATION_STATUSES`, a pending request). An invite link opens
// the detail only, never a list. Kept in step with `canSeeEvent` and
// `EventsService.canSee` by hand. Drafts and hidden events are the caller's to
// leave out.
export const visibleTo = (userId: string): Prisma.Sql =>
  Prisma.sql`(e."visibility" = 'PUBLIC'
    OR (e."visibility" = 'GROUP_ONLY' AND EXISTS (
      SELECT 1 FROM "group_membership" gm
      WHERE gm."groupId" = e."groupId" AND gm."userId" = ${userId}))
    OR (e."visibility" IN ('GROUP_ONLY', 'PRIVATE') AND (
    e."organizerId" = ${userId}
    OR EXISTS (SELECT 1 FROM "_EventCoOrganizers" c
      WHERE c."A" = e."id" AND c."B" = ${userId})
    OR EXISTS (SELECT 1 FROM "participation" p
      WHERE p."eventId" = e."id" AND p."userId" = ${userId}
      AND p."status"::text IN (${Prisma.join([...INVOLVED_PARTICIPATION_STATUSES])}))
    OR EXISTS (SELECT 1 FROM "participation_request" r
      WHERE r."eventId" = e."id" AND r."userId" = ${userId}
      AND r."status" = 'PENDING'))))`;

// Every word of a text has to match somewhere, so "volejbal praha" finds the
// activity in one column and the city in another. Nothing set is no condition.
export const eventFilterConditions = ({
  activityIds,
  search,
  location,
  dateFrom,
  dateTo,
  hiddenOrganizerIds = [],
}: EventFilter): Prisma.Sql[] => [
  ...(hiddenOrganizerIds.length > 0
    ? [notOrganizedBy(hiddenOrganizerIds)]
    : []),
  ...(activityIds.length > 0
    ? [Prisma.sql`e."activityId" IN (${Prisma.join(activityIds)})`]
    : []),
  // "startAt" is a UTC timestamp without a zone: the days are turned into UTC
  // instants (midnight in Prague) so the index on it stays usable.
  ...(dateFrom
    ? [
        Prisma.sql`e."startAt" >= (${dateFrom}::date::timestamp AT TIME ZONE ${EVENT_LIST_TIME_ZONE}) AT TIME ZONE 'UTC'`,
      ]
    : []),
  ...(dateTo
    ? [
        Prisma.sql`e."startAt" < ((${dateTo}::date + 1)::timestamp AT TIME ZONE ${EVENT_LIST_TIME_ZONE}) AT TIME ZONE 'UTC'`,
      ]
    : []),
  ...searchWords(search).map(
    (word) =>
      Prisma.sql`(${containsInAny(
        [
          Prisma.sql`e."title"`,
          ...PLACE_COLUMNS,
          Prisma.sql`a."name"`,
          ...PEOPLE_COLUMNS,
        ],
        word,
      )})`,
  ),
  ...searchWords(location).map(
    (word) => Prisma.sql`(${containsInAny(PLACE_COLUMNS, word)})`,
  ),
];

// The people who actually take a seat: approved, or already attended an event
// that is over. The list cards count them and the free-seat filter below reads
// the same statuses, so the two cannot drift apart.
export const LIST_TAKEN_STATUSES: ParticipationStatus[] = [
  ParticipationStatus.APPROVED,
  ParticipationStatus.ATTENDED,
];

// The person's own request or seat on the event, for a list of what they
// signed up for.
export const ownRequest = (
  userId: string,
  status?: RequestStatus,
): Prisma.Sql =>
  Prisma.sql`EXISTS (SELECT 1 FROM "participation_request" r
    WHERE r."eventId" = e."id" AND r."userId" = ${userId}
    ${status ? Prisma.sql`AND r."status"::text = ${status}` : Prisma.empty})`;
export const ownSeat = (
  userId: string,
  statuses: readonly ParticipationStatus[],
): Prisma.Sql =>
  Prisma.sql`EXISTS (SELECT 1 FROM "participation" p
    WHERE p."eventId" = e."id" AND p."userId" = ${userId}
    AND p."status"::text IN (${Prisma.join([...statuses])}))`;

// The seats that say how an application ended: taken, waiting, or given back.
export const STORY_SEATS: ParticipationStatus[] = [
  ParticipationStatus.APPROVED,
  ParticipationStatus.WAITLISTED,
  ParticipationStatus.CANCELLED,
];

// The person goes, waits for the answer or waits as a substitute. An approved
// request without a seat row counts as the seat (ADR-0003).
export const signedUp = (userId: string): Prisma.Sql =>
  Prisma.sql`(${ownSeat(userId, [
    ParticipationStatus.APPROVED,
    ParticipationStatus.WAITLISTED,
  ])}
    OR ${ownRequest(userId, RequestStatus.PENDING)}
    OR (${ownRequest(userId, RequestStatus.APPROVED)} AND NOT ${ownSeat(userId, STORY_SEATS)}))`;

// The person runs the event, as its organizer or a co-organizer.
export const organizedBy = (userId: string): Prisma.Sql =>
  Prisma.sql`(e."organizerId" = ${userId} OR EXISTS (
    SELECT 1 FROM "_EventCoOrganizers" c
    WHERE c."A" = e."id" AND c."B" = ${userId}))`;

// A seat is taken by an approved or attended person and by someone outside the
// app, the same count the list cards show.
export const hasFreeSeat = (): Prisma.Sql =>
  Prisma.sql`e."maxParticipants" - e."externalOccupiedSpots" - (
    SELECT count(*) FROM "participation" p
    WHERE p."eventId" = e."id" AND p."status" IN (${Prisma.join(LIST_TAKEN_STATUSES)})
  ) > 0`;

// Others heard about a free seat on the event first and their head start still
// runs, so the seat is no news to this person yet (ADR-0053).
export const headStartOfOthers = (userId: string, now: Date): Prisma.Sql =>
  Prisma.sql`EXISTS (
    SELECT 1 FROM "free_spot_notice" n
    WHERE n."eventId" = e."id" AND n."dueAt" > ${now}
      AND NOT (${userId} = ANY(n."skippedUserIds")))`;

// The number ranges and the free-seat switch of the public list. An event
// without a contribution costs 0.
export const eventListRangeConditions = ({
  onlyWithFreeSpots,
  priceFrom,
  priceTo,
  durationHoursFrom,
  durationHoursTo,
  capacityFrom,
  capacityTo,
}: EventListRanges): Prisma.Sql[] => {
  const price = Prisma.sql`coalesce(e."contributionAmount", 0)`;
  const durationHours = Prisma.sql`(extract(epoch FROM (e."endAt" - e."startAt")) / 3600)`;
  return [
    ...(onlyWithFreeSpots ? [hasFreeSeat()] : []),
    ...(priceFrom !== undefined ? [Prisma.sql`${price} >= ${priceFrom}`] : []),
    ...(priceTo !== undefined ? [Prisma.sql`${price} <= ${priceTo}`] : []),
    ...(durationHoursFrom !== undefined
      ? [Prisma.sql`${durationHours} >= ${durationHoursFrom}`]
      : []),
    ...(durationHoursTo !== undefined
      ? [Prisma.sql`${durationHours} <= ${durationHoursTo}`]
      : []),
    ...(capacityFrom !== undefined
      ? [Prisma.sql`e."maxParticipants" >= ${capacityFrom}`]
      : []),
    ...(capacityTo !== undefined
      ? [Prisma.sql`e."maxParticipants" <= ${capacityTo}`]
      : []),
  ];
};

// The conditions joined with AND; `TRUE` keeps an empty list valid SQL.
export const allOf = (conditions: Prisma.Sql[]): Prisma.Sql =>
  conditions.length > 0 ? Prisma.join(conditions, ' AND ') : Prisma.sql`TRUE`;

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
export const distanceKmSql = ({ latitude, longitude }: GeoPoint): Prisma.Sql =>
  Prisma.sql`CASE WHEN e."locationLatitude" IS NOT NULL AND e."locationLongitude" IS NOT NULL
    THEN 2 * 6371 * asin(sqrt(least(1,
      power(sin(radians(${LATITUDE_SQL} - ${latitude}::float8) / 2), 2)
      + cos(radians(${latitude}::float8)) * cos(radians(${LATITUDE_SQL}))
        * power(sin(radians(${LONGITUDE_SQL} - ${longitude}::float8) / 2), 2))))
    END`;

// ADR-0037: the topped events of a list first, while they are published
// and have not started (`isToppedAt`); the list's own order goes on inside both
// parts.
export const toppedFirstSql = (now: Date): Prisma.Sql =>
  Prisma.sql`(EXISTS (SELECT 1 FROM "event_topping" et WHERE et."eventId" = e."id")
    AND e."status" = 'PUBLISHED' AND e."startAt" > ${now}) DESC`;

// The condition of the public event list, with the alias `e` for the event and
// `a` for its activity: what is public and not over, narrowed by the filter.
export const listCondition = (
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
