import { PrismaService } from '@/core/prisma/prisma.service';
import { hasPremiumAt } from '@/modules/subscription/domain/subscription';
import { Injectable } from '@nestjs/common';

// #297, ADR-0032: the one question every premium feature asks, "has this user
// paid for premium?". The answer is the end of the paid period and nothing
// else: a cancelled subscription or a failed renewal keeps premium to the end
// of what was paid. The `subscription` module, which sells premium, writes
// the periods; this read side lives apart so any module may ask without
// depending on payments.
@Injectable()
export class PremiumStatus {
  constructor(private readonly prisma: PrismaService) {}

  async isPremium(userId: string, now: Date = new Date()): Promise<boolean> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { currentPeriodEnd: true },
    });
    return hasPremiumAt(subscription, now);
  }

  /**
   * #300, ADR-0034: the paid month `now` falls into, which the monthly limits
   * of premium features count from; null without premium. It is read from the
   * payment that paid for it: `currentPeriodStart` stays where the first
   * payment put it while renewals only push the end. Premium given without a
   * payment (by hand) counts as one period.
   */
  async paidPeriodAt(
    userId: string,
    now: Date = new Date(),
  ): Promise<{ start: Date; end: Date } | null> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { currentPeriodStart: true, currentPeriodEnd: true },
    });
    if (!subscription || !hasPremiumAt(subscription, now)) return null;
    const payment = await this.prisma.payment.findFirst({
      where: {
        userId,
        status: 'SUCCEEDED',
        periodStart: { lte: now },
        periodEnd: { gt: now },
      },
      select: { periodStart: true, periodEnd: true },
      orderBy: { periodStart: 'desc' },
    });
    return payment?.periodStart && payment.periodEnd
      ? { start: payment.periodStart, end: payment.periodEnd }
      : {
          start: subscription.currentPeriodStart,
          end: subscription.currentPeriodEnd,
        };
  }

  /** The users among `userIds` who have premium, for lists. */
  async premiumAmong(
    userIds: string[],
    now: Date = new Date(),
  ): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.prisma.subscription.findMany({
      where: { userId: { in: userIds }, currentPeriodEnd: { gt: now } },
      select: { userId: true },
    });
    return new Set(rows.map((row) => row.userId));
  }
}
