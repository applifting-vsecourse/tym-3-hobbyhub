import { ParticipationStatus, Prisma } from '@/generated/prisma/client';
import {
  EVENT_LIST_TIME_ZONE,
  EventFilter,
  EventListRanges,
  INVOLVED_PARTICIPATION_STATUSES,
} from '@/modules/event/domain/event';
import { searchWords } from '@/shared/search/fold-for-search';
import { containsInAny } from '@/shared/search/folded-search';

// The filter of an event listing (`EventFilter`) as SQL, written once for every
// list that offers it: the public list and a person's own overview (F-06.3,
// #177). The text conditions need folding that Prisma cannot express, so the
// callers pick ids with `$queryRaw` and load the rows with Prisma.
//
// The conditions read the event with the alias `e` and its activity with `a`:
//   FROM "event" e JOIN "activity" a ON a."id" = e."activityId"

// TODO(F-02.1b #91): this is an exact "contains" match, so "Brno" misses a
// typo like "Brnoo". Similarity search (e.g. pg_trgm `similarity`, ranked by
// closeness) belongs here. The radius filter is not text: see `listCondition`
// in event.repository.ts (#261).
// A hidden address may be someone's home: its name is never matched, like it
// is never shown (#218).
const PLACE_COLUMNS = [
  Prisma.sql`CASE WHEN e."isAddressPublic" THEN e."locationPlaceName" END`,
  Prisma.sql`e."locationCity"`,
  Prisma.sql`e."locationDistrict"`,
];

// #306: the organizer's name (the nickname the event shows, `name` is always
// a copy of `displayUsername`) and the name of the event's group. The search
// only narrows the list it is given, so it never finds an event the list
// itself would leave out. Co-organizers are not searched yet.
const PEOPLE_COLUMNS = [
  Prisma.sql`(SELECT u."name" FROM "user" u WHERE u."id" = e."organizerId")`,
  // `isPubliclyVisible` of the group as SQL, kept in step by hand: the list card
  // hides a private or cancelled group, so the search must not reveal it (#306).
  Prisma.sql`(SELECT g."name" FROM "group" g
    WHERE g."id" = e."groupId" AND g."visibility" = 'PUBLIC' AND g."status" = 'ACTIVE')`,
];

// #239, ADR-0022: nobody of these organizes the event, neither as its
// organizer nor as a co-organizer.
export const notOrganizedBy = (userIds: string[]): Prisma.Sql =>
  Prisma.sql`(e."organizerId" NOT IN (${Prisma.join(userIds)}) AND NOT EXISTS (
    SELECT 1 FROM "_EventCoOrganizers" c
    WHERE c."A" = e."id" AND c."B" IN (${Prisma.join(userIds)})))`;

// F-07.2: `canSeeEvent` as SQL, for a list of one person's own that may hold
// a group-only (#231) or a private event (#301): a public event, a group-only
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

// The number ranges and the free-seat switch of the public list (#214). A seat
// is taken by an approved or attended person and by someone outside the app, the
// same count the list cards show. An event without a contribution costs 0.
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
    ...(onlyWithFreeSpots
      ? [
          Prisma.sql`e."maxParticipants" - e."externalOccupiedSpots" - (
            SELECT count(*) FROM "participation" p
            WHERE p."eventId" = e."id" AND p."status" IN (${Prisma.join(LIST_TAKEN_STATUSES)})
          ) > 0`,
        ]
      : []),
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

// The order of a person's own lists (#177): what is still ahead first, soonest
// first, then everything else, latest first. `isAhead` is a condition on the
// row; offset paging stays stable because the database does all the sorting.
export const aheadFirstOrder = (isAhead: Prisma.Sql): Prisma.Sql =>
  Prisma.sql`CASE WHEN ${isAhead} THEN 0 ELSE 1 END ASC,
    CASE WHEN ${isAhead} THEN e."startAt" END ASC,
    e."startAt" DESC,
    e."id" ASC`;
