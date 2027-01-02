import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  SuggestedEvent,
  SuggestionSelection,
} from '@/modules/event-suggestion/domain/event-suggestion';
import { INVOLVED_PARTICIPATION_STATUSES } from '@/modules/event/domain/event';
import {
  allOf,
  distanceKmSql,
  listCondition,
  notOrganizedBy,
} from '@/modules/event/repositories/event-list.sql';
import { Injectable } from '@nestjs/common';

// Nothing the person already holds, awaits or asked for, and nothing they were
// refused on, which is final (ADR-0013): a suggestion is an event they can still
// join. Kept in step with `joinRuleViolations` by hand.
const notInvolvedIn = (userId: string): Prisma.Sql =>
  Prisma.sql`(NOT EXISTS (
      SELECT 1 FROM "participation" p
      WHERE p."eventId" = e."id" AND p."userId" = ${userId}
      AND p."status"::text IN (${Prisma.join([...INVOLVED_PARTICIPATION_STATUSES])}))
    AND NOT EXISTS (
      SELECT 1 FROM "participation_request" r
      WHERE r."eventId" = e."id" AND r."userId" = ${userId}
      AND r."status" IN ('PENDING', 'REJECTED')))`;

@Injectable()
export class EventSuggestionRepository {
  constructor(private readonly prisma: PrismaService) {}

  // The public list with a free seat, narrowed to what the person could join.
  // The turns go round the activities (the soonest event of each, then the
  // second one); what was picked comes out in the order it starts.
  async getSuggestedEvents(
    now: Date,
    { activityIds, around, startsAfter, limit }: SuggestionSelection,
    userId: string,
    hiddenOrganizerIds: string[],
  ): Promise<SuggestedEvent[]> {
    const where = allOf([
      listCondition(now, {
        activityIds,
        around,
        hiddenOrganizerIds,
        onlyWithFreeSpots: true,
      }),
      Prisma.sql`e."startAt" >= ${startsAfter}`,
      notOrganizedBy([userId]),
      notInvolvedIn(userId),
    ]);
    const distance = around ? distanceKmSql(around) : Prisma.sql`NULL::float8`;
    const turn =
      activityIds.length > 0
        ? Prisma.sql`least(2, row_number() OVER (
            PARTITION BY e."activityId" ORDER BY e."startAt" ASC, e."id" ASC))`
        : Prisma.sql`1`;
    return this.prisma.$queryRaw<SuggestedEvent[]>`
      SELECT "id", "distanceKm" FROM (
        SELECT e."id", e."startAt", ${distance} AS "distanceKm", ${turn} AS "turn"
        FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
        ORDER BY "turn" ASC, e."startAt" ASC, e."id" ASC
        LIMIT ${limit}
      ) picked
      ORDER BY "startAt" ASC, "id" ASC`;
  }
}
