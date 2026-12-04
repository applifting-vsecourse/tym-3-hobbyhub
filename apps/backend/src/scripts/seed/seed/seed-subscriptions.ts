import { PrismaService } from '@/core/prisma/prisma.service';
import { User } from '@/generated/prisma/client';
import {
  addMonth,
  PREMIUM_CURRENCY,
  PREMIUM_MONTHLY_PRICE,
} from '@/modules/subscription/domain/subscription';

const DAY = 24 * 60 * 60 * 1000;

/**
 * #297, ADR-0032: premium for the first example user, renewing with the
 * always-succeeding test card, and for the second one cancelled, running out
 * in five days, so both states of /premium can be clicked through. Additive:
 * skips itself once any subscription exists.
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
        periodStart: start,
        periodEnd: end,
        createdAt: start,
        decidedAt: start,
      },
    });
  }
}
