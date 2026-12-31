import { PrismaService } from '@/core/prisma/prisma.service';
import { User } from '@/generated/prisma/client';
import { PAID_PROMOTION_PRICE } from '@/modules/event-promotion/domain/event-promotion';
import { PAID_TOPPING_PRICE } from '@/modules/event/domain/event-topping';
import {
  addMonth,
  PREMIUM_CURRENCY,
  PREMIUM_MONTHLY_PRICE,
} from '@/modules/subscription/domain/subscription';

const DAY = 24 * 60 * 60 * 1000;

/**
 * ADR-0032: premium for the first example user, renewing with the
 * always-succeeding test card, and for the second one cancelled, running out
 * in five days, so both states of /premium can be clicked through. Additive:
 * skips itself once any subscription exists. The first one has paid for months
 * already, so the history of payments shows every kind and state.
 */
export async function seedSubscriptions(
  prisma: PrismaService,
  users: User[],
): Promise<void> {
  const [renewing, cancelled] = users;
  if (!renewing || !cancelled) return;
  if ((await prisma.subscription.count()) > 0) return;

  const now = Date.now();
  const seeds = [
    { user: renewing, startedDaysAgo: 10, cancelAtPeriodEnd: false },
    { user: cancelled, startedDaysAgo: 25, cancelAtPeriodEnd: true },
  ];
  for (const { user, startedDaysAgo, cancelAtPeriodEnd } of seeds) {
    const start = new Date(now - startedDaysAgo * DAY);
    const end = addMonth(start);
    await prisma.subscription.create({
      data: {
        userId: user.id,
        status: 'ACTIVE',
        currentPeriodStart: start,
        currentPeriodEnd: end,
        cancelAtPeriodEnd,
        paymentMethodId: `mock_pm_ok_seed_${user.id}`,
        paymentMethodLast4: '4242',
      },
    });
    await prisma.payment.create({
      data: {
        userId: user.id,
        type: 'INITIAL',
        status: 'SUCCEEDED',
        amount: PREMIUM_MONTHLY_PRICE,
        currency: PREMIUM_CURRENCY,
        cardLast4: '4242',
        periodStart: start,
        periodEnd: end,
        createdAt: start,
        decidedAt: start,
      },
    });
  }
  await seedOlderPayments(prisma, renewing, new Date(now - 10 * DAY));
}

const monthsBefore = (date: Date, months: number): Date => {
  const before = new Date(date);
  before.setMonth(before.getMonth() - months);
  return before;
};

const seedOlderPayments = async (
  prisma: PrismaService,
  user: User,
  periodStart: Date,
): Promise<void> => {
  const event = await prisma.event.findFirst({
    where: { organizerId: user.id, status: 'PUBLISHED' },
    orderBy: { startAt: 'asc' },
    select: { id: true },
  });
  const paidOn = (createdAt: Date, cardLast4: string) => ({
    userId: user.id,
    currency: PREMIUM_CURRENCY,
    cardLast4,
    createdAt,
    decidedAt: createdAt,
  });
  const month = (
    monthsAgo: number,
    type: 'INITIAL' | 'RENEWAL',
    card: string,
  ) => {
    const start = monthsBefore(periodStart, monthsAgo);
    return {
      ...paidOn(start, card),
      type,
      status: 'SUCCEEDED' as const,
      amount: PREMIUM_MONTHLY_PRICE,
      periodStart: start,
      periodEnd: addMonth(start),
    };
  };
  const daysAgo = (days: number): Date =>
    new Date(periodStart.getTime() - days * DAY);

  await prisma.payment.createMany({
    data: [
      month(4, 'INITIAL', '0341'),
      month(3, 'RENEWAL', '0341'),
      {
        ...paidOn(monthsBefore(periodStart, 2), '0341'),
        type: 'RENEWAL',
        status: 'FAILED',
        amount: PREMIUM_MONTHLY_PRICE,
      },
      month(1, 'INITIAL', '4242'),
      {
        ...paidOn(daysAgo(3), '4242'),
        type: 'EVENT_TOPPING',
        status: 'SUCCEEDED',
        amount: PAID_TOPPING_PRICE,
        eventId: event?.id,
      },
      {
        ...paidOn(daysAgo(9), '4242'),
        type: 'EVENT_PROMOTION',
        status: 'SUCCEEDED',
        amount: PAID_PROMOTION_PRICE,
        eventId: event?.id,
      },
      {
        ...paidOn(daysAgo(12), '4242'),
        type: 'EVENT_TOPPING',
        status: 'REFUNDED',
        amount: PAID_TOPPING_PRICE,
      },
    ],
  });
};
