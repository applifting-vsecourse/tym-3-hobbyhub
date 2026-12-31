import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  PaymentFilter,
  PaymentPage,
  PAYMENTS_TIME_ZONE,
  TYPES_OF_KIND,
} from '@/modules/subscription/domain/payment-history';
import { ReceiptPayer } from '@/modules/subscription/domain/payment-receipt';
import {
  AccountStatus,
  ENDING_NOTICE_LEAD_MS,
  PaidPeriod,
  Payment,
  PaymentStatus,
  PaymentType,
  PremiumIntro,
  Subscription,
} from '@/modules/subscription/domain/subscription';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;

const subscriptionSelect = {
  userId: true,
  status: true,
  currentPeriodStart: true,
  currentPeriodEnd: true,
  cancelAtPeriodEnd: true,
  paymentMethodId: true,
  paymentMethodLast4: true,
} as const;

const paymentSelect = {
  id: true,
  userId: true,
  type: true,
  status: true,
  amount: true,
  currency: true,
  periodStart: true,
  periodEnd: true,
  createdAt: true,
  decidedAt: true,
  cardLast4: true,
  event: { select: { id: true, title: true, startAt: true } },
} as const;

// The history shows what was decided, returned money too (ADR-0058): a payment
// the user gave up on or never finished at the gateway is no part of it.
// A card verification is no payment for anything either; a topping and a
// promotion over the monthly limit are (ADR-0038, ADR-0043).
const HISTORY_STATUSES: PaymentStatus[] = [
  'SUCCEEDED',
  'FAILED',
  'REFUND_PENDING',
  'REFUNDED',
];
const HISTORY_TYPES: PaymentType[] = Object.values(TYPES_OF_KIND).flat();

// What this module decides itself: a payment for an event is decided with
// what it pays for, by the module that does it (ADR-0038, ADR-0043).
const OWN_TYPES: PaymentType[] = ['INITIAL', 'RENEWAL', 'CARD_VERIFICATION'];

const historyOf = (userId: string): Prisma.PaymentWhereInput => ({
  userId,
  status: { in: HISTORY_STATUSES },
  type: { in: HISTORY_TYPES },
});

// The instants a year starts and ends at in Prague, where it is an hour ahead
// of UTC in winter.
const yearRange = (year: number): Prisma.DateTimeFilter => ({
  gte: new Date(`${year}-01-01T00:00:00+01:00`),
  lt: new Date(`${year + 1}-01-01T00:00:00+01:00`),
});

/** A subscription the renewal job looks at, with its owner's account state. */
export type RenewalCandidate = Subscription & {
  userStatus: AccountStatus;
};

/** A cancelled subscription that may be due the "premium ends" notice. */
export type EndingNoticeCandidate = Pick<
  Subscription,
  'status' | 'cancelAtPeriodEnd' | 'currentPeriodEnd'
> & {
  userId: string;
  endingNoticeFor: Date | null;
  userStatus: AccountStatus;
};

/** A payment that went through but pays for nothing, to be returned. */
export type RefundDue = {
  paymentId: string;
  gatewayPaymentId: string;
  amount: number;
  currency: string;
};

/**
 * What deciding a payment did: APPLIED as the gateway said, REFUND_DUE when
 * it went through but `isPayable` no longer held (the caller refunds it),
 * ALREADY_DECIDED when someone decided it before.
 */
export type DecideResult = 'APPLIED' | 'REFUND_DUE' | 'ALREADY_DECIDED';

/**
 * How a card verification was decided: the card saved for the renewals, or
 * decided without saving one (declined, or the subscription no longer renews),
 * or decided before.
 */
export type CardVerificationResult =
  'CARD_SAVED' | 'NOT_SAVED' | 'ALREADY_DECIDED';

/** How the gateway decided a payment. */
export type PaymentDecision = {
  outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  gatewayPaymentId: string | null;
  // Set when a paid checkout saved a card for the renewals.
  paymentMethodId: string | null;
  // The card that paid or was refused, when the gateway says.
  cardLast4: string | null;
};

