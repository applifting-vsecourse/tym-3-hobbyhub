import { PrismaService } from '@/core/prisma/prisma.service';
import { ParticipationStatus, Prisma } from '@/generated/prisma/client';
import {
  PAID_PROMOTION_MIN_RECIPIENTS,
  PAID_PROMOTIONS_PER_PERIOD,
  PROMOTION_MAX_RECIPIENTS,
  PROMOTION_RECIPIENT_WINDOW_MS,
  PromotionArea,
  PromotionAudience,
  PromotionPayment,
  PromotionPaymentStatus,
  PROMOTIONS_PER_PERIOD,
  PROMOTIONS_PER_RECIPIENT,
} from '@/modules/event-promotion/domain/event-promotion';
import { occupancyOf } from '@/modules/event/domain/event';
import { TRAVEL_RADIUS_DEFAULT_KM } from '@/modules/onboarding/domain/onboarding';
import {
  AccountStatus,
  hasPremiumAt,
  isAccountClosed,
} from '@/modules/subscription/domain/subscription';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;
type Period = { start: Date; end: Date };

export type PromoteResult =
  | { ok: true; recipientIds: string[] }
  // Something changed since the service looked; it looks again and says what.
  | { ok: false };

/**
 * What deciding a payment for a promotion did: PROMOTED, REFUND_DUE
 * (paid but no longer applicable; the caller refunds it), NOT_PAID (refused or
 * cancelled at the gateway), ALREADY_DECIDED by someone before.
 */
export type PromotionPaymentResult =
  | { kind: 'PROMOTED'; recipientIds: string[] }
  | { kind: 'REFUND_DUE' }
  | { kind: 'NOT_PAID' }
  | { kind: 'ALREADY_DECIDED' };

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

