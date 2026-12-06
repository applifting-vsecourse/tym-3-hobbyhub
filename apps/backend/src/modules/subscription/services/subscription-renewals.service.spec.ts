import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { addMonth, Payment } from '@/modules/subscription/domain/subscription';
import {
  EndingNoticeCandidate,
  RenewalCandidate,
  SubscriptionRepository,
} from '@/modules/subscription/repositories/subscription.repository';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { mock, MockProxy } from 'jest-mock-extended';
import { SubscriptionRefundsService } from './subscription-refunds.service';
import { SubscriptionRenewalsService } from './subscription-renewals.service';

// #297, ADR-0032: the hourly renewals; #309, ADR-0042: what the owner hears.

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

const ending = (
  extra: Partial<EndingNoticeCandidate> = {},
): EndingNoticeCandidate => ({
  userId: 'u3',
  status: 'ACTIVE',
  cancelAtPeriodEnd: true,
  currentPeriodEnd: later(2 * 24 * 60 * MINUTE),
  endingNoticeFor: null,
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
    notifications: MockProxy<NotificationsService>;
    service: SubscriptionRenewalsService;
  } => {
    const repository = mock<SubscriptionRepository>();
    repository.findRenewalCandidates.mockResolvedValue(candidates);
    repository.expire.mockResolvedValue(true);
    repository.findEndingNoticeCandidates.mockResolvedValue([]);
    repository.claimEndingNotice.mockResolvedValue(true);
    repository.claimRenewal.mockResolvedValue(claimed);
    repository.decidePayment.mockResolvedValue('APPLIED');
    const gateway = mock<PaymentGateway>();
    gateway.chargeSaved.mockResolvedValue({
      outcome: 'SUCCEEDED',
      gatewayPaymentId: 'pi9',
    });
    const refunds = mock<SubscriptionRefundsService>();
    const notifications = mock<NotificationsService>();
    return {
      repository,
      gateway,
      refunds,
      notifications,
      service: new SubscriptionRenewalsService(
        repository,
        gateway,
        refunds,
        notifications,
      ),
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

  describe('telling the owner (#309)', () => {
    it('confirms a renewal, with the new end of premium', async () => {
      const { service, notifications } = setup([candidate()]);

      await service.tick(NOW);
      expect(notifications.notifyPremium).toHaveBeenCalledWith({
        type: 'PREMIUM_RENEWED',
        owner: { id: 'u1' },
        premiumUntil: addMonth(later(30 * MINUTE)),
      });
    });

    it('tells of a declined renewal, and until when premium runs', async () => {
      const { service, gateway, notifications } = setup([candidate()]);
      gateway.chargeSaved.mockResolvedValue({
        outcome: 'FAILED',
        gatewayPaymentId: 'pi9',
      });

      await service.tick(NOW);
      expect(notifications.notifyPremium).toHaveBeenCalledWith({
        type: 'PREMIUM_RENEWAL_FAILED',
        owner: { id: 'u1' },
        premiumUntil: later(30 * MINUTE),
      });
    });

    it('tells nothing when another pass decided it, nor of a refund', async () => {
      const first = setup([candidate()]);
      first.repository.decidePayment.mockResolvedValue('ALREADY_DECIDED');
      await first.service.tick(NOW);
      expect(first.notifications.notifyPremium).not.toHaveBeenCalled();

      const second = setup([candidate()]);
      second.repository.decidePayment.mockResolvedValue('REFUND_DUE');
      await second.service.tick(NOW);
      expect(second.notifications.notifyPremium).not.toHaveBeenCalled();
    });

    it('tells of a renewal without a card once, by the pass that ended it', async () => {
      const { service, repository, notifications } = setup([
        candidate({ paymentMethodId: null }),
      ]);

      await service.tick(NOW);
      expect(notifications.notifyPremium).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'PREMIUM_RENEWAL_FAILED' }),
      );

      notifications.notifyPremium.mockClear();
      repository.expire.mockResolvedValue(false);
      await service.tick(NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });

    it('tells a closed account nothing, nor a cancelled one that ran out', async () => {
      const { service, notifications } = setup([
        candidate({ userStatus: 'BLOCKED' }),
        candidate({
          userId: 'u2',
          cancelAtPeriodEnd: true,
          currentPeriodEnd: later(-MINUTE),
        }),
      ]);

      await service.tick(NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });

    it('tells the owners whose cancelled premium ends within days', async () => {
      const { service, repository, notifications } = setup([]);
      const end = later(2 * 24 * 60 * MINUTE);
      repository.findEndingNoticeCandidates.mockResolvedValue([
        ending({ userId: 'u3', currentPeriodEnd: end }),
      ]);

      await service.tick(NOW);
      expect(repository.findEndingNoticeCandidates).toHaveBeenCalledWith(NOW);
      expect(repository.claimEndingNotice).toHaveBeenCalledWith('u3', end);
      expect(notifications.notifyPremium).toHaveBeenCalledWith({
        type: 'PREMIUM_ENDING',
        owner: { id: 'u3' },
        premiumUntil: end,
      });
    });

    // Review of #341: the service, not the repository, decides who is told.
    it('tells no closed account, and nobody told already for this end', async () => {
      const { service, repository, notifications } = setup([]);
      const end = later(2 * 24 * 60 * MINUTE);
      repository.findEndingNoticeCandidates.mockResolvedValue([
        ending({ userId: 'u3', currentPeriodEnd: end, userStatus: 'BLOCKED' }),
        ending({ userId: 'u4', currentPeriodEnd: end, endingNoticeFor: end }),
      ]);

      await service.tick(NOW);
      expect(repository.claimEndingNotice).not.toHaveBeenCalled();
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });

    it('tells nobody whom another pass claimed first', async () => {
      const { service, repository, notifications } = setup([]);
      repository.findEndingNoticeCandidates.mockResolvedValue([
        ending({ userId: 'u3' }),
      ]);
      repository.claimEndingNotice.mockResolvedValue(false);

      await service.tick(NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });

    it('still retries the refunds when telling of endings fails', async () => {
      const { service, repository, refunds } = setup([]);
      repository.findEndingNoticeCandidates.mockRejectedValue(new Error('db'));

      await expect(service.tick(NOW)).resolves.toBeUndefined();
      expect(refunds.retryStuck).toHaveBeenCalledWith(NOW);
    });
  });
});
