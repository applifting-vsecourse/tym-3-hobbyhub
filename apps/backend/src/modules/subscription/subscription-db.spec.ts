// ADR-0032: subscriptions and payments against a real PostgreSQL: the
// CHECK constraints of the migration, a payment decided only once, the
// renewal claimed only once, and the single source of truth. On request:
//   DB_TESTS=1 pnpm backend test subscription-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { PaymentFilter } from './domain/payment-history';
import {
  addMonth,
  checkoutViolations,
  isAccountClosed,
  isEndingNoticeDue,
  isRenewalDue,
  Payment,
  periodPaidAt,
  Subscription,
} from './domain/subscription';
import {
  DecideResult,
  SubscriptionRepository,
} from './repositories/subscription.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('subscriptions in the database', () => {
  const prisma = new PrismaService();
  const repository = new SubscriptionRepository(prisma);
  const premium = new PremiumStatus(prisma);
  const now = new Date('2030-01-15T12:00:00Z');
  const userIds: string[] = [];

  afterEach(async () => {
    // A payment outlives its user (ADR-0036), so it goes first.
    await prisma.payment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  const aUser = async (): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: `Test ${random()}`,
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    userIds.push(user.id);
    return user.id;
  };

  const pendingPayment = async (userId: string): Promise<string> =>
    (
      await repository.createPendingPayment({
        userId,
        type: 'INITIAL',
        amount: 9900,
        currency: 'CZK',
      })
    ).id;

  const pay = (
    userId: string,
    paymentId: string,
    at = now,
    isPayable: (subscription: Subscription | null) => boolean = () => true,
  ): Promise<DecideResult> =>
    repository.decidePayment({
      paymentId,
      userId,
      decision: {
        outcome: 'SUCCEEDED',
        gatewayPaymentId: 'pi',
        paymentMethodId: 'mock_pm_ok_x',
        cardLast4: '4242',
      },
      isPayable,
      periodFor: (subscription) => periodPaidAt(subscription, at),
      expireOnFailure: false,
      now: at,
    });

  const page = { limit: 20, offset: 0 };
  const history = async (userId: string): Promise<Payment[]> =>
    (await repository.listPayments(userId, {}, page)).items;

  describe('CHECK constraints', () => {
    it('refuses a card that is not four digits', async () => {
      const userId = await aUser();
      const withCard = (cardLast4: string): Promise<unknown> =>
        prisma.payment.create({
          data: {
            userId,
            type: 'INITIAL',
            status: 'FAILED',
            amount: 9900,
            currency: 'CZK',
            decidedAt: now,
            cardLast4,
          },
        });

      await expect(withCard('42')).rejects.toThrow(/payment_card_last4_digits/);
      await expect(withCard('4242')).resolves.toBeDefined();
    });

    it('refuses a payment of nothing', async () => {
      const userId = await aUser();
      await expect(
        prisma.payment.create({
          data: {
            userId,
            type: 'INITIAL',
            status: 'PENDING',
            amount: 0,
            currency: 'CZK',
          },
        }),
      ).rejects.toThrow(/payment_amount_positive/);
    });

    it('refuses a paid payment without its period, and a period on an unpaid one', async () => {
      const userId = await aUser();
      const base = {
        userId,
        type: 'INITIAL' as const,
        amount: 9900,
        currency: 'CZK',
        decidedAt: now,
      };
      await expect(
        prisma.payment.create({ data: { ...base, status: 'SUCCEEDED' } }),
      ).rejects.toThrow(/payment_period_when_paid/);
      await expect(
        prisma.payment.create({
          data: {
            ...base,
            status: 'FAILED',
            periodStart: now,
            periodEnd: addMonth(now),
          },
        }),
      ).rejects.toThrow(/payment_period_when_paid/);
    });

    it('refuses a pending payment that is decided, and a decided one that is not', async () => {
      const userId = await aUser();
      const base = {
        userId,
        type: 'INITIAL' as const,
        amount: 9900,
        currency: 'CZK',
      };
      await expect(
        prisma.payment.create({
          data: { ...base, status: 'PENDING', decidedAt: now },
        }),
      ).rejects.toThrow(/payment_decided/);
      await expect(
        prisma.payment.create({ data: { ...base, status: 'CANCELLED' } }),
      ).rejects.toThrow(/payment_decided/);
    });

    it('refuses a subscription period that ends before it starts', async () => {
      const userId = await aUser();
      await expect(
        prisma.subscription.create({
          data: {
            userId,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: now,
          },
        }),
      ).rejects.toThrow(/subscription_period/);
    });
  });

  describe('deciding a payment', () => {
    it('starts premium for a month, once however often the result comes', async () => {
      const userId = await aUser();
      const paymentId = await pendingPayment(userId);

      await expect(pay(userId, paymentId)).resolves.toBe('APPLIED');
      await expect(pay(userId, paymentId)).resolves.toBe('ALREADY_DECIDED');

      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: addMonth(now),
        paymentMethodId: 'mock_pm_ok_x',
      });
      await expect(premium.isPremium(userId, now)).resolves.toBe(true);
      await expect(premium.isPremium(userId, addMonth(now))).resolves.toBe(
        false,
      );
      await expect(history(userId)).resolves.toMatchObject([
        { status: 'SUCCEEDED', cardLast4: '4242' },
      ]);
    });

    // The result of paying for a topping, brought to /premium,
    // is not decided as a payment for premium.
    it('does not find a payment for topping an event', async () => {
      const userId = await aUser();
      const topping = await prisma.payment.create({
        data: {
          userId,
          type: 'EVENT_TOPPING',
          status: 'PENDING',
          amount: 2900,
          currency: 'CZK',
        },
      });

      await expect(repository.findPayment(topping.id)).resolves.toBeNull();
    });

    it('leaves a cancelled checkout out of the history', async () => {
      const userId = await aUser();
      const paymentId = await pendingPayment(userId);

      await repository.decidePayment({
        paymentId,
        userId,
        decision: {
          outcome: 'CANCELLED',
          gatewayPaymentId: null,
          paymentMethodId: null,
          cardLast4: null,
        },
        isPayable: () => true,
        periodFor: (subscription) => periodPaidAt(subscription, now),
        expireOnFailure: false,
        now,
      });

      await expect(repository.findSubscription(userId)).resolves.toBeNull();
      await expect(history(userId)).resolves.toEqual([]);
    });

    it("does not decide someone else's payment", async () => {
      const [owner, other] = [await aUser(), await aUser()];
      const paymentId = await pendingPayment(owner);

      await expect(pay(other, paymentId)).resolves.toBe('ALREADY_DECIDED');
      await expect(repository.findSubscription(other)).resolves.toBeNull();
    });

    // Two tabs, both paid; the second adds no month.
    it('marks a second checkout for refund instead of adding a month', async () => {
      const userId = await aUser();
      const [first, second] = [
        await pendingPayment(userId),
        await pendingPayment(userId),
      ];
      const isPayable = (subscription: Subscription | null): boolean =>
        checkoutViolations(subscription, now).length === 0;

      await expect(pay(userId, first, now, isPayable)).resolves.toBe('APPLIED');
      await expect(pay(userId, second, now, isPayable)).resolves.toBe(
        'REFUND_DUE',
      );
      await expect(pay(userId, second, now, isPayable)).resolves.toBe(
        'ALREADY_DECIDED',
      );

      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        currentPeriodEnd: addMonth(now),
      });
      await expect(repository.findPayment(second)).resolves.toMatchObject({
        status: 'REFUND_PENDING',
        periodStart: null,
      });
      // The money comes back, and the history says so.
      expect(
        (await history(userId)).map(({ status }) => status).sort(),
      ).toEqual(['REFUND_PENDING', 'SUCCEEDED']);
      // Waits for the hourly job once it is older than `decidedBefore`. Other
      // suites run against the same database: only this payment counts.
      const dueOfThis = async (decidedBefore: Date): Promise<unknown[]> =>
        (await repository.findRefundsDue(decidedBefore)).filter(
          (due) => due.paymentId === second,
        );
      await expect(dueOfThis(new Date(now.getTime() + 1))).resolves.toEqual([
        {
          paymentId: second,
          gatewayPaymentId: 'pi',
          amount: 9900,
          currency: 'CZK',
        },
      ]);
      await expect(dueOfThis(now)).resolves.toEqual([]);

      await repository.markRefunded(second);
      await expect(repository.findPayment(second)).resolves.toMatchObject({
        status: 'REFUNDED',
      });
    });
  });

  describe('the history of payments', () => {
    const paidFor = async (
      userId: string,
      type: 'INITIAL' | 'EVENT_TOPPING' | 'EVENT_PROMOTION',
      createdAt: string,
      status: 'FAILED' | 'REFUNDED' | 'PENDING' = 'FAILED',
    ): Promise<string> =>
      (
        await prisma.payment.create({
          data: {
            userId,
            type,
            status,
            amount: 2900,
            currency: 'CZK',
            createdAt: new Date(createdAt),
            decidedAt: status === 'PENDING' ? null : new Date(createdAt),
          },
        })
      ).id;

    it('is read by kind, by year and by pages, with the years to choose from', async () => {
      const userId = await aUser();
      const premium2029 = await paidFor(
        userId,
        'INITIAL',
        '2029-05-01T10:00:00Z',
      );
      const topping = await paidFor(
        userId,
        'EVENT_TOPPING',
        '2030-02-01T10:00:00Z',
        'REFUNDED',
      );
      const promotion = await paidFor(
        userId,
        'EVENT_PROMOTION',
        '2030-03-01T10:00:00Z',
      );
      await paidFor(userId, 'EVENT_TOPPING', '2031-03-01T10:00:00Z', 'PENDING');
      const read = async (
        filter: PaymentFilter,
        at = page,
      ): Promise<[string[], number]> => {
        const { items, total } = await repository.listPayments(
          userId,
          filter,
          at,
        );
        return [items.map(({ id }) => id), total];
      };

      await expect(read({})).resolves.toEqual([
        [promotion, topping, premium2029],
        3,
      ]);
      await expect(read({ kind: 'TOPPING' })).resolves.toEqual([[topping], 1]);
      await expect(read({ year: 2030 })).resolves.toEqual([
        [promotion, topping],
        2,
      ]);
      await expect(read({ kind: 'SUBSCRIPTION', year: 2030 })).resolves.toEqual(
        [[], 0],
      );
      await expect(read({}, { limit: 1, offset: 1 })).resolves.toEqual([
        [topping],
        3,
      ]);
      // Whatever the filter; a payment never finished has no year here.
      const { years } = await repository.listPayments(
        userId,
        { kind: 'SUBSCRIPTION' },
        page,
      );
      expect(years).toEqual([2030, 2029]);
    });

    // Left for the gateway in the old year, paid in the new one.
    it('counts a payment to the year it was paid in', async () => {
      const userId = await aUser();
      const id = await paidFor(userId, 'INITIAL', '2029-12-31T22:58:00Z');
      await prisma.payment.update({
        where: { id },
        data: { decidedAt: new Date('2029-12-31T23:01:00Z') },
      });

      await expect(
        repository.listPayments(userId, { year: 2030 }, page),
      ).resolves.toMatchObject({ items: [{ id }], years: [2030] });
    });

    it('counts New Year by the clock in Prague', async () => {
      const userId = await aUser();
      const late = await paidFor(userId, 'INITIAL', '2029-12-31T22:59:59Z');
      const early = await paidFor(userId, 'INITIAL', '2029-12-31T23:00:00Z');
      const idsOf = async (year: number): Promise<string[]> =>
        (await repository.listPayments(userId, { year }, page)).items.map(
          ({ id }) => id,
        );

      await expect(idsOf(2029)).resolves.toEqual([late]);
      await expect(idsOf(2030)).resolves.toEqual([early]);
      expect((await repository.listPayments(userId, {}, page)).years).toEqual([
        2030, 2029,
      ]);
    });

    it("finds one's own payment only, and none left out of the history", async () => {
      const [owner, other] = [await aUser(), await aUser()];
      const mine = await paidFor(owner, 'INITIAL', '2030-01-01T10:00:00Z');
      const open = await pendingPayment(owner);

      await expect(
        repository.findHistoryPayment(owner, mine),
      ).resolves.toMatchObject({ id: mine });
      await expect(
        repository.findHistoryPayment(other, mine),
      ).resolves.toBeNull();
      await expect(
        repository.findHistoryPayment(owner, open),
      ).resolves.toBeNull();
    });
  });

  describe('changing the card', () => {
    it('saves a verified card once, and leaves the verification out of the history', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      const verification = await repository.createPendingPayment({
        userId,
        type: 'CARD_VERIFICATION',
        amount: 100,
        currency: 'CZK',
      });
      const decide = (): Promise<string> =>
        repository.decideCardVerification({
          paymentId: verification.id,
          userId,
          decision: {
            outcome: 'SUCCEEDED',
            gatewayPaymentId: 'pi',
            paymentMethodId: 'mock_pm_ok_new',
            cardLast4: '0341',
          },
          now,
        });

      await expect(decide()).resolves.toBe('CARD_SAVED');
      await expect(decide()).resolves.toBe('ALREADY_DECIDED');

      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        paymentMethodId: 'mock_pm_ok_new',
        paymentMethodLast4: '0341',
      });
      await expect(
        repository.findPayment(verification.id),
      ).resolves.toMatchObject({ status: 'REFUND_PENDING' });
      await expect(history(userId)).resolves.toHaveLength(1);
    });

    // The subscription stopped renewing while the new card
    // was being paid for; the old card stays and nothing says it changed.
    it('saves no card for a subscription that no longer renews', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      const verification = await repository.createPendingPayment({
        userId,
        type: 'CARD_VERIFICATION',
        amount: 100,
        currency: 'CZK',
      });
      await prisma.subscription.update({
        where: { userId },
        data: { status: 'EXPIRED' },
      });

      await expect(
        repository.decideCardVerification({
          paymentId: verification.id,
          userId,
          decision: {
            outcome: 'SUCCEEDED',
            gatewayPaymentId: 'pi',
            paymentMethodId: 'mock_pm_ok_new',
            cardLast4: '0341',
          },
          now,
        }),
      ).resolves.toBe('NOT_SAVED');
      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        paymentMethodId: 'mock_pm_ok_x',
      });
      await expect(
        repository.findPayment(verification.id),
      ).resolves.toMatchObject({ status: 'REFUND_PENDING' });
    });

    it('refuses a verification that was kept', async () => {
      const userId = await aUser();
      const base = { userId, amount: 100, currency: 'CZK', decidedAt: now };
      await expect(
        prisma.payment.create({
          // Without a period, which only a payment for premium has,
          // so only the rule under test refuses it.
          data: {
            ...base,
            type: 'CARD_VERIFICATION',
            status: 'SUCCEEDED',
          },
        }),
      ).rejects.toThrow(/payment_verification_refunded/);
    });
  });

  describe('renewals', () => {
    it('claims a due renewal once, and a failed one ends the renewals', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      const due = new Date(addMonth(now).getTime() - 30 * 60 * 1000);
      const claim = (): ReturnType<SubscriptionRepository['claimRenewal']> =>
        repository.claimRenewal({
          userId,
          amount: 9900,
          currency: 'CZK',
          isDue: (subscription) => isRenewalDue(subscription, due),
        });

      const payment = await claim();
      expect(payment).toMatchObject({ type: 'RENEWAL', status: 'PENDING' });
      await expect(claim()).resolves.toBeNull();
      await expect(
        repository.findRenewalCandidates(addMonth(now)),
      ).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ userId, userStatus: 'ACTIVE' }),
        ]),
      );

      await repository.decidePayment({
        paymentId: payment!.id,
        userId,
        decision: {
          outcome: 'FAILED',
          gatewayPaymentId: 'pi',
          paymentMethodId: null,
          cardLast4: null,
        },
        isPayable: () => true,
        periodFor: (subscription) => periodPaidAt(subscription, due),
        expireOnFailure: true,
        now: due,
      });

      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        status: 'EXPIRED',
        currentPeriodEnd: addMonth(now),
      });
      // Premium still runs to the end of what was paid.
      await expect(premium.isPremium(userId, due)).resolves.toBe(true);
    });

    it('finds the due ones while other accounts are being deleted', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      let isOver = false;
      const comeAndGo = async (): Promise<void> => {
        while (!isOver) {
          const id = await aUser();
          await prisma.subscription.create({
            data: {
              userId: id,
              status: 'ACTIVE',
              currentPeriodStart: now,
              currentPeriodEnd: addMonth(now),
            },
          });
          await prisma.user.delete({ where: { id } });
        }
      };
      const others = Promise.all([comeAndGo(), comeAndGo(), comeAndGo()]);

      try {
        for (let round = 0; round < 100; round++) {
          await expect(
            repository.findRenewalCandidates(addMonth(now)),
          ).resolves.toContainEqual(expect.objectContaining({ userId }));
        }
      } finally {
        isOver = true;
        await others;
      }
    });

    it('extends a paid renewal from the end of the period', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      const due = new Date(addMonth(now).getTime() - 30 * 60 * 1000);
      const payment = await repository.claimRenewal({
        userId,
        amount: 9900,
        currency: 'CZK',
        isDue: (subscription) => isRenewalDue(subscription, due),
      });

      await pay(userId, payment!.id, due);

      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: addMonth(addMonth(now)),
      });
    });

    // Cancelled between the claim and the charge's result.
    it('keeps a cancellation made while the renewal was charged, and refunds it', async () => {
      const userId = await aUser();
      await pay(userId, await pendingPayment(userId));
      const due = new Date(addMonth(now).getTime() - 30 * 60 * 1000);
      const isDue = (subscription: Subscription | null): boolean =>
        subscription !== null && isRenewalDue(subscription, due);
      const payment = await repository.claimRenewal({
        userId,
        amount: 9900,
        currency: 'CZK',
        isDue,
      });
      await repository.setCancelAtPeriodEnd(userId, true);

      await expect(pay(userId, payment!.id, due, isDue)).resolves.toBe(
        'REFUND_DUE',
      );
      await expect(repository.findSubscription(userId)).resolves.toMatchObject({
        cancelAtPeriodEnd: true,
        currentPeriodEnd: addMonth(now),
      });
    });
  });

  // ADR-0042: a cancelled subscription is told once per period end.
  describe('telling of the end of premium', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const aSubscription = async (
      data: { cancelAtPeriodEnd: boolean; endsIn: number },
      status: 'ACTIVE' | 'BLOCKED' = 'ACTIVE',
    ): Promise<string> => {
      const userId = await aUser();
      if (status !== 'ACTIVE') {
        await prisma.user.update({ where: { id: userId }, data: { status } });
      }
      await prisma.subscription.create({
        data: {
          userId,
          status: 'ACTIVE',
          currentPeriodStart: new Date(now.getTime() - 20 * DAY),
          currentPeriodEnd: new Date(now.getTime() + data.endsIn),
          cancelAtPeriodEnd: data.cancelAtPeriodEnd,
        },
      });
      return userId;
    };
    // What the renewal pass does with them (its rules are tested with it):
    // the due ones of this suite, each claimed by the mark.
    const claimedOf = async (at = now): Promise<string[]> => {
      const claimed: string[] = [];
      for (const candidate of await repository.findEndingNoticeCandidates(at)) {
        if (
          !userIds.includes(candidate.userId) ||
          isAccountClosed(candidate.userStatus) ||
          !isEndingNoticeDue(candidate, at)
        ) {
          continue;
        }
        if (
          await repository.claimEndingNotice(
            candidate.userId,
            candidate.currentPeriodEnd,
          )
        ) {
          claimed.push(candidate.userId);
        }
      }
      return claimed;
    };

    it('claims a cancelled one ending within 3 days, once', async () => {
      const ending = await aSubscription({
        cancelAtPeriodEnd: true,
        endsIn: 2 * DAY,
      });
      await aSubscription({ cancelAtPeriodEnd: true, endsIn: 5 * DAY });
      await aSubscription({ cancelAtPeriodEnd: false, endsIn: 2 * DAY });
      await aSubscription(
        { cancelAtPeriodEnd: true, endsIn: 2 * DAY },
        'BLOCKED',
      );

      expect(await claimedOf()).toEqual([ending]);
      expect(await claimedOf()).toEqual([]);
    });

    it('does not tell twice when the cancellation is taken back and made again', async () => {
      const userId = await aSubscription({
        cancelAtPeriodEnd: true,
        endsIn: 2 * DAY,
      });
      expect(await claimedOf()).toEqual([userId]);

      await repository.setCancelAtPeriodEnd(userId, false);
      await repository.setCancelAtPeriodEnd(userId, true);

      expect(await claimedOf()).toEqual([]);
    });

    it('claims it once when two passes run at once', async () => {
      const userId = await aSubscription({
        cancelAtPeriodEnd: true,
        endsIn: 2 * DAY,
      });

      const [first, second] = await Promise.all([claimedOf(), claimedOf()]);
      expect([...first, ...second]).toEqual([userId]);
    });
  });

  // ADR-0057
  it('remembers a closed introduction once, and only for its user', async () => {
    const [member, other] = [await aUser(), await aUser()];

    await repository.saveIntroSeen(member, 'STATISTICS');
    // Closed in a second window too.
    await repository.saveIntroSeen(member, 'STATISTICS');
    await repository.saveIntroSeen(member, 'COMPOSITION');

    await expect(repository.findSeenIntros(member)).resolves.toEqual([
      'COMPOSITION',
      'STATISTICS',
    ]);
    await expect(repository.findSeenIntros(other)).resolves.toEqual([]);
  });

  it('lists who has premium', async () => {
    const [paid, unpaid] = [await aUser(), await aUser()];
    await pay(paid, await pendingPayment(paid));

    await expect(premium.premiumAmong([paid, unpaid], now)).resolves.toEqual(
      new Set([paid]),
    );
  });
});
