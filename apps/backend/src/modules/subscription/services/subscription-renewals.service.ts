import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  hasRunOut,
  isAccountClosed,
  isEndingNoticeDue,
  isRenewalDue,
  periodPaidAt,
  PREMIUM_CURRENCY,
  PREMIUM_MONTHLY_PRICE,
  RENEWAL_LEAD_MS,
} from '@/modules/subscription/domain/subscription';
import {
  RenewalCandidate,
  SubscriptionRepository,
} from '@/modules/subscription/repositories/subscription.repository';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * #297, ADR-0032 (ADR-0021): every hour, and on start, charges the next month
 * of the subscriptions that end within the hour, so premium never drops out
 * between two periods. A failed charge ends the renewals; premium still runs
 * to the end of what was paid. Cancelled subscriptions that ran out, and
 * those of blocked or deleted accounts, stop renewing. A renewal the user
 * cancelled while it was charged is refunded; refunds the gateway refused
 * before are tried again. One backend instance runs it; two passes never
 * overlap.
 */
@Injectable()
export class SubscriptionRenewalsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SubscriptionRenewalsService.name);
  private running = false;

  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: PaymentGateway,
    private readonly refunds: SubscriptionRefundsService,
    private readonly notifications: NotificationsService,
  ) {}

  onApplicationBootstrap(): void {
    void this.tick();
  }

  // Its own method without parameters: cron calls it with an argument of its
  // own, which `tick` would take for `now`.
  @Cron(CronExpression.EVERY_HOUR, { name: 'subscription-renewals' })
  async onSchedule(): Promise<void> {
    await this.tick();
  }

  // One pass. Public so the tests drive it; never throws, the next pass
  // simply tries again.
  async tick(now: Date = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const candidates = await this.repository.findRenewalCandidates(
        new Date(now.getTime() + RENEWAL_LEAD_MS),
      );
      for (const candidate of candidates) {
        try {
          await this.handle(candidate, now);
        } catch (error) {
          this.logger.error(
            `Renewal of ${candidate.userId} failed: ${errorMessageOf(error)}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Subscription renewal pass failed: ${errorMessageOf(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
    try {
      await this.noticeEndings(now);
    } catch (error) {
      this.logger.error(
        `Telling of ending premium failed: ${errorMessageOf(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
    try {
      await this.refunds.retryStuck(now);
    } catch (error) {
      this.logger.error(
        `Retrying refunds failed: ${errorMessageOf(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }

  // #309, ADR-0042: premium of a cancelled subscription ends within days;
  // each owner is told once per period. A closed account hears nothing. The
  // notice is marked before it is written: told at most once, never twice.
  private async noticeEndings(now: Date): Promise<void> {
    const candidates = await this.repository.findEndingNoticeCandidates(now);
    for (const ending of candidates) {
      if (
        isAccountClosed(ending.userStatus) ||
        !isEndingNoticeDue(ending, now)
      ) {
        continue;
      }
      const claimed = await this.repository.claimEndingNotice(
        ending.userId,
        ending.currentPeriodEnd,
      );
      if (!claimed) continue;
      await this.notifications.notifyPremium({
        type: 'PREMIUM_ENDING',
        owner: { id: ending.userId },
        premiumUntil: ending.currentPeriodEnd,
      });
    }
  }

  private async handle(candidate: RenewalCandidate, now: Date): Promise<void> {
    // A closed account hears nothing; a cancelled one that ran out was told
    // before it ended (PREMIUM_ENDING).
    if (isAccountClosed(candidate.userStatus) || hasRunOut(candidate, now)) {
      await this.repository.expire(candidate.userId);
      return;
    }
    if (!isRenewalDue(candidate, now)) return;
    if (!candidate.paymentMethodId) {
      // Nothing to charge: the renewal fails, told once, by whoever ended it.
      if (await this.repository.expire(candidate.userId)) {
        await this.notifications.notifyPremium({
          type: 'PREMIUM_RENEWAL_FAILED',
          owner: { id: candidate.userId },
          premiumUntil: candidate.currentPeriodEnd,
        });
      }
      return;
    }

    // Claimed before it is charged, so no period is charged twice.
    const payment = await this.repository.claimRenewal({
      userId: candidate.userId,
      amount: PREMIUM_MONTHLY_PRICE,
      currency: PREMIUM_CURRENCY,
      isDue: (subscription) => isRenewalDue(subscription, now),
    });
    if (!payment) return;

    const charge = await this.gateway
      .chargeSaved({
        reference: payment.id,
        paymentMethodId: candidate.paymentMethodId,
        amount: payment.amount,
        currency: payment.currency,
      })
      .catch((error: unknown) => {
        // No retry (ADR-0032): an unreachable gateway fails the renewal too,
        // or the pending payment would block every later one.
        this.logger.error(
          `Charging ${candidate.userId} failed: ${errorMessageOf(error)}`,
        );
        return { outcome: 'FAILED' as const, gatewayPaymentId: null };
      });
    const decided = await this.repository.decidePayment({
      paymentId: payment.id,
      userId: candidate.userId,
      decision: {
        outcome: charge.outcome,
        gatewayPaymentId: charge.gatewayPaymentId,
        paymentMethodId: null,
        cardLast4: null,
      },
      // Cancelled while it was charged: the cancellation stands, the money
      // goes back.
      isPayable: (subscription) =>
        subscription !== null && isRenewalDue(subscription, now),
      periodFor: (subscription) => periodPaidAt(subscription, now),
      expireOnFailure: true,
      now,
    });
    if (decided === 'REFUND_DUE' && charge.gatewayPaymentId) {
      await this.refunds.refund({
        paymentId: payment.id,
        gatewayPaymentId: charge.gatewayPaymentId,
        amount: payment.amount,
        currency: payment.currency,
      });
    }
    // #309: told only by the pass that decided it.
    if (decided === 'APPLIED') {
      if (charge.outcome === 'SUCCEEDED') {
        // The period the decision wrote: no read that could fail after the
        // money was taken (review of #341).
        await this.notifications.notifyPremium({
          type: 'PREMIUM_RENEWED',
          owner: { id: candidate.userId },
          premiumUntil: periodPaidAt(candidate, now).end,
        });
      } else {
        await this.notifications.notifyPremium({
          type: 'PREMIUM_RENEWAL_FAILED',
          owner: { id: candidate.userId },
          premiumUntil: candidate.currentPeriodEnd,
        });
      }
    }
    this.logger.log(
      `Renewal of ${candidate.userId}: ${
        decided === 'REFUND_DUE' ? 'REFUNDED' : charge.outcome
      }`,
    );
  }
}
