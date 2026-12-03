import { EventPromotionRepository } from '@/modules/event-promotion/repositories/event-promotion.repository';
import { Event, EventFacts } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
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
    service: EventPromotionsService;
  } => {
    const repository = mock<EventPromotionRepository>();
    repository.findOfEvent.mockResolvedValue(null);
    repository.countUsed.mockResolvedValue(1);
    repository.findRecipientIds.mockResolvedValue(people(12));
    const events = mock<EventsService>();
    events.getOrganizedEvent.mockResolvedValue({
      organizerIds: ['organizer', 'co-organizer'],
    } as EventFacts);
    events.getEventOfOrganizer.mockResolvedValue(event);
    const premium = mock<PremiumStatus>();
    premium.paidPeriodAt.mockResolvedValue(period);
    const blocks = mock<UserBlockVisibility>();
    blocks.notHearingFrom.mockImplementation((id) =>
      Promise.resolve([`blocked-with-${id}`]),
    );
    const notifications = mock<NotificationsService>();
    return {
      repository,
      events,
      premium,
      notifications,
      service: new EventPromotionsService(
        repository,
        events,
        premium,
        blocks,
        notifications,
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
      },
      {
        eventId: 'e1',
        eventTitle: 'Florbal',
        promotedAt: now,
        recipientCount: 7,
      },
    ]);

    await expect(service.getUsage(organizer, now)).resolves.toEqual({
      limit: 3,
      remaining: 1,
      periodEndsAt: period.end,
      promotions: [
        {
          eventId: 'e2',
          eventTitle: 'Běh',
          promotedAt: now,
          recipients: { size: 'FEW', count: null },
        },
        {
          eventId: 'e1',
          eventTitle: 'Florbal',
          promotedAt: now,
          recipients: { size: 'COUNTED', count: 7 },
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
    events.getEventOfOrganizer.mockRejectedValue(new ForbiddenException());
    await expect(
      service.promote({ id: 'co-organizer' } as Identity, 'e1', now),
    ).rejects.toThrow(ForbiddenException);

    events.getOrganizedEvent.mockRejectedValue(new NotFoundException());
    await expect(
      service.promote({ id: 'stranger' } as Identity, 'e1', now),
    ).rejects.toThrow(NotFoundException);
  });
});
