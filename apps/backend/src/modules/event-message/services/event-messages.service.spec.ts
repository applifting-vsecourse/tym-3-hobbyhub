import { EventMessageRepository } from '@/modules/event-message/repositories/event-message.repository';
import { Event } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import type { ApiErrorBody } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventMessagesService } from './event-messages.service';

const now = new Date('2030-01-10T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours: number): Date =>
  new Date(now.getTime() - hours * HOUR);
const organizer = { id: 'organizer' } as Identity;

const event = {
  id: 'e1',
  title: 'Čtvrteční florbal',
  status: 'PUBLISHED',
  isHidden: false,
  endAt: new Date('2030-01-11T20:00:00Z'),
  organizerId: 'organizer',
} as Event;

const participants = [
  { id: 'p1', name: 'Anna', image: null },
  { id: 'p2', name: 'Bára', image: 'avatar:2' },
  { id: 'p3', name: 'Cyril', image: null },
];

// The error the service threw, with the body the client reads.
const refusal = async (promise: Promise<unknown>): Promise<ApiErrorBody> => {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(BadRequestException);
  return (error as BadRequestException).getResponse() as ApiErrorBody;
};

describe('EventMessagesService', () => {
  const setup = (): {
    repository: MockProxy<EventMessageRepository>;
    events: MockProxy<EventsService>;
    blocks: MockProxy<UserBlockVisibility>;
    notifications: MockProxy<NotificationsService>;
    service: EventMessagesService;
  } => {
    const repository = mock<EventMessageRepository>();
    repository.findApprovedParticipants.mockResolvedValue(participants);
    repository.findSentAtSince.mockResolvedValue([hoursAgo(2)]);
    repository.create.mockImplementation((input) =>
      Promise.resolve({
        ok: true,
        message: { id: 'm1', createdAt: input.now },
        sentAtInWindow: [input.now, hoursAgo(2)],
      }),
    );
    const events = mock<EventsService>();
    events.getManagedEvent.mockResolvedValue(event);
    const blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue(['hidden-for-organizer']);
    blocks.notHearingFrom.mockResolvedValue(['blocked-by-organizer']);
    const notifications = mock<NotificationsService>();
    return {
      repository,
      events,
      blocks,
      notifications,
      service: new EventMessagesService(
        repository,
        events,
        blocks,
        notifications,
      ),
    };
  };

  describe('the state', () => {
    it('lists whom the organizer may write to and what is left', async () => {
      const { service } = setup();

      await expect(service.getState(organizer, 'e1', now)).resolves.toEqual({
        recipients: participants,
        violations: [],
        limit: 5,
        remaining: 4,
        nextAllowedAt: null,
      });
    });

    it('leaves out the organizer and anyone a block stands between', async () => {
      const { repository, service } = setup();

      await service.getState(organizer, 'e1', now);

      expect(repository.findApprovedParticipants).toHaveBeenCalledWith('e1', [
        'organizer',
        'hidden-for-organizer',
        'blocked-by-organizer',
      ]);
    });

    it('counts the messages of the last 24 hours', async () => {
      const { repository, service } = setup();

      await service.getState(organizer, 'e1', now);

      expect(repository.findSentAtSince).toHaveBeenCalledWith(
        'e1',
        hoursAgo(24),
      );
    });

    it('says when the next message may go once the limit is reached', async () => {
      const { repository, service } = setup();
      repository.findSentAtSince.mockResolvedValue(
        [1, 2, 3, 4, 20].map(hoursAgo),
      );

      await expect(service.getState(organizer, 'e1', now)).resolves.toEqual(
        expect.objectContaining({
          violations: ['LIMIT_REACHED'],
          remaining: 0,
          nextAllowedAt: new Date(hoursAgo(20).getTime() + 24 * HOUR),
        }),
      );
    });

    it('explains a cancelled event instead of offering the form', async () => {
      const { events, service } = setup();
      events.getManagedEvent.mockResolvedValue({
        ...event,
        status: 'CANCELLED',
      });

      await expect(service.getState(organizer, 'e1', now)).resolves.toEqual(
        expect.objectContaining({ violations: ['EVENT_CANCELLED'] }),
      );
    });

    it('does not exist for someone who does not organize the event', async () => {
      const { events, repository, service } = setup();
      events.getManagedEvent.mockRejectedValue(
        new NotFoundException('Event not found'),
      );

      await expect(
        service.getState({ id: 'stranger' } as Identity, 'e1', now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.findApprovedParticipants).not.toHaveBeenCalled();
    });
  });

  describe('sending', () => {
    it('writes to every participant it may and says to how many', async () => {
      const { repository, notifications, service } = setup();

      await expect(
        service.send(organizer, 'e1', { message: 'Vezměte si sálovky.' }, now),
      ).resolves.toEqual({
        id: 'm1',
        createdAt: now,
        recipientCount: 3,
        remaining: 3,
        nextAllowedAt: null,
      });
      expect(repository.create).toHaveBeenCalledWith({
        eventId: 'e1',
        senderId: 'organizer',
        body: 'Vezměte si sálovky.',
        recipientCount: 3,
        pickedIds: null,
        pollOptions: [],
        windowStart: hoursAgo(24),
        limit: 5,
        now,
      });
      expect(notifications.notifyEventMessage).toHaveBeenCalledWith({
        event,
        message: 'Vezměte si sálovky.',
        recipientIds: ['p1', 'p2', 'p3'],
        sentBy: organizer,
      });
    });

    it('takes the message back when its notifications fail, so it costs nothing', async () => {
      const { repository, notifications, service } = setup();
      const failure = new Error('database down');
      notifications.notifyEventMessage.mockRejectedValue(failure);

      await expect(
        service.send(organizer, 'e1', { message: 'Vezměte si sálovky.' }, now),
      ).rejects.toBe(failure);
      expect(repository.delete).toHaveBeenCalledWith('m1');
    });

    it('writes only to the people picked', async () => {
      const { repository, notifications, service } = setup();

      const sent = await service.send(
        organizer,
        'e1',
        { message: 'Sraz u zadního vchodu.', recipientIds: ['p3', 'p1'] },
        now,
      );

      expect(sent.recipientCount).toBe(2);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ recipientCount: 2 }),
      );
      expect(notifications.notifyEventMessage).toHaveBeenCalledWith(
        expect.objectContaining({ recipientIds: ['p3', 'p1'] }),
      );
    });

    it('lets a co-organizer write too', async () => {
      const { events, notifications, service } = setup();
      const coOrganizer = { id: 'co-organizer' } as Identity;

      await service.send(coOrganizer, 'e1', { message: 'Ahoj.' }, now);

      expect(events.getManagedEvent).toHaveBeenCalledWith(coOrganizer, 'e1');
      expect(notifications.notifyEventMessage).toHaveBeenCalledWith(
        expect.objectContaining({ sentBy: coOrganizer }),
      );
    });

    it('sends nothing to someone who is not an approved participant', async () => {
      const { repository, notifications, service } = setup();

      const body = await refusal(
        service.send(
          organizer,
          'e1',
          { message: 'Ahoj.', recipientIds: ['p1', 'waitlisted'] },
          now,
        ),
      );

      expect(body.violations).toEqual(['RECIPIENT_NOT_PARTICIPANT']);
      expect(repository.create).not.toHaveBeenCalled();
      expect(notifications.notifyEventMessage).not.toHaveBeenCalled();
    });

    it('sends nothing to someone a block stands between, even when picked', async () => {
      const { repository, service } = setup();
      // The repository already left them out of the participants.

      const body = await refusal(
        service.send(
          organizer,
          'e1',
          { message: 'Ahoj.', recipientIds: ['blocked-by-organizer'] },
          now,
        ),
      );

      expect(body.violations).toEqual(['RECIPIENT_NOT_PARTICIPANT']);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it.each([
      ['a draft', { status: 'DRAFT' }, 'EVENT_NOT_PUBLISHED'],
      ['a cancelled event', { status: 'CANCELLED' }, 'EVENT_CANCELLED'],
      ['an event that is over', { endAt: hoursAgo(1) }, 'EVENT_FINISHED'],
      ['a hidden event', { isHidden: true }, 'EVENT_HIDDEN'],
    ] as const)('sends nothing for %s', async (_name, change, violation) => {
      const { events, repository, notifications, service } = setup();
      events.getManagedEvent.mockResolvedValue({ ...event, ...change });

      const body = await refusal(
        service.send(organizer, 'e1', { message: 'Ahoj.' }, now),
      );

      expect(body.violations).toEqual([violation]);
      expect(repository.create).not.toHaveBeenCalled();
      expect(notifications.notifyEventMessage).not.toHaveBeenCalled();
    });

    it('sends nothing when the event has nobody to write to', async () => {
      const { repository, service } = setup();
      repository.findApprovedParticipants.mockResolvedValue([]);

      const body = await refusal(
        service.send(organizer, 'e1', { message: 'Ahoj.' }, now),
      );

      expect(body.violations).toEqual(['NO_RECIPIENTS']);
    });

    it('sends nothing over the limit and says when the next may go', async () => {
      const { repository, notifications, service } = setup();
      repository.findSentAtSince.mockResolvedValue(
        [1, 2, 3, 4, 20].map(hoursAgo),
      );

      const body = await refusal(
        service.send(organizer, 'e1', { message: 'Ahoj.' }, now),
      );

      expect(body.violations).toEqual(['LIMIT_REACHED']);
      expect(body.details?.nextAllowedAt).toBe(
        new Date(hoursAgo(20).getTime() + 24 * HOUR).toISOString(),
      );
      expect(repository.create).not.toHaveBeenCalled();
      expect(notifications.notifyEventMessage).not.toHaveBeenCalled();
    });

    it('sends nothing when another message filled the window meanwhile', async () => {
      const { repository, notifications, service } = setup();
      repository.create.mockResolvedValue({
        ok: false,
        sentAtInWindow: [0.1, 1, 2, 3, 10].map(hoursAgo),
      });

      const body = await refusal(
        service.send(organizer, 'e1', { message: 'Ahoj.' }, now),
      );

      expect(body.violations).toEqual(['LIMIT_REACHED']);
      expect(body.details?.nextAllowedAt).toBe(
        new Date(hoursAgo(10).getTime() + 24 * HOUR).toISOString(),
      );
      expect(notifications.notifyEventMessage).not.toHaveBeenCalled();
    });

    it('says when the next may go after the last message of the window', async () => {
      const { repository, service } = setup();
      repository.findSentAtSince.mockResolvedValue([1, 2, 3, 20].map(hoursAgo));
      repository.create.mockResolvedValue({
        ok: true,
        message: { id: 'm5', createdAt: now },
        sentAtInWindow: [now, ...[1, 2, 3, 20].map(hoursAgo)],
      });

      await expect(
        service.send(organizer, 'e1', { message: 'Ahoj.' }, now),
      ).resolves.toEqual(
        expect.objectContaining({
          remaining: 0,
          nextAllowedAt: new Date(hoursAgo(20).getTime() + 24 * HOUR),
        }),
      );
    });
  });
});
