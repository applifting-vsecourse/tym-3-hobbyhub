import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  PaidPeriod,
  Payment,
  PaymentStatus,
  PaymentType,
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
} as const;

// The history shows what was decided: a payment the user gave up on or never
// finished at the gateway is no part of it.
// A card verification is no payment for premium either.
const HISTORY_STATUSES: PaymentStatus[] = ['SUCCEEDED', 'FAILED'];
const HISTORY_TYPES: PaymentType[] = ['INITIAL', 'RENEWAL'];
const HISTORY_LIMIT = 100;

/** A subscription the renewal job looks at, with its owner's account state. */
export type RenewalCandidate = Subscription & {
  userStatus: 'ACTIVE' | 'RESTRICTED' | 'BLOCKED' | 'DELETED';
};

/** How the gateway decided a payment. */
export type PaymentDecision = {
  outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  gatewayPaymentId: string | null;
  // Set when a paid checkout saved a card for the renewals.
  paymentMethodId: string | null;
  cardLast4: string | null;
};

// #297, ADR-0032: subscriptions and payments. The rules (which period a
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

  /** The decided payments of the user, the newest first. */
  listPayments(userId: string): Promise<Payment[]> {
    return this.prisma.payment.findMany({
      where: {
        userId,
        status: { in: HISTORY_STATUSES },
        type: { in: HISTORY_TYPES },
      },
      select: paymentSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: HISTORY_LIMIT,
    });
  }

  findPayment(id: string): Promise<Payment | null> {
    return this.prisma.payment.findUnique({
      where: { id },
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
   * Decides a pending payment, once: false when it was decided already. A
   * paid one moves the subscription to the period `periodFor` gives for the
   * subscription as it is now; `expireOnFailure` ends the renewals of a
   * subscription whose renewal failed.
   */
  decidePayment(data: {
    paymentId: string;
    userId: string;
    decision: PaymentDecision;
    periodFor: (subscription: Subscription | null) => PaidPeriod;
    expireOnFailure: boolean;
    now: Date;
  }): Promise<boolean> {
    const { paymentId, userId, decision, now } = data;
    return this.prisma.$transaction(async (tx) => {
      await this.lockUser(tx, userId);
      if (decision.outcome !== 'SUCCEEDED') {
        const { count } = await tx.payment.updateMany({
          where: { id: paymentId, userId, status: 'PENDING' },
          data: {
            status: decision.outcome,
            gatewayPaymentId: decision.gatewayPaymentId,
            decidedAt: now,
          },
        });
        if (count === 0) return false;
        if (decision.outcome === 'FAILED' && data.expireOnFailure) {
          await tx.subscription.updateMany({
            where: { userId, status: 'ACTIVE' },
            data: { status: 'EXPIRED' },
          });
        }
        return true;
      }

      const subscription = await tx.subscription.findUnique({
        where: { userId },
        select: subscriptionSelect,
      });
      const period = data.periodFor(subscription);
      const { count } = await tx.payment.updateMany({
        where: { id: paymentId, userId, status: 'PENDING' },
        data: {
          status: 'SUCCEEDED',
          gatewayPaymentId: decision.gatewayPaymentId,
          periodStart: period.start,
          periodEnd: period.end,
          decidedAt: now,
        },
      });
      if (count === 0) return false;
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
      return true;
    });
  }

  /**
   * Decides a pending card verification, once: false when it was decided
   * already. A verified card was refunded and becomes the one the renewals
   * are charged to, if the subscription still renews.
   */
  decideCardVerification(data: {
    paymentId: string;
    userId: string;
    decision: PaymentDecision;
    now: Date;
  }): Promise<boolean> {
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
            ? 'REFUNDED'
            : decision.outcome === 'CANCELLED'
              ? 'CANCELLED'
              : 'FAILED',
          gatewayPaymentId: decision.gatewayPaymentId,
          decidedAt: now,
        },
      });
      if (count === 0) return false;
      if (verified) {
        await tx.subscription.updateMany({
          where: { userId, status: 'ACTIVE' },
          data: {
            paymentMethodId: decision.paymentMethodId,
            paymentMethodLast4: decision.cardLast4,
          },
        });
      }
      return true;
    });
  }

  /** Active subscriptions whose period ends by `until`, for the renewal job. */
  async findRenewalCandidates(until: Date): Promise<RenewalCandidate[]> {
    const rows = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', currentPeriodEnd: { lte: until } },
      select: { ...subscriptionSelect, user: { select: { status: true } } },
      orderBy: { currentPeriodEnd: 'asc' },
    });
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

  /** Stops the renewals; the paid period still runs to its end. */
  async expire(userId: string): Promise<void> {
    await this.prisma.subscription.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'EXPIRED' },
    });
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
