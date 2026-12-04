import { PrismaService } from '@/core/prisma/prisma.service';
import { ParticipationStatus, Prisma } from '@/generated/prisma/client';
import {
  PROMOTION_MAX_RECIPIENTS,
  PROMOTION_RECIPIENT_WINDOW_MS,
  PromotionArea,
  PromotionAudience,
  PROMOTIONS_PER_RECIPIENT,
} from '@/modules/event-promotion/domain/event-promotion';
import { occupancyOf } from '@/modules/event/domain/event';
import { TRAVEL_RADIUS_DEFAULT_KM } from '@/modules/onboarding/domain/onboarding';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;
type Period = { start: Date; end: Date };

export type PromoteResult =
  | { ok: true; recipientIds: string[] }
  // Something changed since the service looked; it looks again and says what.
  | { ok: false };

// The free seats of the event as the transaction sees them now.
const freeSpotsOf = async (tx: Tx, eventId: string): Promise<number> => {
  const event = await tx.event.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      minParticipants: true,
      maxParticipants: true,
      externalOccupiedSpots: true,
      _count: {
        select: {
          participations: { where: { status: ParticipationStatus.APPROVED } },
        },
      },
    },
  });
  return occupancyOf({
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: event._count.participations,
  }).freeSpots;
};

// The lock every promotion takes; any number no other lock of the app uses.
const PROMOTION_LOCK = 300_034;

// Great-circle distance in km from the person's home, with the alias `u`.
const distanceKmSql = ({
  latitude,
  longitude,
}: Extract<PromotionArea, { kind: 'AROUND' }>['point']): Prisma.Sql =>
  Prisma.sql`(2 * 6371 * asin(sqrt(least(1,
    power(sin(radians(u."homeLatitude"::float8 - ${latitude}::float8) / 2), 2)
    + cos(radians(${latitude}::float8)) * cos(radians(u."homeLatitude"::float8))
      * power(sin(radians(u."homeLongitude"::float8 - ${longitude}::float8) / 2), 2)))))`;

// Who lives within reach, and the order in which they are asked: the nearest
// first where a distance is known.
const areaSql = (
  area: PromotionArea,
): { condition: Prisma.Sql; nearestFirst: Prisma.Sql } => {
  const inAnyOrder = Prisma.empty;
  switch (area.kind) {
    case 'ANYWHERE':
      return { condition: Prisma.sql`TRUE`, nearestFirst: inAnyOrder };
    case 'NOWHERE':
      return { condition: Prisma.sql`FALSE`, nearestFirst: inAnyOrder };
    case 'CITY':
      return {
        condition: Prisma.sql`lower(u."homeCity") = lower(${area.city})`,
        nearestFirst: inAnyOrder,
      };
    case 'AROUND': {
      const distance = distanceKmSql(area.point);
      return {
        // Without a home the distance is NULL, which is never within reach.
        condition: Prisma.sql`${distance} <= coalesce(u."travelRadiusKm", ${TRAVEL_RADIUS_DEFAULT_KM}::int)`,
        nearestFirst: Prisma.sql`${distance} ASC,`,
      };
    }
  }
};

