import {
  PaymentFilter,
  PaymentPage,
  receiptViolations,
} from '@/modules/subscription/domain/payment-history';
import { receiptOf } from '@/modules/subscription/domain/payment-receipt';
import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { PaymentReceiptRenderer } from '@/modules/subscription/services/payment-receipt.renderer';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';

export type ReceiptFile = { fileName: string; content: Buffer };

// ADR-0058: looking back at what the person paid. Deciding payments is
// `SubscriptionsService`.
@Injectable()
export class PaymentsService {
  constructor(
    private readonly repository: SubscriptionRepository,
    private readonly renderer: PaymentReceiptRenderer,
  ) {}

  getMine(
    user: Identity,
    filter: PaymentFilter,
    page: { limit: number; offset: number },
  ): Promise<PaymentPage> {
    return this.repository.listPayments(user.id, filter, page);
  }

  /** Someone else's payment does not exist for the person asking. */
  async getReceipt(user: Identity, paymentId: string): Promise<ReceiptFile> {
    const [payment, payer] = await Promise.all([
      this.repository.findHistoryPayment(user.id, paymentId),
      this.repository.findPayer(user.id),
    ]);
    if (!payment || !payer) throw new NotFoundException('Payment not found');
    const violations = receiptViolations(payment);
    if (violations.length > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, violations, {
        message: 'Only a payment that went through has a confirmation',
      });
    }
    const receipt = receiptOf(payment, payer);
    return {
      fileName: receipt.fileName,
      content: await this.renderer.render(receipt),
    };
  }
}
