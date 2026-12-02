import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { mock, MockProxy } from 'jest-mock-extended';
import {
  REFUND_RETRY_AFTER_MS,
  SubscriptionRefundsService,
} from './subscription-refunds.service';

// #297, ADR-0032, review #310: a refused refund waits and is tried again.

const NOW = new Date('2030-01-15T12:00:00Z');
const due = {
  paymentId: 'pay1',
  gatewayPaymentId: 'pi1',
  amount: 9900,
  currency: 'CZK',
};

describe('SubscriptionRefundsService', () => {
  const setup = (): {
    repository: MockProxy<SubscriptionRepository>;
    gateway: MockProxy<PaymentGateway>;
    service: SubscriptionRefundsService;
  } => {
    const repository = mock<SubscriptionRepository>();
    const gateway = mock<PaymentGateway>();
    gateway.refund.mockResolvedValue();
    return {
      repository,
      gateway,
      service: new SubscriptionRefundsService(repository, gateway),
    };
  };

  it('returns the money and marks the payment refunded', async () => {
    const { service, repository, gateway } = setup();

    await expect(service.refund(due)).resolves.toBe(true);
    expect(gateway.refund).toHaveBeenCalledWith({
      gatewayPaymentId: 'pi1',
      amount: 9900,
      currency: 'CZK',
    });
    expect(repository.markRefunded).toHaveBeenCalledWith('pay1');
  });

  it('leaves a refused refund pending, without throwing', async () => {
    const { service, repository, gateway } = setup();
    gateway.refund.mockRejectedValue(new Error('gateway down'));

    await expect(service.refund(due)).resolves.toBe(false);
    expect(repository.markRefunded).not.toHaveBeenCalled();
  });

  it('tries again the refunds that waited too long', async () => {
    const { service, repository, gateway } = setup();
    repository.findRefundsDue.mockResolvedValue([
      due,
      { ...due, paymentId: 'pay2', gatewayPaymentId: 'pi2' },
    ]);

    await service.retryStuck(NOW);
    expect(repository.findRefundsDue).toHaveBeenCalledWith(
      new Date(NOW.getTime() - REFUND_RETRY_AFTER_MS),
    );
    expect(gateway.refund).toHaveBeenCalledTimes(2);
    expect(repository.markRefunded).toHaveBeenCalledWith('pay2');
  });
});
