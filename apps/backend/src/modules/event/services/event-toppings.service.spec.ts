import { Event } from '@/modules/event/domain/event';
import { ToppedEvent } from '@/modules/event/domain/event-topping';
import { EventToppingRepository } from '@/modules/event/repositories/event-topping.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { SubscriptionsService } from '@/modules/subscription/services/subscriptions.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import {
  CheckoutResult,
  PaymentGateway,
} from '@/shared/payment-gateway/payment-gateway';
import { PremiumStatus } from '@/shared/premium/premium-status';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { EventToppingsService } from './event-toppings.service';

// ADR-0037: topping an event; ADR-0038: paying for one more.

const organizer = new Identity('org', 'jana@example.com', 'Jana', true);
const now = new Date('2030-01-15T12:00:00Z');
const month = {
  start: new Date('2030-01-10T00:00:00Z'),
  end: new Date('2030-02-10T00:00:00Z'),
};

const anEvent = (overrides: Partial<Event> = {}): Event =>
  ({
    id: 'e1',
    title: 'Čtvrteční florbal',
    organizerId: 'org',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    ...overrides,
  }) as Event;

describe('EventToppingsService', () => {
  const setup = ({
    premiumMonth = month as typeof month | null,
    used = 0,
    isTopped = false,
    event = anEvent(),
  } = {}): {
    repository: ReturnType<typeof mock<EventToppingRepository>>;
    eventsService: ReturnType<typeof mock<EventsService>>;
    premium: ReturnType<typeof mock<PremiumStatus>>;
    gateway: ReturnType<typeof mock<PaymentGateway>>;
    refunds: ReturnType<typeof mock<SubscriptionRefundsService>>;
    subscriptions: ReturnType<typeof mock<SubscriptionsService>>;
    service: EventToppingsService;
  } => {
    const repository = mock<EventToppingRepository>();
    const eventsService = mock<EventsService>();
    const premium = mock<PremiumStatus>();
    const gateway = mock<PaymentGateway>();
    const refunds = mock<SubscriptionRefundsService>();
    const subscriptions = mock<SubscriptionsService>();
    premium.paidPeriodAt.mockResolvedValue(premiumMonth);
    repository.countToppings.mockResolvedValue(used);
    repository.isTopped.mockResolvedValue(isTopped);
    repository.topEvent.mockResolvedValue({ ok: true });
    repository.createToppingPayment.mockResolvedValue({ id: 'pay1' });
    eventsService.getEventOfMainOrganizer.mockResolvedValue(event);
    gateway.createCheckout.mockResolvedValue({
      checkoutId: 'cs1',
      redirectUrl: 'https://gateway/cs1',
    });
    refunds.refund.mockResolvedValue(true);
    return {
      repository,
      eventsService,
      premium,
      gateway,
      refunds,
      subscriptions,
      service: new EventToppingsService(
        repository,
        eventsService,
        premium,
        gateway,
        refunds,
        subscriptions,
        { frontendUrl: 'https://hobbyhub.test' } as Config,
      ),
    };
  };

  const violationsOf = async (promise: Promise<unknown>): Promise<unknown> => {
    const error = await promise.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    return (
      (error as BadRequestException).getResponse() as { violations: unknown }
    ).violations;
  };

  it('tops the event in the paid month and says what is left', async () => {
    const { service, repository } = setup();
    repository.countToppings.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    await expect(service.topEvent(organizer, 'e1', now)).resolves.toEqual({
      limit: 3,
      used: 1,
      remaining: 2,
      renewsAt: month.end,
    });
    expect(repository.topEvent).toHaveBeenCalledWith('e1', 'org', month, now);
  });

  it('leaves the check of who organizes to the events service', async () => {
    const { service, eventsService, repository } = setup();
    eventsService.getEventOfMainOrganizer.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(service.topEvent(organizer, 'e1', now)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repository.topEvent).not.toHaveBeenCalled();
  });

  it('refuses without premium', async () => {
    const { service, repository } = setup({ premiumMonth: null });

    await expect(
      violationsOf(service.topEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NOT_PREMIUM']);
    expect(repository.topEvent).not.toHaveBeenCalled();
  });

  it('refuses once the month is spent', async () => {
    const { service } = setup({ used: 3 });

    await expect(
      violationsOf(service.topEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NO_TOPPING_LEFT']);
  });

  it('refuses an event topped already, or one the list cannot show', async () => {
    await expect(
      violationsOf(
        setup({ isTopped: true }).service.topEvent(organizer, 'e1', now),
      ),
    ).resolves.toEqual(['ALREADY_TOPPED']);
    await expect(
      violationsOf(
        setup({
          event: anEvent({ visibility: 'GROUP_ONLY' }),
        }).service.topEvent(organizer, 'e1', now),
      ),
    ).resolves.toEqual(['EVENT_NOT_TOPPABLE']);
  });

  it('reports what the write found when another request came first', async () => {
    const { service, repository } = setup();
    repository.topEvent.mockResolvedValue({
      ok: false,
      violation: 'NO_TOPPING_LEFT',
    });

    await expect(
      violationsOf(service.topEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NO_TOPPING_LEFT']);
  });

  it('gives the overview: the allowance and the events topped now', async () => {
    const { service, repository } = setup({ used: 2 });
    const topped = [{ id: 'e1', isPaidTopping: false } as ToppedEvent];
    repository.getToppedEvents.mockResolvedValue(topped);

    await expect(service.getOverview(organizer, now)).resolves.toEqual({
      allowance: { limit: 3, used: 2, remaining: 1, renewsAt: month.end },
      events: topped,
      price: { amount: 2900, currency: 'CZK' },
    });
    expect(repository.getToppedEvents).toHaveBeenCalledWith('org', now);
  });

  describe('paying for one more topping', () => {
    it('starts paying 29 Kč at the gateway, which sends the user back to the event', async () => {
      const { service, repository, gateway } = setup({ used: 3 });

      await expect(
        service.startCheckout(organizer, 'e1', now),
      ).resolves.toEqual({ redirectUrl: 'https://gateway/cs1' });
      expect(repository.createToppingPayment).toHaveBeenCalledWith({
        userId: 'org',
        eventId: 'e1',
        amount: 2900,
        currency: 'CZK',
      });
      expect(gateway.createCheckout).toHaveBeenCalledWith({
        reference: 'pay1',
        amount: 2900,
        currency: 'CZK',
        description: 'HobbyHub – topování akce Čtvrteční florbal',
        purpose: 'EVENT_TOPPING',
        returnUrl: 'https://hobbyhub.test/events/e1',
      });
      expect(repository.setToppingCheckoutId).toHaveBeenCalledWith(
        'pay1',
        'cs1',
      );
    });

    it('sells none while a topping of the month is left', async () => {
      const { service, repository } = setup({ used: 2 });

      await expect(
        violationsOf(service.startCheckout(organizer, 'e1', now)),
      ).resolves.toEqual(['INCLUDED_TOPPING_LEFT']);
      expect(repository.createToppingPayment).not.toHaveBeenCalled();
    });

    it('sells none without premium, or for an event that cannot be topped', async () => {
      await expect(
        violationsOf(
          setup({ premiumMonth: null }).service.startCheckout(
            organizer,
            'e1',
            now,
          ),
        ),
      ).resolves.toEqual(['NOT_PREMIUM']);
      await expect(
        violationsOf(
          setup({ used: 3, isTopped: true }).service.startCheckout(
            organizer,
            'e1',
            now,
          ),
        ),
      ).resolves.toEqual(['ALREADY_TOPPED']);
      await expect(
        violationsOf(
          setup({
            used: 3,
            event: anEvent({ status: 'CANCELLED' }),
          }).service.startCheckout(organizer, 'e1', now),
        ),
      ).resolves.toEqual(['EVENT_NOT_TOPPABLE']);
    });

    // Like buying premium, a closed account starts no payment.
    it('sells none to a blocked or deleted account', async () => {
      const { service, subscriptions, repository } = setup({ used: 3 });
      subscriptions.assertAccountOpen.mockRejectedValue(
        new BadRequestException(),
      );

      await expect(service.startCheckout(organizer, 'e1', now)).rejects.toThrow(
        BadRequestException,
      );
      expect(subscriptions.assertAccountOpen).toHaveBeenCalledWith(organizer);
      expect(repository.createToppingPayment).not.toHaveBeenCalled();
    });

    it('leaves the check of who organizes to the events service', async () => {
      const { service, eventsService, repository } = setup({ used: 3 });
      eventsService.getEventOfMainOrganizer.mockRejectedValue(
        new ForbiddenException(),
      );

      await expect(service.startCheckout(organizer, 'e1', now)).rejects.toThrow(
        ForbiddenException,
      );
      expect(repository.createToppingPayment).not.toHaveBeenCalled();
    });

    const paid = (overrides: Partial<CheckoutResult> = {}): CheckoutResult => ({
      checkoutId: 'cs1',
      reference: 'pay1',
      outcome: 'SUCCEEDED',
      gatewayPaymentId: 'gp1',
      paymentMethodId: 'mock_pm_ok_1',
      cardLast4: '4242',
      ...overrides,
    });
    const pendingPayment = {
      id: 'pay1',
      userId: 'org',
      eventId: 'e1',
      status: 'PENDING' as const,
      amount: 2900,
      currency: 'CZK',
    };

    const completing = (
      result: CheckoutResult | null = paid(),
    ): ReturnType<typeof setup> => {
      const context = setup({ used: 3 });
      context.gateway.verifyCheckoutResult.mockResolvedValue(result);
      context.repository.findToppingPayment.mockResolvedValue(pendingPayment);
      return context;
    };

    it('tops the event once the gateway says it is paid', async () => {
      const { service, repository, refunds } = completing();
      repository.decideToppingPayment.mockResolvedValue('TOPPED');

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({ outcome: 'SUCCEEDED', eventId: 'e1' });
      expect(repository.decideToppingPayment).toHaveBeenCalledWith({
        paymentId: 'pay1',
        userId: 'org',
        decision: {
          outcome: 'SUCCEEDED',
          gatewayPaymentId: 'gp1',
          cardLast4: '4242',
        },
        now,
      });
      expect(refunds.refund).not.toHaveBeenCalled();
    });

    it('returns the money when the event can no longer be topped', async () => {
      const { service, repository, refunds } = completing();
      repository.decideToppingPayment.mockResolvedValue('REFUND_DUE');

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({ outcome: 'REFUNDED', eventId: 'e1' });
      expect(refunds.refund).toHaveBeenCalledWith({
        paymentId: 'pay1',
        gatewayPaymentId: 'gp1',
        amount: 2900,
        currency: 'CZK',
      });
    });

    it('says the card was declined, and tops nothing', async () => {
      const { service, repository } = completing(
        paid({ outcome: 'FAILED', gatewayPaymentId: null }),
      );
      repository.decideToppingPayment.mockResolvedValue('NOT_PAID');

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({ outcome: 'FAILED', eventId: 'e1' });
    });

    it('says what was decided the first time when the result comes again', async () => {
      const { service, repository, refunds } = completing();
      repository.findToppingPayment.mockResolvedValue({
        ...pendingPayment,
        status: 'REFUNDED',
      });
      repository.decideToppingPayment.mockResolvedValue('ALREADY_DECIDED');

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({ outcome: 'REFUNDED', eventId: 'e1' });
      expect(refunds.refund).not.toHaveBeenCalled();
    });

    it('refuses a forged result', async () => {
      const { service, repository } = completing(null);

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).rejects.toThrow(BadRequestException);
      expect(repository.decideToppingPayment).not.toHaveBeenCalled();
    });

    it("knows no one else's payment, nor a payment for premium", async () => {
      const { service, repository } = completing();
      repository.findToppingPayment.mockResolvedValueOnce({
        ...pendingPayment,
        userId: 'someone',
      });
      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).rejects.toThrow(NotFoundException);

      repository.findToppingPayment.mockResolvedValueOnce(null);
      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).rejects.toThrow(NotFoundException);
      expect(repository.decideToppingPayment).not.toHaveBeenCalled();
    });
  });
});
