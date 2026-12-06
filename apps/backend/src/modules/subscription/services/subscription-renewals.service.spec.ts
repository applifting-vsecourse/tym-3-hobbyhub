import { addMonth, Payment } from '@/modules/subscription/domain/subscription';
import {
  RenewalCandidate,
  SubscriptionRepository,
} from '@/modules/subscription/repositories/subscription.repository';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { mock, MockProxy } from 'jest-mock-extended';
import { SubscriptionRefundsService } from './subscription-refunds.service';
import { SubscriptionRenewalsService } from './subscription-renewals.service';

// #297, ADR-0032: the hourly renewals.

const NOW = new Date('2030-01-15T12:00:00Z');
const MINUTE = 60 * 1000;
const later = (ms: number): Date => new Date(NOW.getTime() + ms);

const candidate = (
  extra: Partial<RenewalCandidate> = {},
): RenewalCandidate => ({
  userId: 'u1',
  status: 'ACTIVE',
  currentPeriodStart: later(-30 * 24 * 60 * MINUTE),
  currentPeriodEnd: later(30 * MINUTE),
  cancelAtPeriodEnd: false,
  paymentMethodId: 'mock_pm_ok_1',
  paymentMethodLast4: '4242',
  userStatus: 'ACTIVE',
  ...extra,
});

const claimed: Payment = {
  id: 'pay9',
  userId: 'u1',
  type: 'RENEWAL',
  status: 'PENDING',
  amount: 9900,
  currency: 'CZK',
  periodStart: null,
  periodEnd: null,
  createdAt: NOW,
  decidedAt: null,
  event: null,
};