const lockPromotions = (tx: Tx): Promise<number> =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(${PROMOTION_LOCK}::bigint)`;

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

// ADR-0034: promotions and the people they reached. The rules come from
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

  /** The promotions premium includes the organizer used in the period. */
  countUsed(
    promoterId: string,
    period: Period,
    tx: Tx = this.prisma,
  ): Promise<number> {
    return tx.eventPromotion.count({
      where: {
        promoterId,
        // Those paid for over the limit are no part of it.
        paymentId: null,
        createdAt: { gte: period.start, lt: period.end },
      },
    });
  }

  /** The promotions the organizer paid for in the period. */
  countPaidUsed(
    promoterId: string,
    period: Period,
    tx: Tx = this.prisma,
  ): Promise<number> {
    return tx.eventPromotion.count({
      where: {
        promoterId,
        paymentId: { not: null },
        createdAt: { gte: period.start, lt: period.end },
      },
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
      isPaid: boolean;
    }[]
  > {
    const rows = await this.prisma.eventPromotion.findMany({
      where: { promoterId, createdAt: { gte: period.start, lt: period.end } },
      select: {
        eventId: true,
        createdAt: true,
        paymentId: true,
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
      isPaid: row.paymentId !== null,
    }));
  }

  /**
   * The people a promotion would reach now: an active account with the
   * activity among its favourites, living within reach, who has had nothing to
   * do with the event yet (no seat and no request, whatever became of it) and
   * is below the cap of promotions, and has not switched promotions off
   * (ADR-0059): the organizer pays only for people it reaches. Equally near people go in an order that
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
        AND 'EVENT_PROMOTED' <> ALL(COALESCE(u."disabledNotifications", '{}'))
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
    const { promoterId, period, limit } = data;
    return this.prisma.$transaction(async (tx) => {
      await lockPromotions(tx);
      const recipientIds = await this.promoteLocked(tx, {
        ...data,
        paymentId: null,
        isWithinLimit: async () =>
          (await this.countUsed(promoterId, period, tx)) < limit,
      });
      return recipientIds ? { ok: true, recipientIds } : { ok: false };
    });
  }

  // ADR-0043: payments for promotions over the monthly limit. They are
  // rows of `payment` (ADR-0032, ADR-0038): one history and one way of
  // refunding everything the user pays for.

  async findAccountStatus(userId: string): Promise<AccountStatus | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });
    return user?.status ?? null;
  }

  /** A payment for promoting the event, waiting for the gateway. */
  createPromotionPayment(data: {
    userId: string;
    eventId: string;
    amount: number;
    currency: string;
  }): Promise<{ id: string }> {
    return this.prisma.payment.create({
      data: { ...data, type: 'EVENT_PROMOTION', status: 'PENDING' },
      select: { id: true },
    });
  }

  async setPromotionCheckoutId(
    paymentId: string,
    checkoutId: string,
  ): Promise<void> {
    await this.prisma.payment.update({
      where: { id: paymentId, type: 'EVENT_PROMOTION' },
      data: { gatewayCheckoutId: checkoutId },
    });
  }

  /** A payment for a promotion, and nothing else, by our id. */
  findPromotionPayment(id: string): Promise<PromotionPayment | null> {
    return this.prisma.payment.findFirst({
      where: { id, type: 'EVENT_PROMOTION' },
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
   * Decides a payment for a promotion, once, together with the promotion,
   * under the lock of all promotions and of the payer. Paid and still
   * applicable, the event is promoted as one premium includes would promote
   * it, counted against the paid ones; paid but no longer applicable (the
   * event started, filled up, was cancelled, hidden or promoted meanwhile,
   * nobody is left to ask, premium ended, the account closed, the paid ones of
   * the month are used), the payment waits for its refund; refused or
   * cancelled at the gateway, it is only recorded. Whether premium runs and
   * the account is open is read here, under the locks, not before.
   */
  decidePromotionPayment(data: {
    paymentId: string;
    userId: string;
    decision: {
      outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
      gatewayPaymentId: string | null;
      cardLast4: string | null;
    };
    // Null when the event is gone or the organizer has no paid month.
    audience: PromotionAudience | null;
    period: Period | null;
    now: Date;
  }): Promise<PromotionPaymentResult> {
    const { paymentId, userId, decision, audience, period, now } = data;
    return this.prisma.$transaction(async (tx) => {
      await lockPromotions(tx);
      // The lock a payment for premium takes too (ADR-0032).
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
      const payment = await tx.payment.findFirst({
        where: {
          id: paymentId,
          userId,
          type: 'EVENT_PROMOTION',
          status: 'PENDING',
        },
        select: { eventId: true },
      });
      if (!payment) return { kind: 'ALREADY_DECIDED' };
      const decide = (status: PromotionPaymentStatus): Promise<unknown> =>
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
        return { kind: 'NOT_PAID' };
      }

      const [user, subscription] = await Promise.all([
        tx.user.findUnique({ where: { id: userId }, select: { status: true } }),
        tx.subscription.findUnique({
          where: { userId },
          select: { currentPeriodEnd: true },
        }),
      ]);
      const recipientIds =
        audience &&
        period &&
        audience.eventId === payment.eventId &&
        !isAccountClosed(user?.status ?? null) &&
        hasPremiumAt(subscription, now)
          ? await this.promoteLocked(tx, {
              promoterId: userId,
              audience,
              now,
              paymentId,
              // Sold only once the month's included ones are used, and while
              // paid ones are left: a month renewed meanwhile
              // gets the money back, as the offer would not have sold it.
              isWithinLimit: async () =>
                (await this.countUsed(userId, period, tx)) >=
                  PROMOTIONS_PER_PERIOD &&
                (await this.countPaidUsed(userId, period, tx)) <
                  PAID_PROMOTIONS_PER_PERIOD,
              // The offer sells it from 5 people; fewer left gets the money back.
              minRecipients: PAID_PROMOTION_MIN_RECIPIENTS,
            })
          : null;
      if (!recipientIds) {
        await decide('REFUND_PENDING');
        return { kind: 'REFUND_DUE' };
      }
      await decide('SUCCEEDED');
      return { kind: 'PROMOTED', recipientIds };
    });
  }

  /**
   * Promotes the event if it still can be, under the lock all promotions
   * take: who it reaches now, or null when it is no longer promotable, was
   * promoted meanwhile, the limit says no, or nobody is left to ask.
   */
  private async promoteLocked(
    tx: Tx,
    data: {
      promoterId: string;
      audience: PromotionAudience;
      now: Date;
      // The payment it was bought with; null for one premium includes.
      paymentId: string | null;
      isWithinLimit: () => Promise<boolean>;
      // The fewest people it must reach; one for a promotion premium includes.
      minRecipients?: number;
    },
  ): Promise<string[] | null> {
    const { promoterId, audience, now, paymentId } = data;
    const { eventId } = audience;
    // Locked as a cancellation locks it: either it is called off before the
    // promotion, or the cancellation finds the promotion there.
    const promotable = await tx.$queryRaw<unknown[]>`
      SELECT 1 AS "ok" FROM "event"
      WHERE "id" = ${eventId} AND "status" = 'PUBLISHED'
        AND "visibility" = 'PUBLIC' AND NOT "isHidden" AND "startAt" > ${now}
      FOR UPDATE`;
    if (promotable.length === 0) return null;
    // Counted only now, under the lock an approval takes too: a seat given
    // away since the service looked must not send invitations to a full event.
    if ((await freeSpotsOf(tx, eventId)) <= 0) return null;
    const existing = await tx.eventPromotion.count({ where: { eventId } });
    if (existing > 0) return null;
    if (!(await data.isWithinLimit())) return null;
    const recipientIds = await this.findRecipientIds(audience, now, tx);
    if (recipientIds.length < Math.max(1, data.minRecipients ?? 1)) return null;
    await tx.eventPromotion.create({
      data: {
        eventId,
        promoterId,
        paymentId,
        createdAt: now,
        recipients: {
          createMany: {
            data: recipientIds.map((userId) => ({ userId, createdAt: now })),
          },
        },
      },
    });
    return recipientIds;
  }
}
