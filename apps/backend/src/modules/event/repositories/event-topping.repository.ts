import { PrismaService } from '@/core/prisma/prisma.service';
import { EventStatus } from '@/generated/prisma/client';
import {
  isPaidToppingApplicable,
  ToppedEvent,
  toppingAllowanceOf,
  ToppingPayment,
  ToppingPaymentDecision,
  ToppingPaymentStatus,
  ToppingViolation,
  toppingViolations,
} from '@/modules/event/domain/event-topping';
import {
  hasPremiumAt,
  isAccountClosed,
} from '@/modules/subscription/domain/subscription';
import { Injectable } from '@nestjs/common';
import { listInclude, mapPrismaEventToListItem } from './event.mapper';

/**
 * What deciding a payment for topping did: TOPPED, REFUND_DUE (paid but
 * no longer applicable; the caller refunds it), NOT_PAID (refused or
 * cancelled at the gateway), ALREADY_DECIDED by someone before.
 */
export type ToppingPaymentResult =
  'TOPPED' | 'REFUND_DUE' | 'NOT_PAID' | 'ALREADY_DECIDED';

@Injectable()
export class EventToppingRepository {
  constructor(private readonly prisma: PrismaService) {}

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
}