// #300, ADR-0034: promotions and the people they reached. The rules come from
// the domain through the service; what two requests at once could break is
// decided here under one lock.
@Injectable()
export class EventPromotionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findOfEvent(
    eventId: string,
  ): Promise<{ createdAt: Date; recipientCount: number } | null> {
    const row = await this.prisma.eventPromotion.findUnique({
      where: { eventId },
      select: { createdAt: true, _count: { select: { recipients: true } } },
    });
    return (
      row && { createdAt: row.createdAt, recipientCount: row._count.recipients }
    );
  }

  countUsed(
    promoterId: string,
    period: Period,
    tx: Tx = this.prisma,
  ): Promise<number> {
    return tx.eventPromotion.count({
      where: { promoterId, createdAt: { gte: period.start, lt: period.end } },
    });
  }

  /** What the organizer promoted within the period, the newest first. */
  async listUsed(
    promoterId: string,
    period: Period,
  ): Promise<
    {
      eventId: string;
      eventTitle: string;
      promotedAt: Date;
      recipientCount: number;
    }[]
  > {
    const rows = await this.prisma.eventPromotion.findMany({
      where: { promoterId, createdAt: { gte: period.start, lt: period.end } },
      select: {
        eventId: true,
        createdAt: true,
        event: { select: { title: true } },
        _count: { select: { recipients: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map((row) => ({
      eventId: row.eventId,
      eventTitle: row.event.title,
      promotedAt: row.createdAt,
      recipientCount: row._count.recipients,
    }));
  }

  /**
   * The people a promotion would reach now: an active account with the
   * activity among its favourites, living within reach, who has had nothing to
   * do with the event yet (no seat and no request, whatever became of it) and
   * is below the cap of promotions. Equally near people go in an order that
   * differs per event, so it is not always the same ones.
   */
  async findRecipientIds(
    audience: PromotionAudience,
    now: Date,
    tx: Tx = this.prisma,
  ): Promise<string[]> {
    const { eventId, activityId, excludedUserIds } = audience;
    const { condition, nearestFirst } = areaSql(audience.area);
    const since = new Date(now.getTime() - PROMOTION_RECIPIENT_WINDOW_MS);
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT u."id" FROM "user" u
      JOIN "user_activity" ua
        ON ua."userId" = u."id" AND ua."activityId" = ${activityId}
      WHERE u."status" = 'ACTIVE'
        AND u."id" <> ALL(${excludedUserIds})
        AND ${condition}
        AND NOT EXISTS (SELECT 1 FROM "participation" p
          WHERE p."eventId" = ${eventId} AND p."userId" = u."id")
        AND NOT EXISTS (SELECT 1 FROM "participation_request" r
          WHERE r."eventId" = ${eventId} AND r."userId" = u."id")
        AND (SELECT count(*) FROM "event_promotion_recipient" got
          WHERE got."userId" = u."id" AND got."createdAt" > ${since})
          < ${PROMOTIONS_PER_RECIPIENT}
      ORDER BY ${nearestFirst} md5(u."id" || ${eventId}) ASC
      LIMIT ${PROMOTION_MAX_RECIPIENTS}`;
    return rows.map((row) => row.id);
  }

  /**
   * Records the promotion and whom it reaches, in one transaction under a lock
   * all promotions share. A lock on the event or the organizer would not do:
   * two organizers promoting at once could both reach the same person over
   * their cap.
   */
  promote(data: {
    promoterId: string;
    period: Period;
    limit: number;
    audience: PromotionAudience;
    now: Date;
  }): Promise<PromoteResult> {
    const { promoterId, audience, now } = data;
    const { eventId } = audience;
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PROMOTION_LOCK}::bigint)`;
      // Locked as a cancellation locks it: either it is called off before the
      // promotion, or the cancellation finds the promotion there.
      const promotable = await tx.$queryRaw<unknown[]>`
        SELECT 1 AS "ok" FROM "event"
        WHERE "id" = ${eventId} AND "status" = 'PUBLISHED'
          AND "visibility" = 'PUBLIC' AND NOT "isHidden" AND "startAt" > ${now}
        FOR UPDATE`;
      if (promotable.length === 0) return { ok: false };
      // Counted only now, under the lock an approval takes too: a seat given
      // away since the service looked must not send invitations to a full event.
      if ((await freeSpotsOf(tx, eventId)) <= 0) return { ok: false };
      const existing = await tx.eventPromotion.count({ where: { eventId } });
      if (existing > 0) return { ok: false };
      const used = await this.countUsed(promoterId, data.period, tx);
      if (used >= data.limit) return { ok: false };
      const recipientIds = await this.findRecipientIds(audience, now, tx);
      if (recipientIds.length === 0) return { ok: false };
      await tx.eventPromotion.create({
        data: {
          eventId,
          promoterId,
          createdAt: now,
          recipients: {
            createMany: {
              data: recipientIds.map((userId) => ({ userId, createdAt: now })),
            },
          },
        },
      });
      return { ok: true, recipientIds };
    });
  }
}