// ADR-0032: subscriptions and payments. The rules (which period a
// payment pays for, what is due) come from the domain through the service;
// here they are only applied, each decision in one transaction that holds the
// user's row, so two decisions for one user never interleave.
@Injectable()
export class SubscriptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findSubscription(userId: string): Promise<Subscription | null> {
    return this.prisma.subscription.findUnique({
      where: { userId },
      select: subscriptionSelect,
    });
  }

  /** A page of the decided payments of the user, the newest first. */
  async listPayments(
    userId: string,
    { kind, year }: PaymentFilter,
    { limit, offset }: { limit: number; offset: number },
  ): Promise<PaymentPage> {
    const where: Prisma.PaymentWhereInput = {
      ...historyOf(userId),
      ...(kind ? { type: { in: [...TYPES_OF_KIND[kind]] } } : {}),
      ...(year ? { decidedAt: yearRange(year) } : {}),
    };
    const [items, total, years] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        select: paymentSelect,
        orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.payment.count({ where }),
      this.listPaymentYears(userId),
    ]);
    return { items, total, years };
  }

  // Prisma cannot group by a part of a date.
  private async listPaymentYears(userId: string): Promise<number[]> {
    const rows = await this.prisma.$queryRaw<{ year: number }[]>`
      SELECT DISTINCT EXTRACT(YEAR FROM
        "decidedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${PAYMENTS_TIME_ZONE})::int AS "year"
      FROM "payment"
      WHERE "userId" = ${userId}
        AND "status"::text IN (${Prisma.join(HISTORY_STATUSES)})
        AND "type"::text IN (${Prisma.join(HISTORY_TYPES)})
      ORDER BY "year" DESC`;
    return rows.map(({ year }) => year);
  }

  /** One of the payments of `listPayments`; null for anyone else's. */
  findHistoryPayment(userId: string, id: string): Promise<Payment | null> {
    return this.prisma.payment.findFirst({
      where: { ...historyOf(userId), id },
      select: paymentSelect,
    });
  }

  /** Whose name and language the confirmation of a payment carries. */
  async findPayer(userId: string): Promise<ReceiptPayer | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, preferredLanguage: true },
    });
    return (
      user && {
        name: user.name,
        email: user.email,
        language: user.preferredLanguage,
      }
    );
  }

  async findAccountStatus(userId: string): Promise<AccountStatus | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });
    return user?.status ?? null;
  }

  // A payment of premium or of a card check. One for topping an event
  // is decided by the event module and does not exist here.
  findPayment(id: string): Promise<Payment | null> {
    return this.prisma.payment.findFirst({
      where: { id, type: { in: OWN_TYPES } },
      select: paymentSelect,
    });
  }

  createPendingPayment(data: {
    userId: string;
    type: PaymentType;
    amount: number;
    currency: string;
  }): Promise<Payment> {
    return this.prisma.payment.create({
      data: { ...data, status: 'PENDING' },
      select: paymentSelect,
    });
  }

  async setCheckoutId(paymentId: string, checkoutId: string): Promise<void> {
    await this.prisma.payment.update({
      where: { id: paymentId },
      data: { gatewayCheckoutId: checkoutId },
    });
  }

  /**
   * Decides a pending payment, once. A paid one moves the subscription to
   * the period `periodFor` gives for the subscription as it is now, if
   * `isPayable` still holds for it then: a second checkout paid in another
   * tab, or a renewal the user cancelled while it was being charged, is
   * marked for refund instead. `expireOnFailure` ends the renewals of a
   * subscription whose renewal failed.
   */
  decidePayment(data: {
    paymentId: string;
    userId: string;
    decision: PaymentDecision;
    isPayable: (subscription: Subscription | null) => boolean;
    periodFor: (subscription: Subscription | null) => PaidPeriod;
    expireOnFailure: boolean;
    now: Date;
  }): Promise<DecideResult> {
    const { paymentId, userId, decision, now } = data;
    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      if (decision.outcome !== 'SUCCEEDED') {
        const { count } = await tx.payment.updateMany({
          where: { id: paymentId, userId, status: 'PENDING' },
          data: {
            status: decision.outcome,
            gatewayPaymentId: decision.gatewayPaymentId,
            cardLast4: decision.cardLast4,
            decidedAt: now,
          },
        });
        if (count === 0) return 'ALREADY_DECIDED';
        if (decision.outcome === 'FAILED' && data.expireOnFailure) {
          await tx.subscription.updateMany({
            where: { userId, status: 'ACTIVE' },
            data: { status: 'EXPIRED' },
          });
        }
        return 'APPLIED';
      }

      const subscription = await tx.subscription.findUnique({
        where: { userId },
        select: subscriptionSelect,
      });
      if (!data.isPayable(subscription)) {
        const { count } = await tx.payment.updateMany({
          where: { id: paymentId, userId, status: 'PENDING' },
          data: {
            status: 'REFUND_PENDING',
            gatewayPaymentId: decision.gatewayPaymentId,
            cardLast4: decision.cardLast4,
            decidedAt: now,
          },
        });
        return count === 0 ? 'ALREADY_DECIDED' : 'REFUND_DUE';
      }
      const period = data.periodFor(subscription);
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, userId, status: 'PENDING' },
        data: {
          status: 'SUCCEEDED',
          gatewayPaymentId: decision.gatewayPaymentId,
          cardLast4: decision.cardLast4,
          periodStart: period.start,
          periodEnd: period.end,
          decidedAt: now,
        },
      });
      if (count === 0) return 'ALREADY_DECIDED';
      const fields = {
        status: 'ACTIVE' as const,
        currentPeriodStart: period.currentPeriodStart,
        currentPeriodEnd: period.end,
        cancelAtPeriodEnd: false,
        ...(decision.paymentMethodId
          ? {
              paymentMethodId: decision.paymentMethodId,
              paymentMethodLast4: decision.cardLast4,
            }
          : {}),
      };
      await tx.subscription.upsert({
        where: { userId },
        create: { userId, ...fields },
        update: fields,
      });
      return 'APPLIED';
    });
  }

  /**
   * Decides a pending card verification, once. A verified card becomes the
   * one the renewals are charged to, if the subscription still renews, and
   * the 1 Kč waits for its refund either way.
   */
  decideCardVerification(data: {
    paymentId: string;
    userId: string;
    decision: PaymentDecision;
    now: Date;
  }): Promise<CardVerificationResult> {
    const { paymentId, userId, decision, now } = data;
    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      const verified =
        decision.outcome === 'SUCCEEDED' && decision.paymentMethodId !== null;
      const { count } = await tx.payment.updateMany({
        where: {
          id: paymentId,
          userId,
          type: 'CARD_VERIFICATION',
          status: 'PENDING',
        },
        data: {
          status: verified
            ? 'REFUND_PENDING'
            : decision.outcome === 'CANCELLED'
              ? 'CANCELLED'
              : 'FAILED',
          gatewayPaymentId: decision.gatewayPaymentId,
          decidedAt: now,
        },
      });
      if (count === 0) return 'ALREADY_DECIDED';
      if (!verified) return 'NOT_SAVED';
      const saved = await tx.subscription.updateMany({
        where: { userId, status: 'ACTIVE' },
        data: {
          paymentMethodId: decision.paymentMethodId,
          paymentMethodLast4: decision.cardLast4,
        },
      });
      return saved.count > 0 ? 'CARD_SAVED' : 'NOT_SAVED';
    });
  }

  /** The gateway took the refund. */
  async markRefunded(paymentId: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { id: paymentId, status: 'REFUND_PENDING' },
      data: { status: 'REFUNDED' },
    });
  }

  /**
   * Refunds still waiting since before `decidedBefore`, for the hourly job to
   * try again; newer ones may still be in the hands of whoever decided them.
   */
  async findRefundsDue(decidedBefore: Date): Promise<RefundDue[]> {
    const rows = await this.prisma.payment.findMany({
      where: {
        status: 'REFUND_PENDING',
        gatewayPaymentId: { not: null },
        decidedAt: { lt: decidedBefore },
      },
      select: {
        id: true,
        gatewayPaymentId: true,
        amount: true,
        currency: true,
      },
      orderBy: { decidedAt: 'asc' },
    });
    return rows.map((row) => ({
      paymentId: row.id,
      gatewayPaymentId: row.gatewayPaymentId!,
      amount: row.amount,
      currency: row.currency,
    }));
  }

  /** Active subscriptions whose period ends by `until`, for the renewal job. */
  async findRenewalCandidates(until: Date): Promise<RenewalCandidate[]> {
    // Prisma reads the subscriptions and their users in two queries. Both need
    // one snapshot: an account deleted in between would leave a row without its
    // user and fail the whole round. A callback, because an array with a single
    // query runs without the isolation level.
    const rows = await this.prisma.$transaction(
      (tx) =>
        tx.subscription.findMany({
          where: { status: 'ACTIVE', currentPeriodEnd: { lte: until } },
          select: { ...subscriptionSelect, user: { select: { status: true } } },
          orderBy: { currentPeriodEnd: 'asc' },
        }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return rows.map(({ user, ...subscription }) => ({
      ...subscription,
      userStatus: user.status,
    }));
  }

  /**
   * Claims the renewal of the user's subscription: a pending RENEWAL payment,
   * made only while `isDue` holds for the subscription as it is now and no
   * other renewal is pending, so a period is never charged twice.
   */
  claimRenewal(data: {
    userId: string;
    amount: number;
    currency: string;
    isDue: (subscription: Subscription) => boolean;
  }): Promise<Payment | null> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, data.userId);
      const subscription = await tx.subscription.findUnique({
        where: { userId: data.userId },
        select: subscriptionSelect,
      });
      if (!subscription || !data.isDue(subscription)) return null;
      const pending = await tx.payment.count({
        where: { userId: data.userId, type: 'RENEWAL', status: 'PENDING' },
      });
      if (pending > 0) return null;
      return tx.payment.create({
        data: {
          userId: data.userId,
          type: 'RENEWAL',
          status: 'PENDING',
          amount: data.amount,
          currency: data.currency,
        },
        select: paymentSelect,
      });
    });
  }

  /** ADR-0041: when the user last closed the offer of premium. */
  async findTeaserDismissal(userId: string): Promise<Date | null> {
    const row = await this.prisma.premiumTeaserDismissal.findUnique({
      where: { userId },
      select: { dismissedAt: true },
    });
    return row?.dismissedAt ?? null;
  }

  /** The user closed the offer now; a later close moves it on. */
  async saveTeaserDismissal(userId: string, at: Date): Promise<void> {
    await this.prisma.premiumTeaserDismissal.upsert({
      where: { userId },
      create: { userId, dismissedAt: at },
      update: { dismissedAt: at },
    });
  }

  /** ADR-0057: the introductions of premium features the user has closed. */
  async findSeenIntros(userId: string): Promise<PremiumIntro[]> {
    const rows = await this.prisma.premiumIntroSeen.findMany({
      where: { userId },
      select: { intro: true },
      orderBy: { intro: 'asc' },
    });
    return rows.map(({ intro }) => intro);
  }

  /** Closing it twice (two windows) keeps one row. */
  async saveIntroSeen(userId: string, intro: PremiumIntro): Promise<void> {
    await this.prisma.premiumIntroSeen.createMany({
      data: [{ userId, intro }],
      skipDuplicates: true,
    });
  }

  /**
   * Stops the renewals; the paid period still runs to its end. False when it
   * was not active, so this call ended nothing.
   */
  async expire(userId: string): Promise<boolean> {
    const { count } = await this.prisma.subscription.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'EXPIRED' },
    });
    return count > 0;
  }

  /**
   * ADR-0042: the cancelled subscriptions whose premium ends within the
   * lead of the notice. Who of them is told is the service's to decide.
   */
  async findEndingNoticeCandidates(
    now: Date,
  ): Promise<EndingNoticeCandidate[]> {
    const rows = await this.prisma.subscription.findMany({
      where: {
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodEnd: {
          gt: now,
          lte: new Date(now.getTime() + ENDING_NOTICE_LEAD_MS),
        },
      },
      select: {
        userId: true,
        status: true,
        cancelAtPeriodEnd: true,
        currentPeriodEnd: true,
        endingNoticeFor: true,
        user: { select: { status: true } },
      },
    });
    return rows.map(({ user, ...row }) => ({
      ...row,
      userStatus: user.status,
    }));
  }

  /**
   * ADR-0042: marks the notice for this period end as sent. The write
   * holds only while the subscription is as it was read and not marked yet,
   * so of two passes only one gets true, and only that one tells.
   */
  async claimEndingNotice(
    userId: string,
    currentPeriodEnd: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.subscription.updateMany({
      where: {
        userId,
        status: 'ACTIVE',
        cancelAtPeriodEnd: true,
        currentPeriodEnd,
        OR: [
          { endingNoticeFor: null },
          { endingNoticeFor: { not: currentPeriodEnd } },
        ],
      },
      data: { endingNoticeFor: currentPeriodEnd },
    });
    return count > 0;
  }

  /** False when the subscription was not active. */
  async setCancelAtPeriodEnd(
    userId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<boolean> {
    const { count } = await this.prisma.subscription.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { cancelAtPeriodEnd },
    });
    return count > 0;
  }

  // The user's row always exists, unlike their first subscription, so it is
  // what two decisions for one user queue on.
  private async lockUser(tx: Tx, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
  }
}
