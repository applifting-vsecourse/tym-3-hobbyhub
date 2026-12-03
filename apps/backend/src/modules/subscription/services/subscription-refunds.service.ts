import {
  RefundDue,
  SubscriptionRepository,
} from '@/modules/subscription/repositories/subscription.repository';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { Injectable, Logger } from '@nestjs/common';

/**
 * A refund left this long is taken as stuck and tried again; a newer one may
 * still be on its way from whoever decided the payment.
 */
export const REFUND_RETRY_AFTER_MS = 10 * 60 * 1000;

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// #297, ADR-0032: returns payments that went through but pay for nothing — a
// card verification, a second checkout for a period paid already, a renewal
// the user cancelled while it was charged. A payment waits as REFUND_PENDING
// until the gateway takes the refund; one the gateway refused is tried again
// by the hourly job, so no money is kept by mistake.
@Injectable()
export class SubscriptionRefundsService {
  private readonly logger = new Logger(SubscriptionRefundsService.name);

  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly gateway: PaymentGateway,
  ) {}

  /** Never throws: false when the gateway refused, for a later retry. */
  async refund(refund: RefundDue): Promise<boolean> {
    try {
      await this.gateway.refund({
        gatewayPaymentId: refund.gatewayPaymentId,
        amount: refund.amount,
        currency: refund.currency,
      });
      await this.repository.markRefunded(refund.paymentId);
      return true;
    } catch (error) {
      this.logger.error(
        `Refund of payment ${refund.paymentId} failed, will retry: ${errorMessageOf(error)}`,
      );
      return false;
    }
  }

  /** Tries again the refunds that waited longer than they should. */
  async retryStuck(now: Date): Promise<void> {
    const due = await this.repository.findRefundsDue(
      new Date(now.getTime() - REFUND_RETRY_AFTER_MS),
    );
    for (const refund of due) {
      await this.refund(refund);
    }
  }
}
