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

  it('asks nothing for an empty list', async () => {
    const { premium, prisma } = setup(null);

    await expect(premium.premiumAmong([], NOW)).resolves.toEqual(new Set());
    expect(prisma.subscription.findMany).not.toHaveBeenCalled();
  });
});