describe('SubscriptionRenewalsService', () => {
  const setup = (
    candidates: RenewalCandidate[],
  ): {
    repository: MockProxy<SubscriptionRepository>;
    gateway: MockProxy<PaymentGateway>;
    refunds: MockProxy<SubscriptionRefundsService>;
    service: SubscriptionRenewalsService;
  } => {
    const repository = mock<SubscriptionRepository>();
    repository.findRenewalCandidates.mockResolvedValue(candidates);
    repository.claimRenewal.mockResolvedValue(claimed);
    repository.decidePayment.mockResolvedValue('APPLIED');
    const gateway = mock<PaymentGateway>();
    gateway.chargeSaved.mockResolvedValue({
      outcome: 'SUCCEEDED',
      gatewayPaymentId: 'pi9',
    });
    const refunds = mock<SubscriptionRefundsService>();
    return {
      repository,
      gateway,
      refunds,
      service: new SubscriptionRenewalsService(repository, gateway, refunds),
    };
  };

  it('looks an hour ahead', async () => {
    const { service, repository } = setup([]);

    await service.tick(NOW);
    expect(repository.findRenewalCandidates).toHaveBeenCalledWith(
      later(60 * MINUTE),
    );
  });

  it('charges the saved card and extends the period from its end', async () => {
    const due = candidate();
    const { service, repository, gateway } = setup([due]);

    await service.tick(NOW);

    expect(gateway.chargeSaved).toHaveBeenCalledWith({
      reference: 'pay9',
      paymentMethodId: 'mock_pm_ok_1',
      amount: 9900,
      currency: 'CZK',
    });
    const call = repository.decidePayment.mock.calls[0][0];
    expect(call).toMatchObject({
      paymentId: 'pay9',
      decision: { outcome: 'SUCCEEDED', gatewayPaymentId: 'pi9' },
      expireOnFailure: true,
    });
    expect(call.periodFor(due)).toEqual({
      start: due.currentPeriodEnd,
      end: addMonth(due.currentPeriodEnd),
      currentPeriodStart: due.currentPeriodStart,
    });
  });

  it('pays only while the renewal is still due', async () => {
    const due = candidate();
    const { service, repository } = setup([due]);

    await service.tick(NOW);
    const { isPayable } = repository.decidePayment.mock.calls[0][0];
    expect(isPayable(due)).toBe(true);
    expect(isPayable(null)).toBe(false);
    // Review #310: cancelled while the card was being charged.
    expect(isPayable({ ...due, cancelAtPeriodEnd: true })).toBe(false);
  });

  it('refunds a renewal cancelled while it was charged', async () => {
    const { service, repository, refunds } = setup([candidate()]);
    repository.decidePayment.mockResolvedValue('REFUND_DUE');

    await service.tick(NOW);
    expect(refunds.refund).toHaveBeenCalledWith({
      paymentId: 'pay9',
      gatewayPaymentId: 'pi9',
      amount: 9900,
      currency: 'CZK',
    });
  });

  it('tries the stuck refunds again on every pass', async () => {
    const { service, refunds } = setup([]);

    await service.tick(NOW);
    expect(refunds.retryStuck).toHaveBeenCalledWith(NOW);
  });

  it('records a declined renewal, which ends the renewals', async () => {
    const { service, repository, gateway, refunds } = setup([candidate()]);
    gateway.chargeSaved.mockResolvedValue({
      outcome: 'FAILED',
      gatewayPaymentId: 'pi9',
    });

    await service.tick(NOW);
    expect(repository.decidePayment.mock.calls[0][0]).toMatchObject({
      decision: { outcome: 'FAILED' },
      expireOnFailure: true,
    });
    expect(refunds.refund).not.toHaveBeenCalled();
  });

  it('fails the renewal when the gateway cannot be reached', async () => {
    const { service, repository, gateway } = setup([candidate()]);
    gateway.chargeSaved.mockRejectedValue(new Error('timeout'));

    await service.tick(NOW);
    expect(repository.decidePayment.mock.calls[0][0].decision.outcome).toBe(
      'FAILED',
    );
  });

  it('charges nothing when another pass claimed the renewal', async () => {
    const { service, repository, gateway } = setup([candidate()]);
    repository.claimRenewal.mockResolvedValue(null);

    await service.tick(NOW);
    expect(gateway.chargeSaved).not.toHaveBeenCalled();
    expect(repository.decidePayment).not.toHaveBeenCalled();
  });

  it('ends a cancelled subscription once its period is over', async () => {
    const { service, repository, gateway } = setup([
      candidate({ cancelAtPeriodEnd: true, currentPeriodEnd: later(-MINUTE) }),
    ]);

    await service.tick(NOW);
    expect(repository.expire).toHaveBeenCalledWith('u1');
    expect(gateway.chargeSaved).not.toHaveBeenCalled();
  });

  it('leaves a cancelled subscription alone until then', async () => {
    const { service, repository, gateway } = setup([
      candidate({ cancelAtPeriodEnd: true }),
    ]);

    await service.tick(NOW);
    expect(repository.expire).not.toHaveBeenCalled();
    expect(gateway.chargeSaved).not.toHaveBeenCalled();
  });

  it.each([['BLOCKED' as const], ['DELETED' as const]])(
    'charges no %s account, it stops renewing',
    async (userStatus) => {
      const { service, repository, gateway } = setup([
        candidate({ userStatus }),
      ]);

      await service.tick(NOW);
      expect(repository.expire).toHaveBeenCalledWith('u1');
      expect(gateway.chargeSaved).not.toHaveBeenCalled();
    },
  );

  it('ends a subscription without a saved card', async () => {
    const { service, repository, gateway } = setup([
      candidate({ paymentMethodId: null }),
    ]);

    await service.tick(NOW);
    expect(repository.expire).toHaveBeenCalledWith('u1');
    expect(gateway.chargeSaved).not.toHaveBeenCalled();
  });

  it('goes on with the others when one fails, and never throws', async () => {
    const { service, repository } = setup([
      candidate({ userId: 'u1' }),
      candidate({ userId: 'u2' }),
    ]);
    repository.claimRenewal
      .mockRejectedValueOnce(new Error('db'))
      .mockResolvedValueOnce({ ...claimed, userId: 'u2' });

    await expect(service.tick(NOW)).resolves.toBeUndefined();
    expect(repository.decidePayment).toHaveBeenCalledTimes(1);
    expect(repository.decidePayment.mock.calls[0][0].userId).toBe('u2');
  });
});
