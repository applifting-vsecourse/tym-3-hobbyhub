import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  addMonth,
  Payment,
  Subscription,
} from '@/modules/subscription/domain/subscription';
import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import {
  CheckoutResult,
  PaymentGateway,
} from '@/shared/payment-gateway/payment-gateway';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { SubscriptionRefundsService } from './subscription-refunds.service';
import { SubscriptionsService } from './subscriptions.service';

// ADR-0032, ADR-0042: what the owner hears.

const NOW = new Date('2030-01-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const later = (ms: number): Date => new Date(NOW.getTime() + ms);
const user = new Identity('u1', 'jana@example.com', 'Jana', true);
const config = { frontendUrl: 'http://front.test' } as Config;

const subscription = (extra: Partial<Subscription> = {}): Subscription => ({
  userId: 'u1',
  status: 'ACTIVE',
  currentPeriodStart: later(-10 * DAY),
  currentPeriodEnd: later(20 * DAY),
  cancelAtPeriodEnd: false,
  paymentMethodId: 'mock_pm_ok_1',
  paymentMethodLast4: '4242',
  ...extra,
});

const pending: Payment = {
  id: 'pay1',
  userId: 'u1',
  type: 'INITIAL',
  status: 'PENDING',
  amount: 9900,
  currency: 'CZK',
  periodStart: null,
  periodEnd: null,
  createdAt: NOW,
  decidedAt: null,
  cardLast4: null,
  event: null,
};

const result = (extra: Partial<CheckoutResult> = {}): CheckoutResult => ({
  checkoutId: 'cs1',
  reference: 'pay1',
  outcome: 'SUCCEEDED',
  gatewayPaymentId: 'pi1',
  paymentMethodId: 'mock_pm_ok_2',
  cardLast4: '0341',
  ...extra,
});

describe('SubscriptionsService', () => {
  const setup = (
    current: Subscription | null = null,
  ): {
    repository: MockProxy<SubscriptionRepository>;
    gateway: MockProxy<PaymentGateway>;
    refunds: MockProxy<SubscriptionRefundsService>;
    notifications: MockProxy<NotificationsService>;
    service: SubscriptionsService;
  } => {
    const repository = mock<SubscriptionRepository>();
    repository.findSubscription.mockResolvedValue(current);
    repository.createPendingPayment.mockResolvedValue(pending);
    repository.findPayment.mockResolvedValue(pending);
    repository.findAccountStatus.mockResolvedValue('ACTIVE');
    repository.decidePayment.mockResolvedValue('APPLIED');
    repository.decideCardVerification.mockResolvedValue('CARD_SAVED');
    repository.setCancelAtPeriodEnd.mockResolvedValue(true);
    repository.findTeaserDismissal.mockResolvedValue(null);
    repository.findSeenIntros.mockResolvedValue([]);
    const gateway = mock<PaymentGateway>();
    gateway.createCheckout.mockResolvedValue({
      checkoutId: 'cs1',
      redirectUrl: 'http://front.test/mock-gateway/checkout?session=s',
    });
    gateway.verifyCheckoutResult.mockResolvedValue(result());
    const refunds = mock<SubscriptionRefundsService>();
    refunds.refund.mockResolvedValue(true);
    const notifications = mock<NotificationsService>();
    return {
      repository,
      gateway,
      refunds,
      notifications,
      service: new SubscriptionsService(
        repository,
        gateway,
        refunds,
        config,
        notifications,
      ),
    };
  };

  describe('getMine', () => {
    it('says premium while the paid period runs, even cancelled', async () => {
      const { service } = setup(subscription({ cancelAtPeriodEnd: true }));
      await expect(service.getMine(user, NOW)).resolves.toMatchObject({
        isPremium: true,
      });
    });

    it('says no premium without a subscription or after the period', async () => {
      await expect(setup().service.getMine(user, NOW)).resolves.toEqual({
        isPremium: false,
        subscription: null,
        teaserHiddenUntil: null,
        seenIntros: [],
      });
      await expect(
        setup(subscription({ currentPeriodEnd: NOW })).service.getMine(
          user,
          NOW,
        ),
      ).resolves.toMatchObject({ isPremium: false });
    });
  });

  // ADR-0041: the card that offers premium, closed for a week.
  describe('dismissTeaser', () => {
    it('hides the offer for a week from now', async () => {
      const { repository, service } = setup();
      repository.findTeaserDismissal.mockResolvedValue(NOW);

      await expect(service.dismissTeaser(user, NOW)).resolves.toMatchObject({
        teaserHiddenUntil: later(7 * DAY),
      });
      expect(repository.saveTeaserDismissal).toHaveBeenCalledWith('u1', NOW);
    });

    it('shows the offer again once the week is over', async () => {
      const { repository, service } = setup();
      repository.findTeaserDismissal.mockResolvedValue(later(-7 * DAY));

      await expect(service.getMine(user, NOW)).resolves.toMatchObject({
        teaserHiddenUntil: null,
      });
    });
  });

  // ADR-0057: an introduction shows once, on every device.
  describe('markIntroSeen', () => {
    it('remembers it for the signed-in user and says which are seen', async () => {
      const { repository, service } = setup(subscription());
      repository.findSeenIntros.mockResolvedValue(['STATISTICS']);

      await expect(
        service.markIntroSeen(user, 'STATISTICS', NOW),
      ).resolves.toMatchObject({ isPremium: true, seenIntros: ['STATISTICS'] });
      expect(repository.saveIntroSeen).toHaveBeenCalledWith('u1', 'STATISTICS');
    });
  });

  describe('startCheckout', () => {
    it('makes a pending payment of 99 Kč and sends the user to the gateway', async () => {
      const { service, repository, gateway } = setup();

      await expect(service.startCheckout(user, NOW)).resolves.toEqual({
        redirectUrl: 'http://front.test/mock-gateway/checkout?session=s',
      });
      expect(repository.createPendingPayment).toHaveBeenCalledWith({
        userId: 'u1',
        type: 'INITIAL',
        amount: 9900,
        currency: 'CZK',
      });
      expect(gateway.createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          reference: 'pay1',
          amount: 9900,
          currency: 'CZK',
          returnUrl: 'http://front.test/premium',
          purpose: 'PREMIUM',
        }),
      );
      expect(repository.setCheckoutId).toHaveBeenCalledWith('pay1', 'cs1');
    });

    it('lets someone whose subscription expired buy again', async () => {
      const { service } = setup(
        subscription({ status: 'EXPIRED', currentPeriodEnd: later(-DAY) }),
      );
      await expect(service.startCheckout(user, NOW)).resolves.toBeDefined();
    });

    // Cancelled and run out, the hourly job not there yet.
    it('lets someone buy whose cancelled subscription ran out before the job expired it', async () => {
      const { service } = setup(
        subscription({ cancelAtPeriodEnd: true, currentPeriodEnd: NOW }),
      );
      await expect(service.startCheckout(user, NOW)).resolves.toBeDefined();
    });

    it('refuses a second subscription', async () => {
      const { service, repository } = setup(subscription());

      await expect(service.startCheckout(user, NOW)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.createPendingPayment).not.toHaveBeenCalled();
    });

    // The guard checks only the session.
    it.each([['BLOCKED' as const], ['DELETED' as const]])(
      'refuses a %s account',
      async (status) => {
        const { service, repository } = setup();
        repository.findAccountStatus.mockResolvedValue(status);

        await expect(service.startCheckout(user, NOW)).rejects.toBeInstanceOf(
          BadRequestException,
        );
        expect(repository.createPendingPayment).not.toHaveBeenCalled();
      },
    );
  });

  describe('completeCheckout', () => {
    it('decides the payment from the signed result and pays for the next month', async () => {
      const { service, repository } = setup();

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({
        outcome: 'SUCCEEDED',
        purpose: 'SUBSCRIPTION',
      });
      const call = repository.decidePayment.mock.calls[0][0];
      expect(call).toMatchObject({
        paymentId: 'pay1',
        userId: 'u1',
        decision: {
          outcome: 'SUCCEEDED',
          gatewayPaymentId: 'pi1',
          paymentMethodId: 'mock_pm_ok_2',
          cardLast4: '0341',
        },
        expireOnFailure: false,
        now: NOW,
      });
      expect(call.periodFor(null)).toEqual({
        start: NOW,
        end: addMonth(NOW),
        currentPeriodStart: NOW,
      });
    });

    // Paid in two tabs, the second finds premium running.
    it('pays only while premium does not run yet', async () => {
      const { service, repository } = setup();

      await service.completeCheckout(user, 'token', NOW);
      const { isPayable } = repository.decidePayment.mock.calls[0][0];
      expect(isPayable(null)).toBe(true);
      expect(isPayable(subscription({ status: 'EXPIRED' }))).toBe(true);
      expect(isPayable(subscription({ currentPeriodEnd: NOW }))).toBe(true);
      expect(isPayable(subscription())).toBe(false);
    });

    it('refunds a second payment for a period paid already', async () => {
      const { service, repository, refunds } = setup(subscription());
      repository.decidePayment.mockResolvedValue('REFUND_DUE');

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({
        outcome: 'REFUNDED',
        purpose: 'SUBSCRIPTION',
        isPremium: true,
      });
      expect(refunds.refund).toHaveBeenCalledWith({
        paymentId: 'pay1',
        gatewayPaymentId: 'pi1',
        amount: 9900,
        currency: 'CZK',
      });
    });

    it('says refunded again, without refunding twice, when the same result comes back', async () => {
      const { service, repository, refunds } = setup(subscription());
      repository.findPayment.mockResolvedValue({
        ...pending,
        status: 'REFUND_PENDING',
      });
      repository.decidePayment.mockResolvedValue('ALREADY_DECIDED');

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({ outcome: 'REFUNDED' });
      expect(refunds.refund).not.toHaveBeenCalled();
    });

    it('passes on a declined or cancelled result', async () => {
      const { service, gateway, repository } = setup();
      gateway.verifyCheckoutResult.mockResolvedValue(
        result({ outcome: 'FAILED', paymentMethodId: null }),
      );

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({ outcome: 'FAILED', isPremium: false });
      expect(repository.decidePayment.mock.calls[0][0].decision.outcome).toBe(
        'FAILED',
      );
    });

    it('refuses a result the gateway did not sign', async () => {
      const { service, gateway, repository } = setup();
      gateway.verifyCheckoutResult.mockResolvedValue(null);

      await expect(
        service.completeCheckout(user, 'forged', NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.decidePayment).not.toHaveBeenCalled();
    });

    it("does not know someone else's payment", async () => {
      const { service, repository } = setup();
      repository.findPayment.mockResolvedValue({ ...pending, userId: 'u2' });

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.decidePayment).not.toHaveBeenCalled();
    });

    it('does not know a payment that does not exist', async () => {
      const { service, repository } = setup();
      repository.findPayment.mockResolvedValue(null);

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('cancel and resume', () => {
    it('cancels a renewing subscription at the end of the period', async () => {
      const { service, repository } = setup(subscription());

      await service.cancel(user, NOW);
      expect(repository.setCancelAtPeriodEnd).toHaveBeenCalledWith('u1', true);
    });

    it('refuses to cancel twice or without a subscription', async () => {
      for (const current of [subscription({ cancelAtPeriodEnd: true }), null]) {
        const { service, repository } = setup(current);
        await expect(service.cancel(user, NOW)).rejects.toBeInstanceOf(
          BadRequestException,
        );
        expect(repository.setCancelAtPeriodEnd).not.toHaveBeenCalled();
      }
    });

    it('takes a cancellation back while the period runs', async () => {
      const { service, repository } = setup(
        subscription({ cancelAtPeriodEnd: true }),
      );

      await service.resume(user, NOW);
      expect(repository.setCancelAtPeriodEnd).toHaveBeenCalledWith('u1', false);
    });

    it('refuses to resume for a blocked account', async () => {
      const { service, repository } = setup(
        subscription({ cancelAtPeriodEnd: true }),
      );
      repository.findAccountStatus.mockResolvedValue('BLOCKED');

      await expect(service.resume(user, NOW)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.setCancelAtPeriodEnd).not.toHaveBeenCalled();
    });

    it('refuses to resume what is not cancelled', async () => {
      const { service } = setup(subscription());
      await expect(service.resume(user, NOW)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('changing the card', () => {
    const verification: Payment = {
      ...pending,
      type: 'CARD_VERIFICATION',
      amount: 100,
    };

    it('starts a 1 Kč verification at the gateway, refunded later', async () => {
      const { service, repository, gateway } = setup(subscription());
      repository.createPendingPayment.mockResolvedValue(verification);

      await expect(service.startCardChange(user, NOW)).resolves.toEqual({
        redirectUrl: 'http://front.test/mock-gateway/checkout?session=s',
      });
      expect(repository.createPendingPayment).toHaveBeenCalledWith({
        userId: 'u1',
        type: 'CARD_VERIFICATION',
        amount: 100,
        currency: 'CZK',
      });
      expect(gateway.createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 100,
          purpose: 'CARD_VERIFICATION',
        }),
      );
    });

    it('changes the card of a cancelled subscription that still runs', async () => {
      const { service } = setup(subscription({ cancelAtPeriodEnd: true }));
      await expect(service.startCardChange(user, NOW)).resolves.toBeDefined();
    });

    it.each([
      ['without a subscription', null],
      ['after a failed renewal', subscription({ status: 'EXPIRED' })],
    ])('refuses %s', async (_name, current) => {
      const { service, repository } = setup(current);

      await expect(service.startCardChange(user, NOW)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.createPendingPayment).not.toHaveBeenCalled();
    });

    it('refuses a card change for a blocked account', async () => {
      const { service, repository } = setup(subscription());
      repository.findAccountStatus.mockResolvedValue('BLOCKED');

      await expect(service.startCardChange(user, NOW)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.createPendingPayment).not.toHaveBeenCalled();
    });

    it('saves a verified card and refunds the 1 Kč', async () => {
      const { service, repository, refunds } = setup(subscription());
      repository.findPayment.mockResolvedValue(verification);

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({
        outcome: 'SUCCEEDED',
        purpose: 'CARD_CHANGE',
      });
      expect(repository.decideCardVerification).toHaveBeenCalledWith({
        paymentId: 'pay1',
        userId: 'u1',
        decision: {
          outcome: 'SUCCEEDED',
          gatewayPaymentId: 'pi1',
          paymentMethodId: 'mock_pm_ok_2',
          cardLast4: '0341',
        },
        now: NOW,
      });
      expect(repository.decidePayment).not.toHaveBeenCalled();
      expect(refunds.refund).toHaveBeenCalledWith({
        paymentId: 'pay1',
        gatewayPaymentId: 'pi1',
        amount: 100,
        currency: 'CZK',
      });
    });

    it('does not refund twice when the same result comes again', async () => {
      const { service, repository, refunds } = setup(subscription());
      repository.findPayment.mockResolvedValue(verification);
      repository.decideCardVerification.mockResolvedValue('ALREADY_DECIDED');

      await service.completeCheckout(user, 'token', NOW);
      expect(refunds.refund).not.toHaveBeenCalled();
    });

    it('refunds nothing for a declined card', async () => {
      const { service, repository, gateway, refunds } = setup(subscription());
      repository.findPayment.mockResolvedValue(verification);
      gateway.verifyCheckoutResult.mockResolvedValue(
        result({ outcome: 'FAILED', paymentMethodId: null, cardLast4: null }),
      );

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({ outcome: 'FAILED', purpose: 'CARD_CHANGE' });
      expect(refunds.refund).not.toHaveBeenCalled();
    });

    it('keeps the new card when the refund waits for a retry', async () => {
      const { service, repository, refunds } = setup(subscription());
      repository.findPayment.mockResolvedValue(verification);
      refunds.refund.mockResolvedValue(false);

      await expect(
        service.completeCheckout(user, 'token', NOW),
      ).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
    });
  });

  describe('telling the owner', () => {
    it('confirms premium bought, with until when it runs', async () => {
      const { service, repository, notifications } = setup();
      repository.findSubscription.mockResolvedValue(subscription());

      await service.completeCheckout(user, 'token', NOW);
      expect(notifications.notifyPremium).toHaveBeenCalledWith({
        type: 'PREMIUM_PAID',
        owner: user,
        premiumUntil: later(20 * DAY),
      });
    });

    it('tells nothing for the same result again, a refund or a declined card', async () => {
      const again = setup(subscription());
      again.repository.decidePayment.mockResolvedValue('ALREADY_DECIDED');
      await again.service.completeCheckout(user, 'token', NOW);
      expect(again.notifications.notifyPremium).not.toHaveBeenCalled();

      const refunded = setup(subscription());
      refunded.repository.decidePayment.mockResolvedValue('REFUND_DUE');
      await refunded.service.completeCheckout(user, 'token', NOW);
      expect(refunded.notifications.notifyPremium).not.toHaveBeenCalled();

      const declined = setup();
      declined.gateway.verifyCheckoutResult.mockResolvedValue(
        result({ outcome: 'FAILED', paymentMethodId: null }),
      );
      await declined.service.completeCheckout(user, 'token', NOW);
      expect(declined.notifications.notifyPremium).not.toHaveBeenCalled();
    });

    const verification: Payment = {
      ...pending,
      type: 'CARD_VERIFICATION',
      amount: 100,
    };

    it('tells of a new card once', async () => {
      const { service, repository, notifications } = setup(subscription());
      repository.findPayment.mockResolvedValue(verification);

      await service.completeCheckout(user, 'token', NOW);
      expect(notifications.notifyPremium).toHaveBeenCalledWith({
        type: 'PREMIUM_CARD_CHANGED',
        owner: user,
        premiumUntil: null,
      });

      notifications.notifyPremium.mockClear();
      repository.decideCardVerification.mockResolvedValue('ALREADY_DECIDED');
      await service.completeCheckout(user, 'token', NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });

    // The subscription stopped renewing before the card was
    // paid for, so the card was not saved.
    it('tells nothing of a card that was not saved, but refunds it', async () => {
      const { service, repository, notifications, refunds } =
        setup(subscription());
      repository.findPayment.mockResolvedValue(verification);
      repository.decideCardVerification.mockResolvedValue('NOT_SAVED');

      await service.completeCheckout(user, 'token', NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
      expect(refunds.refund).toHaveBeenCalled();
    });

    it('tells nothing of a declined card', async () => {
      const { service, repository, gateway, notifications } =
        setup(subscription());
      repository.findPayment.mockResolvedValue(verification);
      repository.decideCardVerification.mockResolvedValue('NOT_SAVED');
      gateway.verifyCheckoutResult.mockResolvedValue(
        result({ outcome: 'FAILED', paymentMethodId: null, cardLast4: null }),
      );

      await service.completeCheckout(user, 'token', NOW);
      expect(notifications.notifyPremium).not.toHaveBeenCalled();
    });
  });
});
