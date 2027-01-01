import { EventPromotionRepository } from '@/modules/event-promotion/repositories/event-promotion.repository';
import { Event, EventFacts } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { EmailSettingsService } from '@/modules/notification/services/email-settings.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { SubscriptionRefundsService } from '@/modules/subscription/services/subscription-refunds.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventPromotionsService } from './event-promotions.service';

const now = new Date('2030-01-10T12:00:00Z');
const period = {
  start: new Date('2030-01-01T12:00:00Z'),
  end: new Date('2030-02-01T12:00:00Z'),
};
const organizer = { id: 'organizer' } as Identity;
const people = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `u${index}`);

const event = {
  id: 'e1',
  title: 'Čtvrteční florbal',
  status: 'PUBLISHED',
  isHidden: false,
  visibility: 'PUBLIC',
  venueType: 'PLACE',
  isAddressPublic: true,
  startAt: new Date('2030-01-20T18:00:00Z'),
  freeSpots: 4,
  location: { city: 'Praha', latitude: 50, longitude: 14 },
  activity: { id: 'a1', name: 'Florbal' },
  organizerId: 'organizer',
} as Event;

describe('EventPromotionsService', () => {
  const setup = (): {
    repository: MockProxy<EventPromotionRepository>;
    events: MockProxy<EventsService>;
    premium: MockProxy<PremiumStatus>;
    notifications: MockProxy<NotificationsService>;
    emailSettings: MockProxy<EmailSettingsService>;
    gateway: MockProxy<PaymentGateway>;
    refunds: MockProxy<SubscriptionRefundsService>;
    service: EventPromotionsService;
  } => {
    const repository = mock<EventPromotionRepository>();
    repository.findOfEvent.mockResolvedValue(null);
    repository.countUsed.mockResolvedValue(1);
    repository.countPaidUsed.mockResolvedValue(0);
    repository.findAccountStatus.mockResolvedValue('ACTIVE');
    repository.findRecipientIds.mockResolvedValue(people(12));
    const events = mock<EventsService>();
    events.getOrganizedEvent.mockResolvedValue({
      organizerIds: ['organizer', 'co-organizer'],
    } as EventFacts);
    events.getEventOfMainOrganizer.mockResolvedValue(event);
    const premium = mock<PremiumStatus>();
    premium.paidPeriodAt.mockResolvedValue(period);
    const blocks = mock<UserBlockVisibility>();
    blocks.notHearingFrom.mockImplementation((id) =>
      Promise.resolve([`blocked-with-${id}`]),
    );
    const notifications = mock<NotificationsService>();
    const emailSettings = mock<EmailSettingsService>();
    emailSettings.usersWithout.mockResolvedValue([]);
    const gateway = mock<PaymentGateway>();
    const refunds = mock<SubscriptionRefundsService>();
    return {
      repository,
      events,
      premium,
      notifications,
      emailSettings,
      gateway,
      refunds,
      service: new EventPromotionsService(
        repository,
        events,
        premium,
        blocks,
        notifications,
        emailSettings,
        gateway,
        refunds,
        { frontendUrl: 'https://hobbyhub.test' } as Config,
      ),
    };
  };

  it('says how many people it would reach and what is left', async () => {
    const { repository, service } = setup();

    await expect(service.getState(organizer, 'e1', now)).resolves.toEqual({
      promotedAt: null,
      recipients: { size: 'COUNTED', count: 12 },
      violations: [],
      limit: 3,
      remaining: 2,
      periodEndsAt: period.end,
      paid: {
        price: { amount: 2900, currency: 'CZK' },
        limit: 3,
        remaining: 3,
        violations: ['INCLUDED_PROMOTION_LEFT'],
      },
    });
    expect(repository.countUsed).toHaveBeenCalledWith('organizer', period);
  });

  it('leaves out every organizer and everyone blocked with any of them', async () => {
    const { repository, service } = setup();

    await service.getState(organizer, 'e1', now);

    expect(repository.findRecipientIds).toHaveBeenCalledWith(
      expect.objectContaining({
        activityId: 'a1',
        area: { kind: 'AROUND', point: { latitude: 50, longitude: 14 } },
        excludedUserIds: [
          'organizer',
          'co-organizer',
          'blocked-with-organizer',
          'blocked-with-co-organizer',
        ],
      }),
      now,
    );
  });

  it('leaves out whoever switched promotions off, once', async () => {
    const { repository, emailSettings, service } = setup();
    emailSettings.usersWithout.mockResolvedValue(['quiet', 'co-organizer']);

    await service.promote(organizer, 'e1', now).catch(() => undefined);

    expect(emailSettings.usersWithout).toHaveBeenCalledWith('PROMOTIONS');
    const excludedUserIds = [
      'organizer',
      'co-organizer',
      'blocked-with-organizer',
      'blocked-with-co-organizer',
      'quiet',
    ];
    // The number shown before and the people really picked are the same rule.
    expect(repository.findRecipientIds).toHaveBeenCalledWith(
      expect.objectContaining({ excludedUserIds }),
      now,
    );
    expect(repository.promote).toHaveBeenCalledWith(
      expect.objectContaining({
        audience: expect.objectContaining({ excludedUserIds }) as unknown,
      }),
    );
  });

  it('promotes the event and invites exactly the people recorded', async () => {
    const { repository, notifications, service } = setup();
    // Between the look and the lock two people dropped out.
    repository.promote.mockResolvedValue({
      ok: true,
      recipientIds: people(10),
    });
    repository.findOfEvent
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ createdAt: now, recipientCount: 10 });

    const state = await service.promote(organizer, 'e1', now);

    expect(repository.promote).toHaveBeenCalledWith(
      expect.objectContaining({ promoterId: 'organizer', period, limit: 3 }),
    );
    expect(notifications.notifyEventPromoted).toHaveBeenCalledWith({
      event,
      activity: 'Florbal',
      city: 'Praha',
      recipientIds: people(10),
      promotedBy: organizer,
    });
    expect(state).toMatchObject({
      promotedAt: now,
      recipients: { size: 'COUNTED', count: 10 },
      violations: ['ALREADY_PROMOTED'],
    });
  });

  it('refuses before writing anything when a rule does not hold', async () => {
    const { repository, notifications, service } = setup();
    repository.countUsed.mockResolvedValue(3);

    await expect(service.promote(organizer, 'e1', now)).rejects.toMatchObject({
      response: { violations: ['LIMIT_REACHED'] },
    });
    expect(repository.promote).not.toHaveBeenCalled();
    expect(notifications.notifyEventPromoted).not.toHaveBeenCalled();
  });

  it('says why when another request got there first', async () => {
    const { repository, notifications, service } = setup();
    repository.promote.mockResolvedValue({ ok: false });
    repository.findOfEvent
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ createdAt: now, recipientCount: 10 });

    await expect(service.promote(organizer, 'e1', now)).rejects.toThrow(
      BadRequestException,
    );
    expect(notifications.notifyEventPromoted).not.toHaveBeenCalled();
  });

  it('asks to try again when the reason is gone already', async () => {
    const { repository, service } = setup();
    repository.promote.mockResolvedValue({ ok: false });

    await expect(service.promote(organizer, 'e1', now)).rejects.toThrow(
      ConflictException,
    );
  });

  it('lists what the user promoted in the paid month, never a small number', async () => {
    const { repository, service } = setup();
    repository.listUsed.mockResolvedValue([
      {
        eventId: 'e2',
        eventTitle: 'Běh',
        promotedAt: now,
        recipientCount: 3,
        isPaid: false,
      },
      {
        eventId: 'e1',
        eventTitle: 'Florbal',
        promotedAt: now,
        recipientCount: 7,
        isPaid: false,
      },
    ]);

    await expect(service.getUsage(organizer, now)).resolves.toEqual({
      limit: 3,
      remaining: 1,
      paidRemaining: 3,
      periodEndsAt: period.end,
      promotions: [
        {
          eventId: 'e2',
          eventTitle: 'Běh',
          promotedAt: now,
          recipients: { size: 'FEW', count: null },
          isPaid: false,
        },
        {
          eventId: 'e1',
          eventTitle: 'Florbal',
          promotedAt: now,
          recipients: { size: 'COUNTED', count: 7 },
          isPaid: false,
        },
      ],
    });
    expect(repository.listUsed).toHaveBeenCalledWith('organizer', period);
  });

  // Scenario 8: not only the button is missing.
  it('refuses an organizer without premium, reading and promoting alike', async () => {
    const { premium, repository, service } = setup();
    premium.paidPeriodAt.mockResolvedValue(null);

    await expect(service.getState(organizer, 'e1', now)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.promote(organizer, 'e1', now)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.getUsage(organizer, now)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repository.promote).not.toHaveBeenCalled();
  });

  it('refuses a co-organizer, and does not exist for anyone else', async () => {
    const { events, service } = setup();
    events.getEventOfMainOrganizer.mockRejectedValue(new ForbiddenException());
    await expect(
      service.promote({ id: 'co-organizer' } as Identity, 'e1', now),
    ).rejects.toThrow(ForbiddenException);

    events.getOrganizedEvent.mockRejectedValue(new NotFoundException());
    await expect(
      service.promote({ id: 'stranger' } as Identity, 'e1', now),
    ).rejects.toThrow(NotFoundException);
  });

  describe('over the monthly limit', () => {
    const paidResult = {
      checkoutId: 'chk1',
      reference: 'pay1',
      outcome: 'SUCCEEDED' as const,
      gatewayPaymentId: 'gw1',
      paymentMethodId: null,
      cardLast4: null,
    };
    const payment = {
      id: 'pay1',
      userId: 'organizer',
      eventId: 'e1',
      status: 'PENDING' as const,
      amount: 2900,
      currency: 'CZK',
    };

    const spent = (): ReturnType<typeof setup> => {
      const context = setup();
      context.repository.countUsed.mockResolvedValue(3);
      return context;
    };

    it('offers one more for a price once the month is used up', async () => {
      const { service } = spent();

      await expect(
        service.getState(organizer, 'e1', now),
      ).resolves.toMatchObject({
        violations: ['LIMIT_REACHED'],
        remaining: 0,
        paid: { remaining: 3, violations: [] },
      });
    });

    it('does not sell one that would reach fewer than five people', async () => {
      const { repository, service } = spent();
      repository.findRecipientIds.mockResolvedValue(people(4));

      await expect(
        service.getState(organizer, 'e1', now),
      ).resolves.toMatchObject({
        paid: { violations: ['TOO_FEW_RECIPIENTS'] },
      });
    });

    it('sells no more than three a month', async () => {
      const { repository, service } = spent();
      repository.countPaidUsed.mockResolvedValue(3);

      await expect(
        service.getState(organizer, 'e1', now),
      ).resolves.toMatchObject({
        paid: { remaining: 0, violations: ['PAID_LIMIT_REACHED'] },
      });
    });

    it('starts paying at the gateway, which brings the user back to the event', async () => {
      const { repository, gateway, service } = spent();
      repository.createPromotionPayment.mockResolvedValue({ id: 'pay1' });
      gateway.createCheckout.mockResolvedValue({
        checkoutId: 'chk1',
        redirectUrl: 'https://gateway.test/pay',
      });

      await expect(
        service.startCheckout(organizer, 'e1', now),
      ).resolves.toEqual({ redirectUrl: 'https://gateway.test/pay' });
      expect(repository.createPromotionPayment).toHaveBeenCalledWith({
        userId: 'organizer',
        eventId: 'e1',
        amount: 2900,
        currency: 'CZK',
      });
      expect(gateway.createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          reference: 'pay1',
          amount: 2900,
          purpose: 'EVENT_PROMOTION',
          returnUrl: 'https://hobbyhub.test/events/e1?pay=promotion',
        }),
      );
      expect(repository.setPromotionCheckoutId).toHaveBeenCalledWith(
        'pay1',
        'chk1',
      );
    });

    it('sells nothing while a promotion premium includes is left', async () => {
      const { repository, service } = setup();

      await expect(
        service.startCheckout(organizer, 'e1', now),
      ).rejects.toMatchObject({
        response: { violations: ['INCLUDED_PROMOTION_LEFT'] },
      });
      expect(repository.createPromotionPayment).not.toHaveBeenCalled();
    });

    it('lets no blocked account start paying', async () => {
      const { repository, service } = spent();
      repository.findAccountStatus.mockResolvedValue('BLOCKED');

      await expect(service.startCheckout(organizer, 'e1', now)).rejects.toThrow(
        BadRequestException,
      );
      expect(repository.createPromotionPayment).not.toHaveBeenCalled();
    });

    it('promotes the event with a paid result and invites the people recorded', async () => {
      const { repository, gateway, premium, notifications, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue(paidResult);
      repository.findPromotionPayment.mockResolvedValue(payment);
      repository.decidePromotionPayment.mockResolvedValue({
        kind: 'PROMOTED',
        recipientIds: people(9),
      });
      repository.findOfEvent.mockResolvedValue({
        createdAt: now,
        recipientCount: 9,
      });

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({
        outcome: 'SUCCEEDED',
        eventId: 'e1',
        recipients: { size: 'COUNTED', count: 9 },
      });
      expect(premium.paidPeriodAt).toHaveBeenCalledWith('organizer', now);
      expect(repository.decidePromotionPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentId: 'pay1',
          userId: 'organizer',
          decision: {
            outcome: 'SUCCEEDED',
            gatewayPaymentId: 'gw1',
            cardLast4: null,
          },
          audience: expect.objectContaining({ eventId: 'e1' }),
          period,
        }),
      );
      expect(notifications.notifyEventPromoted).toHaveBeenCalledWith(
        expect.objectContaining({ recipientIds: people(9) }),
      );
    });

    it('returns the money when the event can no longer be promoted', async () => {
      const { repository, gateway, refunds, notifications, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue(paidResult);
      repository.findPromotionPayment.mockResolvedValue(payment);
      repository.decidePromotionPayment.mockResolvedValue({
        kind: 'REFUND_DUE',
      });

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toEqual({
        outcome: 'REFUNDED',
        eventId: 'e1',
        recipients: null,
      });
      expect(refunds.refund).toHaveBeenCalledWith({
        paymentId: 'pay1',
        gatewayPaymentId: 'gw1',
        amount: 2900,
        currency: 'CZK',
      });
      expect(notifications.notifyEventPromoted).not.toHaveBeenCalled();
    });

    it('decides for a refund when the event is no longer the user’s', async () => {
      const { repository, gateway, events, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue(paidResult);
      repository.findPromotionPayment.mockResolvedValue(payment);
      repository.decidePromotionPayment.mockResolvedValue({
        kind: 'REFUND_DUE',
      });
      events.getOrganizedEvent.mockRejectedValue(new NotFoundException());

      await service.completeCheckout(organizer, 'token', now);

      expect(repository.decidePromotionPayment).toHaveBeenCalledWith(
        expect.objectContaining({ audience: null }),
      );
    });

    it('only records a refused payment', async () => {
      const { repository, gateway, refunds, notifications, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue({
        ...paidResult,
        outcome: 'FAILED',
        gatewayPaymentId: null,
      });
      repository.findPromotionPayment.mockResolvedValue(payment);
      repository.decidePromotionPayment.mockResolvedValue({ kind: 'NOT_PAID' });

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toMatchObject({ outcome: 'FAILED', recipients: null });
      expect(refunds.refund).not.toHaveBeenCalled();
      expect(notifications.notifyEventPromoted).not.toHaveBeenCalled();
    });

    it('says what was decided when the same result comes again', async () => {
      const { repository, gateway, notifications, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue(paidResult);
      repository.findPromotionPayment.mockResolvedValue({
        ...payment,
        status: 'REFUND_PENDING',
      });
      repository.decidePromotionPayment.mockResolvedValue({
        kind: 'ALREADY_DECIDED',
      });

      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).resolves.toMatchObject({ outcome: 'REFUNDED' });
      expect(notifications.notifyEventPromoted).not.toHaveBeenCalled();
    });

    it('refuses a forged result and someone else’s payment', async () => {
      const { repository, gateway, service } = spent();
      gateway.verifyCheckoutResult.mockResolvedValue(null);
      await expect(
        service.completeCheckout(organizer, 'forged', now),
      ).rejects.toThrow(BadRequestException);

      gateway.verifyCheckoutResult.mockResolvedValue(paidResult);
      repository.findPromotionPayment.mockResolvedValue({
        ...payment,
        userId: 'someone-else',
      });
      await expect(
        service.completeCheckout(organizer, 'token', now),
      ).rejects.toThrow(NotFoundException);
      expect(repository.decidePromotionPayment).not.toHaveBeenCalled();
    });
  });
});
