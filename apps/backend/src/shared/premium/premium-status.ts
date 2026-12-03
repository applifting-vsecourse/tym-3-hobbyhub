import { PrismaService } from '@/core/prisma/prisma.service';
import {
  hasPremiumAt,
  paidMonthAt,
} from '@/modules/subscription/domain/subscription';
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
   * #298, ADR-0034: the paid month that holds `now`, for what premium gives
   * per month (three promotions). Null without premium.
   */
  async paidMonth(
    userId: string,
    now: Date = new Date(),
  ): Promise<{ start: Date; end: Date } | null> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { currentPeriodStart: true, currentPeriodEnd: true },
    });
    return paidMonthAt(subscription, now);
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
