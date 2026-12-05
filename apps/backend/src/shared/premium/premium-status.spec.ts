import { PrismaService } from '@/core/prisma/prisma.service';
import { mockDeep } from 'jest-mock-extended';
import { PremiumStatus } from './premium-status';

// #297, ADR-0032: premium is the paid period, nothing else.

const NOW = new Date('2030-01-15T12:00:00Z');

describe('PremiumStatus', () => {
  const setup = (
    currentPeriodEnd: Date | null,
  ): {
    prisma: ReturnType<typeof mockDeep<PrismaService>>;
    premium: PremiumStatus;
  } => {
    const prisma = mockDeep<PrismaService>();
    prisma.subscription.findUnique.mockResolvedValue(
      (currentPeriodEnd ? { currentPeriodEnd } : null) as never,
    );
    return { prisma, premium: new PremiumStatus(prisma) };
  };

  it('is premium while the paid period runs', async () => {
    const { premium, prisma } = setup(new Date('2030-01-15T12:00:01Z'));

    await expect(premium.isPremium('u1', NOW)).resolves.toBe(true);
    expect(prisma.subscription.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
  });

  it('is not premium once the period ended, or without a subscription', async () => {
    await expect(setup(NOW).premium.isPremium('u1', NOW)).resolves.toBe(false);
    await expect(setup(null).premium.isPremium('u1', NOW)).resolves.toBe(false);
  });

  // #300: the monthly limits of premium features count from it.
  describe('paidPeriodAt', () => {
    const currentPeriodEnd = new Date('2030-03-01T12:00:00Z');

    it('is the month of the payment that covers now, not the whole run', async () => {
      const { premium, prisma } = setup(currentPeriodEnd);
      const month = {
        periodStart: new Date('2030-01-01T12:00:00Z'),
        periodEnd: new Date('2030-02-01T12:00:00Z'),
      };
      prisma.payment.findFirst.mockResolvedValue(month as never);

      await expect(premium.paidPeriodAt('u1', NOW)).resolves.toEqual({
        start: month.periodStart,
        end: month.periodEnd,
      });
      expect(prisma.payment.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'u1',
            status: 'SUCCEEDED',
            periodStart: { lte: NOW },
            periodEnd: { gt: NOW },
          },
        }),
      );
    });

    it('is the whole period of premium nobody paid for', async () => {
      const { premium, prisma } = setup(currentPeriodEnd);
      prisma.payment.findFirst.mockResolvedValue(null);

      await expect(premium.paidPeriodAt('u1', NOW)).resolves.toMatchObject({
        end: currentPeriodEnd,
      });
    });

    it('is null without premium', async () => {
      await expect(
        setup(NOW).premium.paidPeriodAt('u1', NOW),
      ).resolves.toBeNull();
    });
  });

  it('asks nothing for an empty list', async () => {
    const { premium, prisma } = setup(null);

    await expect(premium.premiumAmong([], NOW)).resolves.toEqual(new Set());
    expect(prisma.subscription.findMany).not.toHaveBeenCalled();
  });
});
